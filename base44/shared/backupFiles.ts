import {Buffer} from 'node:buffer';
import {readRecords} from './readRecords.ts';

export const tables={employees:'Employee',members:'Member',vendors:'Vendor',plots:'Plot',newPlots:'NewPlot',newPlotSimple:'NewPlotSimple',events:'Event',announcements:'Announcement',deceased:'Deceased',reservations:'Reservation',newReservations:'NewPlotReservation',tasks:'Task',vendorInvoices:'VendorInvoice',invoices:'Invoice',notifications:'Notification',memorialMedia:'MemorialMedia',condolences:'Condolence',bylaws:'BylawDocument',messages:'Message',archive:'DocumentArchive',documentAudit:'DocumentAuditLog',images:'Image',annualBudgets:'AnnualBudget',lawnCare:'LawnCareSchedule',plotMaintenance:'PlotMaintenance',taskTime:'TaskTimeLog',plotMaps:'PlotsAndMaps',memberSegments:'MemberSegment',memberActivity:'MemberActivityLog'};
export async function snapshot(db){
 const data={};
 for (const [key,name] of Object.entries(tables))data[key]=await readRecords(db[name]);
 return data;
}
const privateKeys=new Set(['file_uri','signature_file_uri']);
const publicKeys=new Set(['url','attachment_url','image_url','photo_url','photo_url_small','photo_url_medium','photo_url_large','original_url','webp_url','jpeg_url','svg_url']);
function appUrl(value){
 if(!value.startsWith('https://'))return false;
 const u=new URL(value);
 return (u.origin==='https://base44.app' && u.pathname.startsWith('/api/apps/693cd1f0c20a0662b5f281d5/files/public/693cd1f0c20a0662b5f281d5/')) || (u.origin==='https://qtrypzzcjebvfcihiynt.supabase.co' && u.pathname.startsWith('/storage/v1/object/public/base44-prod/public/693cd1f0c20a0662b5f281d5/'));
}
export function references(data){
 const refs=new Map();
 function visit(obj,parent,collection=''){
  if(!obj||typeof obj!=='object')return;
  for(const [key,value] of Object.entries(obj)){
   if(typeof value!=='string'){visit(value,key,collection||key);continue;}
   if(!value)continue;
   const internal=privateKeys.has(key);
   if(!internal && !publicKeys.has(key))continue;
   const legacy=key==='url' && ['members','employees','archive'].includes(collection);
   if(!internal && !appUrl(value)){
    if(key==='attachment_url'||(legacy&&!obj.file_uri))throw new Error('A legacy attachment needs migration before a complete backup can be created.');
    continue;
   }
   if(!refs.has(value))refs.set(value,{private:internal,name:obj.name||value.split('/').pop().split('?')[0]||'document',uses:[]});
   refs.get(value).uses.push({obj,key,legacy});
  }
 }
 visit(data,'');return refs;
}
export async function download(client,ref,isPrivate){
 const url=isPrivate?(await client.integrations.Core.CreateFileSignedUrl({file_uri:ref,expires_in:300})).signed_url:ref;
 const res=await fetch(url,{signal:AbortSignal.timeout(45000),redirect:isPrivate?'follow':'error'});
 if(!res.ok)throw new Error('A file was not accessible. Backup stopped.');
 return res;
}
async function digest(bytes){return Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex')}
export async function collectFiles(client,refs){
 const entries=[...refs],files=[];
 for(let i=0;i<entries.length;i+=3){
  const chunk=await Promise.all(entries.slice(i,i+3).map(async ([ref,info])=>{
   const res=await download(client,ref,info.private);
   const bytes=Buffer.from(await res.arrayBuffer());
   if(!bytes.length)throw new Error('Empty attachment. Backup stopped.');
   return {ref,type:res.headers.get('content-type')?.split(';')[0]||'application/octet-stream',hash:await digest(bytes),content:bytes.toString('base64')};
  }));files.push(...chunk);
 }
 return files;
}
export async function restoreFiles(client,data,files){
 const refs=references(data),byRef=new Map(files.map(file=>[file.ref,file]));
 if(byRef.size!==refs.size)throw new Error('Incomplete file manifest');
 for(const ref of refs.keys()){
  const entry=byRef.get(ref);
  if(!entry||await digest(Buffer.from(entry.content,'base64'))!==entry.hash)throw new Error('Missing or damaged backup file');
 }
 const entries=[...refs];
 for(let i=0;i<entries.length;i+=3)await Promise.all(entries.slice(i,i+3).map(async ([ref,info])=>{
  const entry=byRef.get(ref);
  const file=new File([Buffer.from(entry.content,'base64')],String(info.name).replace(/[^a-zA-Z0-9_.-]/g,'_'),{type:entry.type});
  if(!info.private&&!info.uses.some(u=>u.legacy))return;
  const {file_uri}=await client.integrations.Core.UploadPrivateFile({file});
  if(!file_uri)throw new Error('File recovery failed');
  for(const {obj,key,legacy} of info.uses){
   if(legacy){obj.file_uri ||= file_uri;delete obj.url;}
   else if(info.private)obj[key]=file_uri;
  }
 }));
}