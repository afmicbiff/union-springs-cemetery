import {createClientFromRequest} from 'npm:@base44/sdk@0.8.54';
import {owners,fieldFor,docsFor,keyFor,labelFor} from '../../shared/documentOwners.ts';
import {readRecords} from '../../shared/readRecords.ts';

async function list(db){
 const rows=[];
 for(const [source,entity] of Object.entries(owners)){
  const records=await readRecords(db[entity]);
  for(const record of records)for(const doc of docsFor(source,record)){
   const key=keyFor(doc);
   rows.push({key:`${source}:${record.id}:${key}`,source,doc_id:key,member_id:record.id,member_name:labelFor(record),member_email:record.email_primary||record.email||record.requester_email||'',name:doc.name||'Untitled',type:doc.type||'Other',category:doc.category||'Other',expiration_date:doc.expiration_date,uploaded_at:doc.uploaded_at||record.created_date,_doc:{file_uri:doc.file_uri,url:doc.url,name:doc.name},readOnly:!key||source==='bylaw'||!!doc.legacy});
  }
 }
 return Response.json({rows});
}

async function recover(db,id,user){
 const item=await db.DocumentArchive.get(id);
 if(item.state!=='archived')return;
 const entity=db[owners[item.source]],field=fieldFor(item.source);
 const record=await entity.get(item.owner_id);
 const docs=record[field]||[];
 const existing=docs.find(d=>keyFor(d)===keyFor(item.document));
 if(existing && (existing.file_uri!==item.document.file_uri || existing.url!==item.document.url))throw new Error('Conflicting document');
 if(!existing)await entity.update(record.id,{[field]:[...docs,item.document]});
 await db.DocumentArchive.update(id,{state:'restored',restored_at:new Date().toISOString(),restored_by:user.email});
}

export default async function(req){
 try{
  const app=createClientFromRequest(req),user=await app.auth.me().catch(()=>null);
  if(user?.role!=='admin')return Response.json({error:'Admin required'},{status:user?403:401});
  const db=app.asServiceRole.entities;
  const {action,documents,archiveId,new_category,new_expiration}=await req.json().catch(()=>({}));
  if(action==='list')return list(db);
  if(action==='restore' && typeof archiveId==='string'){
   await recover(db,archiveId,user);
   return Response.json({processed:1});
  }
  const bad=()=>Response.json({error:'Invalid action or selection'},{status:400});
  if(!Array.isArray(documents)||!documents.length||!['archive','bulk_categorize','bulk_set_expiration','bulk_clear_expiration'].includes(action))return bad();
  if(action==='bulk_set_expiration'&&!/^\d{4}-\d\d-\d\d$/.test(new_expiration))return bad();
  if(action==='bulk_categorize'&&!new_category)return bad();
  const groups=new Map();
  for(const {source='member',member_id,doc_id} of documents){
   if(!Object.hasOwn(owners,source)||source==='bylaw'||!member_id||!doc_id)return bad();
   if(action!=='archive'&&!['member','employee'].includes(source))return bad();
   if(action==='bulk_categorize'&&source==='employee'&&!['Contracts','Certifications','HR Forms','Legal','Other'].includes(new_category))return bad();
   const key=source+':'+member_id;
   if(!groups.has(key))groups.set(key,{source,id:member_id,ids:new Set()});
   groups.get(key).ids.add(doc_id);
  }
  let processed=0,failed=0;
  for(const {source,id,ids} of groups.values()){
   try{
    const entity=db[owners[source]],field=fieldFor(source),record=await entity.get(id);
    const docs=record[field]||[],selected=docs.filter(d=>ids.has(keyFor(d)));
    if(selected.length!==ids.size)throw new Error('Selection changed');
    const label=labelFor(record);
    let updated;
    if(action==='archive'){
     await db.DocumentArchive.bulkCreate(selected.map(document=>({source,owner_id:id,owner_label:label,document,archived_by:user.email,state:'archived'})));
     updated=docs.filter(d=>!ids.has(keyFor(d)));
    }else{
     updated=docs.map(d=>{
      if(!ids.has(keyFor(d)))return d;
      const copy={...d};
      if(action==='bulk_categorize')copy.category=new_category;
      else if(action==='bulk_set_expiration')copy.expiration_date=new_expiration;
      else delete copy.expiration_date;
      return copy;
     });
    }
    if((await entity.get(id)).updated_date!==record.updated_date)throw new Error('Record changed');
    await entity.update(id,{[field]:updated});
    processed+=selected.length;
    if(action!=='archive')await db.DocumentAuditLog.bulkCreate(selected.map(d=>({action:action.slice(5),document_id:keyFor(d),member_id:id,member_name:label,performed_by:user.email,timestamp:new Date().toISOString(),details:d.name}))).catch(()=>console.warn('Document audit unavailable'));
   }catch{failed+=ids.size;}
  }
  return Response.json({processed,failed});
 }catch{return Response.json({error:'Check that the original record exists and retry.'},{status:409})}
}