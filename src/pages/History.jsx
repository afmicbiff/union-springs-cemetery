import React, { useState, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { createPageUrl } from '@/utils';
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ArrowLeft, Search, X, Map as MapIcon, List, Loader2, AlertCircle } from 'lucide-react';
import * as Slider from '@radix-ui/react-slider';
import EraGuide from '@/components/history/EraGuide';
import { TooltipProvider } from "@/components/ui/tooltip";
import { AnimatePresence } from "framer-motion";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

import { historyTimelineData, footnotes, membershipLists } from "@/components/history/historyData";
import { parseYear, isFuzzyMatch, getFootnotesContent } from "@/components/history/utils";
import HistoryItem from "@/components/history/HistoryItem";
import MembershipItem from "@/components/history/MembershipItem";

// Lazy load heavy map component
const HistoryMap = lazy(() => import('@/components/history/HistoryMap'));

// Loading skeleton for map
const MapSkeleton = () => (
    <div className="w-full h-full flex items-center justify-center bg-stone-100 rounded-2xl">
        <div className="text-center">
            <Loader2 className="w-8 h-8 animate-spin text-teal-600 mx-auto mb-2" />
            <p className="text-sm text-stone-500">Loading map...</p>
        </div>
    </div>
);

// Error boundary component
class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false };
    }

    static getDerivedStateFromError() {
        return { hasError: true };
    }

    render() {
        if (this.state.hasError) {
            return (
                <div className="flex flex-col items-center justify-center p-8 text-center">
                    <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
                    <h3 className="text-lg font-semibold text-stone-800 mb-2">Something went wrong</h3>
                    <p className="text-stone-600 mb-4">Unable to load this section.</p>
                    <Button variant="outline" onClick={() => this.setState({ hasError: false })}>
                        Try Again
                    </Button>
                </div>
            );
        }
        return this.props.children;
    }
}

// Pre-compute year range once
const { minYear, maxYear } = (() => {
    const years = historyTimelineData.map(item => parseYear(item.year)).filter(y => y > 0);
    return { minYear: Math.min(...years), maxYear: Math.max(...years) };
})();

export default function HistoryPage() {
    const [searchQuery, setSearchQuery] = useState("");
    const [selectedId, setSelectedId] = useState(null);
    const [viewMode, setViewMode] = useState("timeline");
    const [dateRange, setDateRange] = useState([minYear, maxYear]);
    const scrollRef = useRef(null);

    // Debounced search for performance
    const [debouncedSearch, setDebouncedSearch] = useState("");
    
    React.useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchQuery);
        }, 200);
        return () => clearTimeout(timer);
    }, [searchQuery]);

    const handleNodeClick = useCallback((id) => {
        setSelectedId(prev => prev === id ? null : id);
    }, []);

    const handleSearchChange = useCallback((e) => {
        setSearchQuery(e.target.value);
    }, []);

    const handleClearSearch = useCallback(() => {
        setSearchQuery("");
    }, []);

    const handleViewModeChange = useCallback((val) => {
        if (val) setViewMode(val);
    }, []);

    const handleMapEventSelect = useCallback((id) => {
        setViewMode('timeline');
        setSelectedId(id);
    }, []);

    // Scroll to selected item
    React.useEffect(() => {
        if (selectedId && viewMode === 'timeline') {
            const timer = setTimeout(() => {
                const element = document.getElementById(`timeline-node-${selectedId}`);
                if (element) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
                }
            }, 300);
            return () => clearTimeout(timer);
        }
    }, [selectedId, viewMode]);

    // Filtered and memoized timeline items
    const visibleItems = useMemo(() => {
        return historyTimelineData.map(item => {
            const itemYear = parseYear(item.year);
            const noteContent = getFootnotesContent(item.text, footnotes);
            const searchableContent = `${item.year} ${item.title} ${item.text} ${noteContent}`;
            
            const matchesSearch = !debouncedSearch || isFuzzyMatch(searchableContent, debouncedSearch);
            const matchesYear = itemYear >= dateRange[0] && itemYear <= dateRange[1];
            const isVisible = matchesSearch && matchesYear;

            return {
                ...item,
                isVisible,
                matchesSearch: debouncedSearch && matchesSearch
            };
        }).filter(item => item.isVisible);
    }, [debouncedSearch, dateRange]);

    const visibleCount = visibleItems.length;
    const chooseEra = range => {
        setDateRange(range);
        setSelectedId(null);
        setSearchQuery('');
        setDebouncedSearch('');
        setViewMode('timeline');
        scrollRef.current?.scrollTo({ left: 0, top: 0 });
    };

    return (
        <div className="min-h-screen bg-stone-200 flex flex-col overflow-hidden">
            {/* Header Area */}
            <header className="flex-none pt-4 md:pt-8 px-4 sm:px-6 lg:px-8 z-10 bg-stone-200/95 backdrop-blur-sm pb-4 border-b border-stone-300 shadow-sm">
                <div className="max-w-7xl mx-auto w-full flex flex-col gap-4">
                    {/* Title row */}
                    <div className="flex items-center gap-3 md:gap-4">
                        <Link to={createPageUrl('Home')}>
                            <Button variant="ghost" size="icon" className="text-stone-600 hover:text-stone-900 touch-manipulation">
                                <ArrowLeft className="w-5 h-5 md:w-6 md:h-6" />
                            </Button>
                        </Link>
                        <div className="flex-1 min-w-0">
                            <h1 className="font-serif text-stone-900">Union Springs History</h1>
                            <p className="text-stone-600 text-sm">Explore the community’s beginnings, its earliest recorded burials and today’s interment practices.</p>
                        </div>
                    </div>
                    <EraGuide range={dateRange} onChoose={chooseEra} />
                    
                    {/* Controls row */}
                    <div className="flex flex-col sm:flex-row gap-3 md:gap-6 items-stretch sm:items-center">
                        {/* View toggle */}
                        <ToggleGroup 
                            type="single" 
                            value={viewMode} 
                            onValueChange={handleViewModeChange} 
                            className="bg-stone-300 p-1 rounded-lg self-center sm:self-auto"
                        >
                            <ToggleGroupItem 
                                value="timeline" 
                                size="sm" 
                                className="data-[state=on]:bg-white data-[state=on]:text-stone-900 data-[state=on]:shadow-sm text-xs md:text-sm px-2 md:px-3"
                            >
                                <List className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" /> Timeline
                            </ToggleGroupItem>
                            <ToggleGroupItem 
                                value="map" 
                                size="sm" 
                                className="data-[state=on]:bg-white data-[state=on]:text-stone-900 data-[state=on]:shadow-sm text-xs md:text-sm px-2 md:px-3"
                            >
                                <MapIcon className="w-3 h-3 md:w-4 md:h-4 mr-1 md:mr-2" /> Map
                            </ToggleGroupItem>
                        </ToggleGroup>

                        {/* Date range slider */}
                        <div className="flex flex-col gap-1 flex-1 sm:max-w-48">
                            <span className="text-[10px] md:text-xs font-semibold text-stone-500 uppercase tracking-wider">
                                Period: {dateRange[0]} - {dateRange[1]}
                            </span>
                            <Slider.Root min={minYear} max={maxYear} value={dateRange} onValueChange={range => { setDateRange(range); setSelectedId(null); }} className="relative flex items-center h-6 mx-2 touch-none">
                                <Slider.Track className="relative h-1.5 grow rounded-full bg-stone-300"><Slider.Range className="absolute h-full rounded-full bg-teal-700" /></Slider.Track>
                                {['Start year','End year'].map(label => <Slider.Thumb key={label} aria-label={label} className="block w-4 h-4 rounded-full border-2 border-teal-700 bg-stone-50" />)}
                            </Slider.Root>
                        </div>

                        {/* Search */}
                        <div className="relative flex-1 sm:max-w-64">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-400 w-4 h-4" aria-hidden="true" />
                            <Input 
                                placeholder="Search events, names..." 
                                className="pl-9 pr-8 bg-white border-stone-300 focus-visible:ring-teal-600 text-sm"
                                value={searchQuery}
                                onChange={handleSearchChange}
                                aria-label="Search history"
                            />
                            {searchQuery && (
                                <button 
                                    onClick={handleClearSearch}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 touch-manipulation"
                                    aria-label="Clear search"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            )}
                        </div>

                        <span aria-live="polite" className="text-sm text-stone-600 self-center">{visibleCount} event{visibleCount !== 1 ? 's' : ''}</span>
                        {viewMode === 'timeline' && visibleCount > 1 && <div className="hidden md:flex gap-2 ml-auto">
                            {[-1,1].map(direction => <Button key={direction} variant="outline" size="icon" aria-label={direction < 0 ? 'Scroll to earlier events' : 'Scroll to later events'} onClick={() => scrollRef.current?.scrollBy({left: direction * 288, behavior: 'smooth'})}><ArrowLeft className={direction > 0 ? 'rotate-180' : ''} /></Button>)}
                        </div>}
                    </div>
                </div>
            </header>

            {/* Content Area */}
            <div className="flex-1 overflow-hidden relative">
                <ErrorBoundary>
                    {!visibleCount ? (
                        <div className="text-center py-12"><p className="mb-3">No events match this search and period.</p><Button onClick={() => chooseEra([minYear,maxYear])}>Show all eras</Button></div>
                    ) : viewMode === 'map' && !visibleItems.some(item => item.location) ? (
                        <div className="text-center py-12"><p className="mb-3">These events have no mapped locations.</p><Button onClick={() => setViewMode('timeline')}>View timeline</Button></div>
                    ) : viewMode === 'timeline' ? (
                        <>
                            {/* Background Line - Desktop only */}
                            <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-stone-300 -translate-y-1/2 z-0 hidden md:block" aria-hidden="true" />

                            <div 
                                className="w-full h-full md:overflow-x-auto md:overflow-y-hidden overflow-y-auto overflow-x-hidden md:whitespace-nowrap whitespace-normal z-10 relative custom-scrollbar" 
                                ref={scrollRef}
                            >
                                <div className="flex flex-col md:flex-row md:items-center h-full px-4 md:px-20 gap-4 md:gap-8 md:min-w-max min-w-0 py-6 md:py-12">
                                    
                                    <TooltipProvider delayDuration={300}>
                                        <AnimatePresence mode="popLayout">
                                            {visibleItems.map((item) => (
                                                <HistoryItem 
                                                    key={item.id}
                                                    id={`timeline-node-${item.id}`}
                                                    item={item}
                                                    isSelected={selectedId === item.id}
                                                    isMatch={item.matchesSearch}
                                                    searchQuery={debouncedSearch}
                                                    onToggle={handleNodeClick}
                                                    footnotes={footnotes}
                                                />
                                            ))}
                                        </AnimatePresence>
                                    </TooltipProvider>

                                    {!debouncedSearch && dateRange[0] === minYear && dateRange[1] === maxYear && <MembershipItem
                                        isSelected={selectedId === 'members'}
                                        onToggle={handleNodeClick}
                                        membershipLists={membershipLists}
                                    />}
                                </div>
                            </div>
                        </>
                    ) : (
                        <div className="w-full h-full p-4 md:p-8 overflow-auto">
                            <div className="w-full max-w-6xl mx-auto" style={{ minHeight: '500px', height: 'calc(100vh - 280px)' }}>
                                <div className="w-full h-full rounded-2xl overflow-hidden shadow-lg border border-stone-300">
                                    <Suspense fallback={<MapSkeleton />}>
                                        <HistoryMap 
                                            events={visibleItems} 
                                            dateRange={dateRange}
                                            onEventSelect={handleMapEventSelect}
                                        />
                                    </Suspense>
                                </div>
                            </div>
                        </div>
                    )}
                </ErrorBoundary>
            </div>
        </div>
    );
}