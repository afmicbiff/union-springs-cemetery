import {createClientFromRequest} from 'npm:@base44/sdk@0.8.54';
import {readRecords} from '../../shared/readRecords.ts';

export default async function(req) {
 try {
  const app=createClientFromRequest(req);
  const user=await app.auth.me().catch(()=>null);
  if(user?.role!=='admin') return Response.json({error:'Admin required'},{status:user?403:401});
  const {preview}=await req.json().catch(()=>({}));
  const db=app.asServiceRole.entities;
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Chicago'}).format(new Date());
  const summary={date,to:user.email,total:0,expired:0,week:0,month:0};
  const alerts=[];
  for(const type of ['Employee','Member']) {
   const people=await readRecords(db[type],type==='Employee'?{status:'active'}:{});
   for(const person of people){
    const latest=new Map();
    for(const doc of person.documents||[]){
     const key=doc.group_id||doc.id||doc.file_uri||doc.name;
     if((latest.get(key)?.version||0)<(doc.version||1))latest.set(key,doc);
    }
    for(const doc of latest.values()){
     if(!doc.expiration_date)continue;
     const days=(Date.parse(doc.expiration_date.slice(0,10))-Date.parse(date))/86400000;
     if(!Number.isFinite(days)||days>30)continue;
     summary.total++;summary[days<0?'expired':days<=7?'week':'month']++;
     const stage=days<0?'expired':days===0?'due today':days<=7?'due within 7 days':'due within 30 days';
     alerts.push({type:'alert',related_entity_type:'document',related_entity_id:person.id,link:'/Admin?tab=documents',created_at:new Date().toISOString(),is_read:false,message:`${type} document ${stage}: ${doc.name} for ${person.first_name||''} ${person.last_name||''} (${doc.expiration_date})`});
    }
   }
  }
  if(preview || !alerts.length) return Response.json(preview?{total:summary.total}:summary);
  const prior=await readRecords(db.Notification,{type:'alert',related_entity_type:'document'});
  const keys=new Set(prior.map(n=>n.related_entity_id+n.message));
  const pending=alerts.filter(n=>!keys.has(n.related_entity_id+n.message));
  for(let i=0;i<pending.length;i+=100)await db.Notification.bulkCreate(pending.slice(i,i+100));
  return Response.json(summary);
 }catch(error){return Response.json({error:error.message},{status:500})}
}