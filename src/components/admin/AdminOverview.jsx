import React, { Suspense } from 'react';
import { Card, CardContent } from "@/components/ui/card";
import { Loader2 } from 'lucide-react';

// Lazy load heavy components for faster initial render
const OverviewCalendarCard = React.lazy(() => import("@/components/admin/overview/OverviewCalendarCard"));
const OverviewNewsCard = React.lazy(() => import("@/components/admin/overview/OverviewNewsCard"));
const OverviewTasksCard = React.lazy(() => import("@/components/admin/overview/OverviewTasksCard"));
const OverviewNotificationsCard = React.lazy(() => import("@/components/admin/overview/OverviewNotificationsCard"));
const OverviewSalesCard = React.lazy(() => import("@/components/admin/overview/OverviewSalesCard"));
const OverviewPlotsCard = React.lazy(() => import("@/components/admin/overview/OverviewPlotsCard"));
const OverviewLawnCareStats = React.lazy(() => import("@/components/admin/overview/OverviewLawnCareStats"));
const OverviewRedlinesCard = React.lazy(() => import("@/components/admin/overview/OverviewRedlinesCard"));
const ProductionReport = React.lazy(() => import("@/components/admin/overview/ProductionReport.jsx"));

// Loading fallback for cards
const CardSkeleton = () => (
  <Card className="animate-pulse">
    <CardContent className="p-6 flex items-center justify-center h-32">
      <Loader2 className="w-5 h-5 animate-spin text-stone-400" />
    </CardContent>
  </Card>
);

// Error boundary for production resilience
class CardErrorBoundary extends React.Component {
  state = { hasError: false };
  static getDerivedStateFromError() { return { hasError: true }; }
  render() {
    if (this.state.hasError) {
      return (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-4 text-sm text-red-600">Failed to load widget</CardContent>
        </Card>
      );
    }
    return this.props.children;
  }
}

import useOverviewUpdates from '@/components/admin/overview/useOverviewUpdates';
import BudgetSummary from '@/components/admin/overview/BudgetSummary';
import StaffSummary from '@/components/admin/overview/StaffSummary';
import { useAuth } from '@/lib/AuthContext';

export default function AdminOverview({onNavigate}) {
    const day = useOverviewUpdates();
    const {user} = useAuth();



    return (
        <div className="space-y-6">
            <div className="flex justify-between items-baseline flex-wrap gap-2"><h2>Daily operations</h2><span className="text-sm text-muted-foreground">{new Date(day+'T12:00:00').toLocaleDateString('en-US',{dateStyle:'full'})} · Central time</span></div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {user?.role === 'admin' && <CardErrorBoundary><StaffSummary onNavigate={onNavigate}/></CardErrorBoundary>}
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewTasksCard day={day} onNavigate={onNavigate}/></Suspense></CardErrorBoundary>
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewCalendarCard onNavigate={onNavigate}/></Suspense></CardErrorBoundary>
            </div>
            {user?.role === 'admin' && <CardErrorBoundary><BudgetSummary key={day.slice(0,4)} day={day} onNavigate={onNavigate}/></CardErrorBoundary>}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 md:gap-6">
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewNewsCard /></Suspense></CardErrorBoundary>
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewNotificationsCard /></Suspense></CardErrorBoundary>
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewSalesCard /></Suspense></CardErrorBoundary>
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewPlotsCard /></Suspense></CardErrorBoundary>
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewLawnCareStats /></Suspense></CardErrorBoundary>
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><OverviewRedlinesCard /></Suspense></CardErrorBoundary>
                <CardErrorBoundary><Suspense fallback={<CardSkeleton />}><ProductionReport /></Suspense></CardErrorBoundary>
            </div>

        </div>
    );
}