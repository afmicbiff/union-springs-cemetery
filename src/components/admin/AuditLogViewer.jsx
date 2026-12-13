import React, { useState, useMemo, useCallback, useEffect, memo } from 'react';
import { base44 } from "@/api/base44Client";
import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { auditLogFilter, auditLogPage } from '@/components/admin/auditLogSearch';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { 
    format, isSameMonth, parseISO, isValid,
    startOfWeek, endOfWeek, getWeek,
    startOfMonth, endOfMonth,
    eachDayOfInterval, eachWeekOfInterval
} from 'date-fns';
import { Search, Trash2, Loader2, FileDown, Archive, AlertCircle, RefreshCw } from 'lucide-react';
import { toast } from "sonner";
import { jsPDF } from 'jspdf';

// Safe date formatter with error handling
const safeParseISO = (dateStr) => {
    if (!dateStr) return null;
    try {
        const d = typeof dateStr === 'string' ? parseISO(dateStr) : new Date(dateStr);
        return isValid(d) ? d : null;
    } catch {
        return null;
    }
};

const safeFormatDate = (dateStr, formatStr = 'yyyy-MM-dd HH:mm:ss') => {
    const d = safeParseISO(dateStr);
    if (!d) return 'N/A';
    try {
        return format(d, formatStr);
    } catch {
        return 'N/A';
    }
};

// Memoized log row component
const LogRow = memo(function LogRow({ log, onDelete, getActionColor }) {
    const handleDelete = useCallback(() => {
        if (confirm("Are you sure you want to delete this log entry?")) {
            onDelete(log.id);
        }
    }, [log.id, onDelete]);

    return (
        <TableRow className="group hover:bg-stone-50 transition-colors">
            <TableCell className="text-[10px] sm:text-xs text-stone-500 font-mono whitespace-nowrap">
                {safeFormatDate(log.timestamp, 'yyyy-MM-dd HH:mm')}
                <span className="hidden md:inline">{safeFormatDate(log.timestamp, ':ss')}</span>
            </TableCell>
            <TableCell className="text-xs sm:text-sm font-medium text-stone-700">
                <div className="flex items-center gap-1.5 overflow-hidden">
                    <div className="w-1.5 h-1.5 rounded-full bg-stone-300 shrink-0"></div>
                    <span className="truncate max-w-[60px] sm:max-w-[100px] md:max-w-none" title={log.performed_by}>
                        {log.performed_by?.split('@')[0] || 'Unknown'}
                    </span>
                </div>
            </TableCell>
            <TableCell>
                <Badge variant="outline" className={`text-[10px] sm:text-xs font-normal capitalize ${getActionColor(log.action)}`}>
                    {log.action}
                </Badge>
            </TableCell>
            <TableCell className="text-xs sm:text-sm text-stone-600 hidden sm:table-cell">
                {log.entity_type}
                {log.entity_id && (
                    <span className="text-[9px] text-stone-400 block truncate font-mono max-w-[80px]">
                        {log.entity_id}
                    </span>
                )}
            </TableCell>
            <TableCell className="text-xs sm:text-sm text-stone-600 max-w-[100px] sm:max-w-[200px] md:max-w-[300px]">
                <p className="truncate" title={log.details}>{log.details || '-'}</p>
            </TableCell>
            <TableCell>
                {onDelete && <Button
                    variant="ghost"
                    size="icon"
                    aria-label="Delete log entry"
                    className="h-7 w-7 sm:h-8 sm:w-8 text-stone-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-red-600 hover:bg-red-50 transition-all touch-manipulation"
                    onClick={handleDelete}
                >
                    <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </Button>}
            </TableCell>
        </TableRow>
    );
});

function AuditLogViewer() {
    const [searchTerm, setSearchTerm] = useState('');
    const [search, setSearch] = useState('');
    const [view, setView] = useState('live');
    const [exporting, setExporting] = useState(false);
    useEffect(() => {
        const timer = setTimeout(() => setSearch(searchTerm), 300);
        return () => clearTimeout(timer);
    }, [searchTerm]);
    
    // Drill-down State
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
    const [selectedMonth, setSelectedMonth] = useState("all");
    const [selectedWeek, setSelectedWeek] = useState("all");
    const [selectedDay, setSelectedDay] = useState("all");

    const queryClient = useQueryClient();

    const deleteLogMutation = useMutation({
        mutationFn: id => base44.entities.AuditLog.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['audit-logs'] });
            toast.success('Removed from live logs. Any archived copy is retained.');
        },
        onError: err => toast.error('Failed to delete log: ' + err.message),
    });

    // --- dropdown options generation ---
    const availableYears = useMemo(() => {
        const currentYear = new Date().getFullYear();
        const years = [];
        for (let i = 0; i < 5; i++) {
            years.push((currentYear - i).toString());
        }
        return years;
    }, []);

    const availableWeeks = useMemo(() => {
        if (selectedYear === "all" || selectedMonth === "all") return [];
        const start = startOfMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth)));
        const end = endOfMonth(start);
        return eachWeekOfInterval({ start, end });
    }, [selectedYear, selectedMonth]);

    const availableDays = useMemo(() => {
        if (selectedYear === "all" || selectedMonth === "all") return [];
        
        let start, end;
        if (selectedWeek !== "all") {
             // If week is selected, show days in that week (intersected with month)
             // Getting start of week from week number is tricky without index, 
             // but we can filter the weeks array we generated.
             // Simpler: Just list days of the month, or if week selected, list days of that week.
             // Let's stick to Month -> Day for simplicity unless Week is strictly required. 
             // User asked for Week dropdown.
             // We'll reset Day if Week changes.
             const weekDate = availableWeeks.find(w => getWeek(w).toString() === selectedWeek);
             if (weekDate) {
                 start = startOfWeek(weekDate);
                 end = endOfWeek(weekDate);
             } else {
                 start = startOfMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth)));
                 end = endOfMonth(start);
             }
        } else {
             start = startOfMonth(new Date(parseInt(selectedYear), parseInt(selectedMonth)));
             end = endOfMonth(start);
        }

        return eachDayOfInterval({ start, end }).filter(d => isSameMonth(d, new Date(parseInt(selectedYear), parseInt(selectedMonth))));
    }, [selectedYear, selectedMonth, selectedWeek, availableWeeks]);


    const entity = view === 'archive' ? base44.entities.AuditLogArchive : base44.entities.AuditLog;
    const filter = useMemo(() => auditLogFilter({ year: selectedYear, month: selectedMonth, week: selectedWeek, day: selectedDay, weeks: availableWeeks, search }),
        [selectedYear, selectedMonth, selectedWeek, selectedDay, availableWeeks, search]);
    const { data, isLoading, isError, refetch, isFetching, fetchNextPage, hasNextPage } = useInfiniteQuery({
        queryKey: ['audit-logs', view, filter],
        queryFn: ({ pageParam }) => auditLogPage(entity, filter, pageParam),
        initialPageParam: null,
        getNextPageParam: page => page.has_more ? page.next_cursor : undefined,
        staleTime: 60_000,
        refetchOnWindowFocus: false,
    });
    const filteredLogs = useMemo(() => data?.pages.flatMap(page => page.items) ?? [], [data]);

    // --- PDF Export with safe formatting ---
    const handleExportPDF = useCallback(async (scope) => {
        setExporting(true);
        try {
            const exportLogs = [];
            let cursor;
            do {
                const page = await auditLogPage(entity, filter, cursor);
                exportLogs.push(...page.items);
                cursor = page.has_more ? page.next_cursor : undefined;
            } while (cursor);
        const doc = new jsPDF();
        
        doc.setFontSize(20);
        doc.text("System Audit Log Report", 20, 20);
        
        doc.setFontSize(10);
        doc.text(`Generated: ${new Date().toLocaleString()}`, 20, 30);
        doc.text(`Scope: ${scope.toUpperCase()}`, 20, 35);
        doc.text(`Entries: ${exportLogs.length}`, 20, 40);

        let y = 50;
        doc.setFontSize(10);
        doc.setFont(undefined, 'bold');
        doc.text("Time", 20, y);
        doc.text("User", 60, y);
        doc.text("Action", 110, y);
        doc.text("Details", 150, y);
        doc.setFont(undefined, 'normal');

        y += 10;

        exportLogs.forEach(log => {
            if (y > 270) {
                doc.addPage();
                y = 20;
            }
            const dateStr = safeFormatDate(log.timestamp, 'MM/dd HH:mm');
            const userStr = (log.performed_by?.split('@')[0] || 'Unknown').substring(0, 15);
            const actionStr = `${log.action || ''} ${log.entity_type || ''}`.substring(0, 20);
            const detailStr = (log.details || "").substring(0, 30);

            doc.text(dateStr, 20, y);
            doc.text(userStr, 60, y);
            doc.text(actionStr, 110, y);
            doc.text(detailStr, 150, y);
            y += 7;
        });

        doc.save(`audit_logs_${scope}_${format(new Date(), 'yyyyMMdd')}.pdf`);
        toast.success(`Exported ${scope} logs to PDF`);
        } catch {
            toast.error('Could not export system logs. Try again.');
        } finally {
            setExporting(false);
        }
    }, [entity, filter]);

    // Memoized callbacks for handlers
    const handleDeleteLog = useCallback((id) => {
        deleteLogMutation.mutate(id);
    }, [deleteLogMutation]);

    const handleYearChange = useCallback((v) => {
        setSelectedYear(v);
        setSelectedMonth('all');
        setSelectedWeek('all');
        setSelectedDay('all');
    }, []);

    const handleMonthChange = useCallback((v) => {
        setSelectedMonth(v);
        setSelectedWeek('all');
        setSelectedDay('all');
    }, []);

    const handleWeekChange = useCallback((v) => {
        setSelectedWeek(v);
        setSelectedDay('all');
    }, []);

    const handleSearchChange = useCallback((e) => {
        setSearchTerm(e.target.value);
    }, []);

    const getActionColor = useCallback((action) => {
        switch (action?.toLowerCase()) {
            case 'create': return 'bg-green-100 text-green-800 border-green-200';
            case 'update': return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'delete': return 'bg-red-100 text-red-800 border-red-200';
            case 'login': return 'bg-purple-100 text-purple-800 border-purple-200';
            case 'export': return 'bg-amber-100 text-amber-800 border-amber-200';
            case 'archive': return 'bg-orange-100 text-orange-800 border-orange-200';
            case 'dismiss': return 'bg-slate-100 text-slate-800 border-slate-200';
            default: return 'bg-stone-100 text-stone-800 border-stone-200';
        }
    }, []);

    // Keep the view switch available if either source fails.
    if (isError && !data) {
        return (
            <Card className="h-full border-stone-200 shadow-sm">
                <CardContent className="flex flex-col items-center justify-center py-16">
                    <AlertCircle className="w-12 h-12 text-red-400 mb-4" />
                    <p className="text-stone-600 mb-4 text-center">Failed to load {view === 'archive' ? 'archived' : 'live'} system logs</p>
                    <Button variant="ghost" onClick={() => setView(view === 'archive' ? 'live' : 'archive')}>
                        {view === 'archive' ? 'Back to live logs' : 'View daily archive'}
                    </Button>
                    <Button variant="outline" onClick={() => refetch()} disabled={isFetching}>
                        {isFetching ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <RefreshCw className="w-4 h-4 mr-2" />}
                        Try Again
                    </Button>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className="h-full border-stone-200 shadow-sm">
            <CardHeader className="pb-3 px-3 sm:px-6">
                <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-3 md:gap-4">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-base sm:text-xl font-serif">
                            <Archive className="w-4 h-4 sm:w-5 sm:h-5 text-teal-700" />
                            System Logs
                        </CardTitle>
                        <CardDescription className="text-xs sm:text-sm">
                            {view === 'archive' ? 'Search saved copies of completed days. The archive updates nightly (Eastern time).' : 'Search live system logs or switch to the daily archive.'}
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                        <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching} className="h-8 text-xs">
                            {isFetching ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                            <span className="hidden sm:inline ml-1">Refresh</span>
                        </Button>
                        {selectedMonth !== 'all' && (
                            <Button variant="outline" size="sm" disabled={exporting || isLoading || search !== searchTerm} onClick={() => handleExportPDF('month')} className="h-8 text-xs">
                                <FileDown className="w-3.5 h-3.5 sm:mr-1" /> <span className="hidden sm:inline">Month</span>
                            </Button>
                        )}
                        {selectedWeek !== 'all' && (
                            <Button variant="outline" size="sm" disabled={exporting || isLoading || search !== searchTerm} onClick={() => handleExportPDF('week')} className="h-8 text-xs">
                                <FileDown className="w-3.5 h-3.5 sm:mr-1" /> <span className="hidden sm:inline">Week</span>
                            </Button>
                        )}
                        {selectedDay !== 'all' && (
                            <Button variant="outline" size="sm" disabled={exporting || isLoading || search !== searchTerm} onClick={() => handleExportPDF('day')} className="h-8 text-xs">
                                <FileDown className="w-3.5 h-3.5 sm:mr-1" /> <span className="hidden sm:inline">Day</span>
                            </Button>
                        )}
                    </div>
                </div>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
                <div className="flex flex-wrap gap-2 mb-3" aria-label="System log source">
                    <Button size="sm" variant={view === 'live' ? 'default' : 'outline'} aria-pressed={view === 'live'} onClick={() => setView('live')}>Live logs</Button>
                    <Button size="sm" variant={view === 'archive' ? 'default' : 'outline'} aria-pressed={view === 'archive'} onClick={() => setView('archive')}>Daily archive</Button>
                </div>
                {/* Hierarchical Toolbar */}
                <div className="space-y-3 mb-4 p-3 sm:p-4 bg-stone-50 rounded-lg border border-stone-200">
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2 sm:gap-3">
                         {/* Year */}
                         <Select value={selectedYear} onValueChange={handleYearChange}>
                            <SelectTrigger className="bg-white h-8 sm:h-9 text-xs sm:text-sm">
                                <SelectValue placeholder="Year" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Years</SelectItem>
                                {availableYears.map(y => <SelectItem key={y} value={y}>{y}</SelectItem>)}
                            </SelectContent>
                        </Select>

                        {/* Month */}
                        <Select value={selectedMonth} onValueChange={handleMonthChange} disabled={selectedYear === 'all'}>
                            <SelectTrigger className="bg-white h-8 sm:h-9 text-xs sm:text-sm">
                                <SelectValue placeholder="Month" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Months</SelectItem>
                                {Array.from({length: 12}).map((_, i) => (
                                    <SelectItem key={i} value={i.toString()}>{format(new Date(2024, i, 1), 'MMM')}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {/* Week */}
                        <Select value={selectedWeek} onValueChange={handleWeekChange} disabled={selectedMonth === 'all'}>
                            <SelectTrigger className="bg-white h-8 sm:h-9 text-xs sm:text-sm">
                                <SelectValue placeholder="Week" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Weeks</SelectItem>
                                {availableWeeks.map(w => (
                                    <SelectItem key={getWeek(w)} value={getWeek(w).toString()}>
                                        Wk {getWeek(w)} ({format(startOfWeek(w), 'M/d')})
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        {/* Day */}
                        <Select value={selectedDay} onValueChange={setSelectedDay} disabled={selectedMonth === 'all'}>
                            <SelectTrigger className="bg-white h-8 sm:h-9 text-xs sm:text-sm">
                                <SelectValue placeholder="Day" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Days</SelectItem>
                                {availableDays.map(d => (
                                    <SelectItem key={d.toISOString()} value={d.toISOString()}>
                                        {format(d, 'EEE M/d')}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                         {/* Search */}
                         <div className="relative col-span-2 sm:col-span-1">
                            <Search className="absolute left-2.5 top-2 h-3.5 w-3.5 sm:h-4 sm:w-4 text-stone-500" />
                            <Input
                                placeholder="Search logs..."
                                className="pl-8 bg-white h-8 sm:h-9 text-xs sm:text-sm"
                                value={searchTerm}
                                onChange={handleSearchChange}
                            />
                        </div>
                    </div>
                    <div className="text-[10px] sm:text-xs text-stone-500">
                        {filteredLogs.length} {view === 'archive' ? 'archived' : 'live'} entries loaded{hasNextPage ? ' · More results available' : ''}
                    </div>
                </div>

                {/* Log Table */}
                <div className="rounded-md border border-stone-200 overflow-x-auto">
                    <Table>
                        <TableHeader className="bg-stone-50">
                            <TableRow>
                                <TableHead className="w-[100px] sm:w-[140px] text-[10px] sm:text-xs">Time</TableHead>
                                <TableHead className="w-[80px] sm:w-[120px] text-[10px] sm:text-xs">User</TableHead>
                                <TableHead className="w-[70px] sm:w-[100px] text-[10px] sm:text-xs">Action</TableHead>
                                <TableHead className="w-[80px] sm:w-[100px] text-[10px] sm:text-xs hidden sm:table-cell">Entity</TableHead>
                                <TableHead className="text-[10px] sm:text-xs">Details</TableHead>
                                <TableHead className="w-[40px] sm:w-[50px]"></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-24 text-center">
                                        <div className="flex justify-center items-center gap-2 text-stone-500">
                                            <Loader2 className="w-4 h-4 animate-spin" /> Loading logs...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : filteredLogs.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="h-24 sm:h-32 text-center text-stone-500">
                                        <Archive className="w-8 h-8 mx-auto mb-2 opacity-20" />
                                        <p className="text-sm">No log entries found.</p>
                                    </TableCell>
                                </TableRow>
                            ) : (
                                filteredLogs.map((log) => (
                                    <LogRow 
                                        key={log.id} 
                                        log={log} 
                                        onDelete={view === 'live' ? handleDeleteLog : undefined}
                                        getActionColor={getActionColor}
                                    />
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
                {hasNextPage && (
                    <Button variant="outline" size="sm" className="mt-3" onClick={() => fetchNextPage()} disabled={isFetching}>
                        {isFetching ? 'Loading…' : 'Load more'}
                    </Button>
                )}
                {isError && <p className="mt-2 text-sm text-destructive" role="status">Could not load more logs. Try again.</p>}
            </CardContent>
        </Card>
    );
}

export default memo(AuditLogViewer);