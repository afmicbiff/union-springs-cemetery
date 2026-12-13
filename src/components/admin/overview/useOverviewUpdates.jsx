import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { base44 } from '@/api/base44Client';

const sources = {
  Employee:'overview-staff', Task:'overview-tasks', Event:'overview-events',
  VendorInvoice:'overview-vendors', AnnualBudget:'overview-budget', Invoice:'overview-income',
  Plot:'overview-plots-counts', NewPlotReservation:'overview-reservations',
  Announcement:'overview-announcements', Notification:'overview-notifications', LawnCareSchedule:'lawncare-schedules-overview'
};
const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago'}).format(new Date());
export default function useOverviewUpdates(){
  const client = useQueryClient();
  const [day,setDay] = useState(today);
  useEffect(()=>{
    const timers = {};
    const stops = Object.entries(sources).map(([entity,key])=>base44.entities[entity].subscribe(()=>{
      clearTimeout(timers[key]);
      timers[key] = setTimeout(()=>client.invalidateQueries({queryKey:[key]}),200);
    }));
    const clock = setInterval(()=>setDay(today()),30000);
    return ()=>{ clearInterval(clock); Object.values(timers).forEach(clearTimeout); stops.forEach(stop=>stop()); };
  },[client]);
  return day;
}