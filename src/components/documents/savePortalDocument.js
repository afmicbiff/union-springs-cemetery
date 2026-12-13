import { base44 } from '@/api/base44Client';
import { toast } from 'sonner';

export default async function savePortalDocument(kind, recordId, doc) {
  const {data} = await base44.functions.invoke('portalDocuments', {action:'save', kind, recordId, doc});
  if (!data.saved) throw new Error('Document not saved');
  if (data.warnings?.length) toast.warning(`Document saved. Could not confirm: ${data.warnings.join(', ')}. No need to upload again.`);
}