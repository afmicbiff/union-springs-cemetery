import { secrets } from 'base44:runtime';

export async function scanDocument(client, fileUri) {
  const key = secrets.get('CLOUDMERSIVE_API_KEY');
  if (!key) throw new Error('Scanner unavailable');
  const {signed_url} = await client.integrations.Core.CreateFileSignedUrl({file_uri:fileUri, expires_in:120});
  const file = await fetch(signed_url, {signal:AbortSignal.timeout(20000)});
  if (!file.ok) throw new Error('File unavailable');
  return scanBlob(await file.blob());
}

export async function scanBlob(blob) {
  const key = secrets.get('CLOUDMERSIVE_API_KEY');
  if (!key) throw new Error('Scanner unavailable');
  const fd = new FormData();
  fd.append('inputFile', blob, 'file.bin');
  const result = await fetch('https://api.cloudmersive.com/virus/scan/file', {method:'POST', headers:{Apikey:key}, body:fd, signal:AbortSignal.timeout(30000)});
  if (!result.ok) throw new Error('File scan unavailable. Please retry.');
  const scanJson = await result.json();
  if (typeof scanJson.CleanResult !== 'boolean') throw new Error('File scan incomplete');
  const threats = (scanJson.FoundViruses || []).map(v => v.VirusName || v.Name || 'Unknown');
  return { clean:scanJson.CleanResult && !threats.length, threats, scanJson };
}