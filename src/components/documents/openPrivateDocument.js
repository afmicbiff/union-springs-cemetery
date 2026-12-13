import { base44 } from '@/api/base44Client';
export default async function openPrivateDocument(file_uri, reservationId) {
  const tab = window.open('about:blank', '_blank');
  if (tab) tab.opener = null;
  try {
    const {data} = await base44.functions.invoke('getSafeFileDownload', {file_uri, reservationId});
    if (!data.signed_url) throw new Error('No download available');
    if (tab && !tab.closed) tab.location.replace(data.signed_url);
    else window.location.assign(data.signed_url);
  } catch (error) {
    tab?.close();
    throw error;
  }
}