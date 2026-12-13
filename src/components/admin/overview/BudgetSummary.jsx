import React, {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {base44} from '@/api/base44Client';
import {Card} from '@/components/ui/card';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
const money = value => value.toLocaleString('en-US',{style:'currency',currency:'USD'});
const {AnnualBudget,VendorInvoice,Invoice} = base44.entities;
export default function BudgetSummary({day,onNavigate}) {
  const year = Number(day.slice(0,4));
  const [editing,setEditing] = useState(false);
  const client = useQueryClient();
  const plan = useQuery({queryKey:['overview-budget',year],queryFn:async()=> (await AnnualBudget.filter({year},'-updated_date',1))[0] ?? null});
  const period = {$gte:`${year}-01-01`,$lte:day};
  const vendors = useQuery({queryKey:['overview-vendors',day],queryFn:()=>VendorInvoice.aggregate({query:{invoice_date:period},sum:['amount_owed','amount_paid']})});
  const income = useQuery({queryKey:['overview-income',day],queryFn:()=>Invoice.aggregate({query:{status:'Paid',paid_date:period},sum:['amount']})});
  const save = useMutation({mutationFn:amount=>plan.data ? AnnualBudget.update(plan.data.id,{amount}) : AnnualBudget.create({year,amount}),
    onSuccess:async()=>{await client.invalidateQueries({queryKey:['overview-budget']});setEditing(false);}});
  const queries=[plan,vendors,income];
  if(queries.some(q=>q.isError)) return <Card className="p-5"><button onClick={()=>queries.forEach(q=>q.refetch())}>Financial summary unavailable · Retry</button></Card>;
  if(queries.some(q=>q.isLoading)) return <Card className="p-5">Loading financial summary…</Card>;
  const billed=vendors.data.rows[0]?.sum_amount_owed ?? 0, paid=vendors.data.rows[0]?.sum_amount_paid ?? 0;
  const budget=plan.data?.amount;
  const remaining=budget == null ? null : Math.round((budget-billed)*100)/100;
  return <Card className="p-5 sm:p-6 space-y-4">
    <div className="flex flex-wrap justify-between items-center gap-3"><h2 className="font-serif">{year} financial overview</h2>
      {editing ? <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();save.mutate(Number(e.currentTarget.elements.amount.value));}}>
        <Input className="w-40" name="amount" aria-label="Annual vendor budget in dollars" type="number" min="0" step="0.01" required defaultValue={budget} placeholder="Annual budget ($)" autoFocus/>
        <Button disabled={save.isPending}>{save.isPending?'Saving…':'Save'}</Button><Button type="button" disabled={save.isPending} variant="outline" onClick={()=>setEditing(false)}>Cancel</Button>
        {save.isError && <span role="alert">Budget not saved. Please retry.</span>}
      </form> : <Button variant="outline" size="sm" onClick={()=>{save.reset();setEditing(true);}}>{budget == null?'Set':'Edit'} annual vendor budget</Button>}
    </div>
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[['Annual vendor budget',budget],['Vendor invoices',billed],['Unpaid balance',billed-paid],['Member payments',income.data.rows[0]?.sum_amount ?? 0]].map(([label,value])=><div key={label}><dt className="text-sm text-muted-foreground">{label}</dt><dd className="text-xl font-semibold tabular-nums break-words">{value==null?'Not set':money(value)}</dd></div>)}</dl>
    {remaining != null && <div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className={remaining<0?'h-full bg-destructive':'h-full bg-teal-700'} style={{width:`${budget?Math.min(100,100*billed/budget):billed?100:0}%`}}/></div><p className="text-sm mt-2 font-medium">{money(Math.abs(remaining))} {remaining<0?'over budget':'remaining'}</p></div>}
    <div className="flex flex-wrap gap-2 justify-between text-xs text-muted-foreground"><span>Year to date through {day} · Vendors by invoice date, paid member invoices by payment date.</span><button className="font-semibold text-teal-800 hover:underline" onClick={()=>onNavigate('vendors')}>Manage vendors ↗</button></div>
  </Card>;
}