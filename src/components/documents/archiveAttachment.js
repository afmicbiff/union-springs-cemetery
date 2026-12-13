import {base44} from '@/api/base44Client';
import {toast} from 'sonner';

export default async function archiveAttachment(client,source,member_id,doc){
 try {
  const {data}=await base44.functions.invoke('manageDocuments',{action:'archive',documents:[{source,member_id,doc_id:doc.id||doc.file_uri||doc.url}]});
  if(data.processed!==1)throw new Error('Not archived');
  client.invalidateQueries();
  toast.success('Archived. Restore from Documents → Document archive.');
  return true;
 }catch{toast.error('Could not confirm archiving. Refresh and check the document archive.');return false;}
}