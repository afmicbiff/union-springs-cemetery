import React, { useMemo, memo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { DollarSign, Loader2 } from "lucide-react";
import { format } from "date-fns";

const OverviewSalesCard = memo(function OverviewSalesCard() {
  const {data,isLoading,isError,refetch} = useQuery({queryKey:['overview-reservations'],queryFn:async()=>{
    const query = {status:{$in:['Pending','Pending Review']}};
    const reservations = base44.entities.NewPlotReservation;
    const [count,pending] = await Promise.all([reservations.count(query),reservations.filter(query,'-requested_date',3)]);
    return {count,pending};
  }});
  if(isError) return <Card className="p-5"><button onClick={()=>refetch()}>Reservations unavailable · Retry</button></Card>;
  const pending = data?.pending ?? [];

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <DollarSign className="h-4 w-4 text-stone-500" /> Sales (Reservations)
          {!isLoading && <Badge variant="outline" className="ml-1 text-[10px]">{data.count}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-4"><Loader2 className="w-4 h-4 animate-spin text-stone-400" /></div>
        ) : pending.length === 0 ? (
          <p className="text-sm text-stone-500">No pending reservations.</p>
        ) : (
          <div className="space-y-2">
            {pending.map((r) => (
              <div key={r.id} className="text-sm">
                <div className="font-medium line-clamp-1">{r.requester_name || "Unknown"}</div>
                <div className="text-xs text-stone-500">{r.requested_date ? format(new Date(r.requested_date), "MMM d, yyyy") : ""} • {r.status}</div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
});

export default OverviewSalesCard;