import React, {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {base44} from '@/api/base44Client';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';

export default function DeceasedPhoto({uri, busy, setBusy, onChange}) {
  const [error,setError]=useState('');
  const photo=useQuery({queryKey:['admin-portrait',uri],enabled:!!uri,retry:false,queryFn:async()=>{
    const {data}=await base44.functions.invoke('getSafeFileDownload',{file_uri:uri});
    return data.signed_url;
  }});
  async function upload(e){
    const file=e.target.files?.[0]; e.target.value='';
    if(!file)return;
    setError(''); setBusy(true);
    try {
      if(file.size>8*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)) throw new Error('Choose a JPG, PNG or WebP up to 8 MB.');
      const bitmap=await window.createImageBitmap(file);
      const scale=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(bitmap.width*scale)); canvas.height=Math.max(1,Math.round(bitmap.height*scale));
      canvas.getContext('2d').drawImage(bitmap,0,0,canvas.width,canvas.height); bitmap.close();
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',0.91));
      if(!blob)throw new Error('Could not read this image.');
      const {file_uri}=await base44.integrations.Core.UploadPrivateFile({file:new File([blob],'portrait.jpg',{type:'image/jpeg'})});
      const {data}=await base44.functions.invoke('scanFileForVirus',{file_uri,context:'deceased portrait'});
      if(!data.clean)throw new Error('Photo did not pass scanning.');
      onChange(file_uri);
    } catch(err){setError(err.message || 'Photo upload failed.');} finally {setBusy(false);}
  }
  return <div className="space-y-2">
    <Label htmlFor="portrait">Private portrait · Administrators only</Label>
    {photo.data && <img className="h-28 rounded-md object-contain" src={photo.data} alt="Portrait preview"/>}
    <Input id="portrait" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={upload}/>
    <p className="text-xs text-muted-foreground" role="status">{busy?'Uploading and scanning…':photo.isLoading?'Loading preview…':photo.isError?'Preview unavailable.':'JPG, PNG or WebP up to 8 MB. Save the record to keep the photo.'}</p>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </div>;
}