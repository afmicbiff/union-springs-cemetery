import React,{useState} from 'react';
import {base44} from '@/api/base44Client';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {useQueryClient} from '@tanstack/react-query';
import {toast} from 'sonner';

export default function BackupRestore(){
 const client=useQueryClient();
 const [open,setOpen]=useState(false),[bundle,setBundle]=useState(null),[busy,setBusy]=useState(false),[choice,choose]=useState('');
 async function read(file){
  setBundle(null);choose('');if(!file)return;setBusy(true);
  try{
   const {data,files=[],metadata}=JSON.parse(await file.text());
   if(!data||!metadata?.version)throw Error();
   const options=[];
   for(const collection of ['members','employees','vendors','vendorInvoices','newReservations','deceased'])for(const r of data[collection]||[]){
    (r.documents||r.signed_documents||[]).forEach((d,index)=>{if(d.file_uri&&files.length)options.push({collection,owner:r.id,index,label:`${collection} · ${r.company_name||r.requester_name||r.invoice_number||[r.first_name,r.last_name].join(' ')} · ${d.name}`})});
   }
   setBundle({file,options,files});
  }catch{toast.error('Choose a valid cemetery backup.')}finally{setBusy(false)}
 }
 async function restore(){
  if(!confirm(choice==='records'?'Add missing records? Existing IDs are skipped. Matching records with different IDs can be duplicated.':'Place a recovered copy in the document archive?'))return;
  setBusy(true);
  try{
   const {file_uri}=await base44.integrations.Core.UploadPrivateFile({file:bundle.file});
   const {data}=await base44.functions.invoke('restoreSystem',{file_uri,selected:choice==='records'?null:bundle.options[Number(choice)]});
   toast.success(choice==='records'?`${data.details.added} records added, ${data.details.skipped} existing IDs skipped.`:'Recovered copy available in Documents → Document archive.');
   client.invalidateQueries();setBundle(null);setOpen(false);
  }catch(e){toast.error(e.response?.data?.error||'Recovery interrupted. Review records before retrying.')}finally{setBusy(false)}
 }
 return <Dialog open={open} onOpenChange={v=>{if(!busy){setOpen(v);setBundle(null);choose('')}}}><Button variant="outline" onClick={()=>setOpen(true)}>Restore data</Button><DialogContent><DialogTitle>Recover from a backup</DialogTitle><DialogDescription>Select a downloaded backup. Restore missing records or recover one attachment for admin review. Existing records are not overwritten.</DialogDescription>
 <input className="w-full" type="file" accept=".json" disabled={busy} onChange={e=>read(e.target.files?.[0])}/>
 {bundle&&<><p className="text-sm">{bundle.files.length} embedded files. Public media keeps its original links. Older backups may only contain references.</p><select aria-label="Recovery option" className="w-full min-w-0 rounded border p-2" value={choice} disabled={busy} onChange={e=>choose(e.target.value)}><option value="">Choose what to restore</option><option value="records">All missing records</option>{bundle.options.map((o,i)=><option key={i} value={i}>{o.label}</option>)}</select></>}
 <Button disabled={busy||!bundle||!choice} onClick={restore}>{busy?'Processing…':'Continue'}</Button></DialogContent></Dialog>;
}