import React, { useMemo, memo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Calendar, Loader2 } from "lucide-react";
import { format, parseISO, isAfter } from "date-fns";

const OverviewCalendarCard = memo(function OverviewCalendarCard({onNavigate}) {
  const { data: upcoming = [], isLoading, isError, refetch } = useQuery({
    queryKey: ['overview-events'],
    queryFn: async () => (await base44.entities.Event.filter({start_time:{$gte:new Date().toISOString()}},{sort:'start_time',limit:3})).items,
  });
  React.useEffect(()=>{
    if (!upcoming.length) return;
    const timer = setTimeout(()=>refetch(), Math.min(2147483647, Math.max(1000, Date.parse(upcoming[0].start_time)-Date.now()+100)));
    return ()=>clearTimeout(timer);
  },[upcoming,refetch]);
  if(isError) return <Card className="p-5"><button onClick={()=>refetch()}>Events unavailable · Retry</button></Card>;

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Calendar className="h-4 w-4 text-stone-500" /> Upcoming events
          <button className="text-teal-800 hover:underline text-xs" onClick={()=>onNavigate('calendar')}>Calendar ↗</button>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-4"><Loader2 className="w-4 h-4 animate-spin text-stone-400" /></div>
        ) : upcoming.length === 0 ? (
          <p className="text-sm text-stone-500">No upcoming events.</p>
        ) : (
          <div className="space-y-2">
            {upcoming.map((e) => (
              <div key={e.id} className="text-sm">
                <div className="font-medium line-clamp-1">{e.title}</div>
                <div className="text-xs text-stone-500">{new Date(e.start_time).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'})}</div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
});

export default OverviewCalendarCard;