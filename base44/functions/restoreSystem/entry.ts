import {createClientFromRequest} from 'npm:@base44/sdk@0.8.54';
import {tables,download,restoreFiles} from '../../shared/backupFiles.ts';
import {readRecords} from '../../shared/readRecords.ts';
import {owners,fieldFor,labelFor} from '../../shared/documentOwners.ts';

function mapLinks(record,ids){
 const {id,created_date,updated_date,created_by,created_by_id,...fields}=record;
 for(const [key,value] of Object.entries(fields)){
  if(key.endsWith('_id') && ids.has(value))fields[key]=ids.get(value);
  if(['attendee_ids','dependencies'].includes(key)&&Array.isArray(value))fields[key]=value.map(v=>ids.get(v)||v);
 }
 return fields;
}
async function importRecords(db,data){
 const ids=new Map(),details={success:[],errors:[],added:0,skipped:0};
 for(const [key,name] of Object.entries(tables)){
  if(!data[key]?.length)continue;
  const entity=db[name],existing=new Set((await readRecords(entity)).map(r=>r.id));
  const missing=data[key].filter(r=>r.id&&!existing.has(r.id));
  details.skipped+=data[key].length-missing.length;
  for(let i=0;i<missing.length;i+=50){
   const batch=missing.slice(i,i+50);
   const added=await entity.bulkCreate(batch.map(r=>mapLinks(r,ids)));
   if(!Array.isArray(added)||added.length!==batch.length)throw new Error(`Incomplete ${name} restore. Check records before retrying.`);
   added.forEach((row,j)=>ids.set(batch[j].id,row.id));
   details.added+=added.length;
  }
  details.success.push(`${name}: ${missing.length}`);
 }
 return details;
}
async function recoverAttachments(db,data,selected){
 const source=Object.keys(owners).find(s=>owners[s]===tables[selected.collection]);
 if(!source||source==='bylaw')throw new Error('Unsupported attachment');
 const record=data[selected.collection]?.find(r=>r.id===selected.owner);
 const doc=record?.[fieldFor(source)]?.[selected.index];
 if(!doc?.file_uri)throw new Error('Missing document');
 await db[owners[source]].get(record.id);
 await db.DocumentArchive.create({source,owner_id:record.id,owner_label:labelFor(record),document:{...doc,id:crypto.randomUUID()},state:'archived',archived_by:'Backup recovery'});
 return {added:1,skipped:0,errors:[]};
}
export default async function(req){
 try{
  const app=createClientFromRequest(req),user=await app.auth.me().catch(()=>null);
  if(user?.role!=='admin')return Response.json({error:'Admin required'},{status:user?403:401});
  const {file_uri,backupData,selected}=await req.json().catch(()=>({}));
  const client=app.asServiceRole;
  const backup=file_uri?await (await download(client,file_uri,true)).json():backupData;
  if(!backup?.data||!Object.keys(tables).some(k=>Array.isArray(backup.data[k])))return Response.json({error:'Invalid backup'},{status:400});
  const data=backup.data;
  if(backup.metadata?.version==='2.0'){
   if(!Array.isArray(backup.files))throw new Error('File manifest missing');
   if(selected){
    const source=Object.keys(owners).find(s=>owners[s]===tables[selected.collection]);
    if(!source || source==='bylaw' || !Number.isInteger(selected.index))throw new Error('Invalid selection');
    const doc=data[selected.collection]?.find(r=>r.id===selected.owner)?.[fieldFor(source)]?.[selected.index];
    if(!doc?.file_uri)throw new Error('File not found');
    await restoreFiles(client,{document:doc},backup.files.filter(f=>[doc.file_uri,doc.signature_file_uri,doc.url].includes(f.ref)));
   }else await restoreFiles(client,data,backup.files);
  }
  const details=selected?await recoverAttachments(client.entities,data,selected):await importRecords(client.entities,data);
  return Response.json({details});
 }catch(error){return Response.json({error:error.message},{status:500})}
}