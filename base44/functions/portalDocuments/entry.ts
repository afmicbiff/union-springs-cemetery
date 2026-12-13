import {createClientFromRequest} from 'npm:@base44/sdk@0.8.54';

export default async function(req) {
  try {
    const app = createClientFromRequest(req);
    const user = await app.auth.me().catch(() => null);
    if (!user?.email) return Response.json({error:'Sign in required'}, {status:401});
    const {action,kind,recordId,doc} = await req.json().catch(() => ({}));
    const bad = () => Response.json({error:'Invalid document request'}, {status:400});
    if (!['Member','Employee'].includes(kind) || !['list','save'].includes(action)) return bad();
    const service = app.asServiceRole;
    const employee = kind === 'Employee';
    const entity = employee ? service.entities.Employee : app.entities.Member;
    const match = employee ? {email:user.email,status:'active'} : {email_primary:user.email};
    const rows = await entity.filter(match,'-created_date',employee ? 2 : 1);
    if (rows.length !== 1) return Response.json({error:'No unique active profile'}, {status:403});
    const profile = rows[0];
    const docs = profile.documents || [];
    if (action === 'list') return Response.json({id:profile.id,documents:docs.map(({id,name,type,category,expiration_date,uploaded_at,file_uri,url}) => ({id,name,type,category,expiration_date,uploaded_at,file_uri,url}))});
    if (profile.id !== recordId || typeof doc?.file_uri !== 'string' || !doc.file_uri || typeof doc.name !== 'string' || !doc.name) return bad();
    if (docs.some(d => d.file_uri === doc.file_uri)) return Response.json({saved:true});
    const scan = await app.functions.invoke('scanFileForVirus',{file_uri:doc.file_uri,context:'portal upload'});
    if (scan.data?.clean !== true) return Response.json({error:'File did not pass scanning'}, {status:422});
    const group = !employee && typeof doc.group_id === 'string' ? docs.filter(d => (d.group_id || d.id) === doc.group_id) : [];
    const timestamp = new Date().toISOString();
    const saved = {id:crypto.randomUUID(),group_id:group.length ? doc.group_id : crypto.randomUUID(),version:1+Math.max(0,...group.map(d=>d.version || 1)),file_uri:doc.file_uri,name:doc.name.slice(0,255),type:String(doc.type || 'Other'),category:String(doc.category || 'Other'),notes:String(doc.notes || ''),uploaded_at:timestamp};
    if (doc.expiration_date && /^\d{4}-\d{2}-\d{2}$/.test(doc.expiration_date)) saved.expiration_date=doc.expiration_date;
    const latest = await entity.filter({...match,id:profile.id},'-created_date',1);
    if (!latest.length || latest[0].updated_date !== profile.updated_date) return Response.json({error:'Profile changed. Refresh and retry.'},{status:409});
    await entity.update(profile.id,{documents:[...docs,saved]});
    const results = await Promise.allSettled([
      service.entities.Notification.create({message:`${kind} document uploaded by ${profile.first_name || ''} ${profile.last_name || ''}`,type:'document',is_read:false,related_entity_id:profile.id,related_entity_type:'document',link:'/Admin?tab=documents',created_at:timestamp}),
      service.entities.DocumentAuditLog.create({action:group.length?'new_version':'upload',document_id:saved.id,member_id:profile.id,member_name:`${profile.first_name || ''} ${profile.last_name || ''}`,performed_by:user.email,timestamp,details:saved.name}),
      service.integrations.Core.SendEmail({to:user.email,template_name:'PortalDocumentSaved',category:'transactional',variables:{portal_url:`https://unionspringscemetery.com/${employee?'Employees':'MemberPortal'}`}})
    ]);
    const warnings = ['admin notification','audit entry','email confirmation'].filter((_,i)=>results[i].status==='rejected' || results[i].value?.success===false);
    return Response.json({saved:true,warnings});
  } catch { return Response.json({error:'Document operation could not be completed. Refresh before retrying.'},{status:500}); }
}