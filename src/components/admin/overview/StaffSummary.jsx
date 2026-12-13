import React from 'react';
import { Users, ArrowUpRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';
import { Card } from '@/components/ui/card';

export default function StaffSummary({onNavigate}) {
  const { data, isError, refetch } = useQuery({queryKey:['overview-staff'],queryFn:()=>base44.entities.Employee.aggregate({query:{status:'active'}, groupBy:'employment_type'})});
  return <Card className="p-5 flex flex-col">
    <div className="flex items-center gap-2 text-sm font-semibold"><Users className="w-4 h-4 text-teal-700"/>Active staff</div>
    {isError ? <button onClick={()=>refetch()}>Staff unavailable · Retry</button> : !data ? <p>Loading staff…</p> : <dl className="my-4 space-y-2">
      {['Administrator','Paid Employee','Volunteer'].map(type=><div key={type} className="flex items-center justify-between text-sm text-muted-foreground"><dt>{type}s</dt><dd className="font-semibold text-foreground text-lg">{data.rows.find(row=>row.employment_type===type)?.count ?? 0}</dd></div>)}
    </dl>}
    <div className="mt-auto flex gap-4 text-sm text-teal-800 font-medium"><button className="flex items-center hover:underline" onClick={()=>onNavigate('employees')}>Manage staff <ArrowUpRight size={15}/></button><button className="hover:underline" onClick={()=>onNavigate('onboarding')}>Onboarding</button></div>
  </Card>;
}