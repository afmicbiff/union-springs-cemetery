import React, { useMemo, memo } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckSquare, Loader2 } from "lucide-react";

const OverviewTasksCard = memo(function OverviewTasksCard({day,onNavigate}) {
  const {data, isLoading, isError, refetch} = useQuery({queryKey:['overview-tasks',day],queryFn:async()=>{
    const open = {is_archived:{$ne:true},status:{$in:['To Do','In Progress']}};
    const tasks = base44.entities.Task;
    const [pending, overdue, due, page] = await Promise.all([
      tasks.count(open), tasks.count({...open,due_date:{$gte:'0001-01-01',$lt:day}}), tasks.count({...open,due_date:day}),
      tasks.filter({...open,due_date:{$gte:'0001-01-01'}},{sort:'due_date',limit:3})
    ]);
    return {pending,overdue,due,top:page.items};
  }});
  if(isError) return <Card className="p-5"><button onClick={()=>refetch()}>Tasks unavailable · Retry</button></Card>;
  const {pending,overdue,due,top} = data || {};

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <CheckSquare className="h-4 w-4 text-stone-500" /><button onClick={()=>onNavigate('tasks')} className="text-teal-800 hover:underline">Open tasks ↗</button>
          {!isLoading && <Badge variant="outline">{pending}</Badge>}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="flex items-center justify-center py-4"><Loader2 className="w-4 h-4 animate-spin text-stone-400" /></div>
        ) : pending === 0 ? (
          <p className="text-sm text-stone-500">No pending tasks.</p>
        ) : (
          <div className="space-y-2">
            <p className="text-sm">{due} due today · <span className={overdue ? 'text-destructive' : ''}>{overdue} overdue</span></p>
            {!top.length && <p className="text-sm text-muted-foreground">No due dates assigned.</p>}
            {top.map((t) => (
              <div key={t.id} className="text-sm">
                <div className="font-medium line-clamp-1">{t.title}</div>
                <div className="text-xs text-stone-500">{t.due_date ? new Date(t.due_date + 'T12:00:00').toLocaleDateString() : "No due date"}</div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
});

export default OverviewTasksCard;