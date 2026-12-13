import {createClientFromRequest} from 'npm:@base44/sdk@0.8.54';
import {snapshot,references,collectFiles} from '../../shared/backupFiles.ts';

export default async function(req){
 try{
  const app=createClientFromRequest(req),user=await app.auth.me().catch(()=>null);
  if(user?.role!=='admin')return Response.json({error:'Admin required'},{status:user?403:401});
  const {preview}=await req.json().catch(()=>({}));
  const client=app.asServiceRole;
  const data=await snapshot(client.entities);
  const refs=references(data);
  const stats={records:Object.values(data).reduce((sum,list)=>sum+list.length,0),files:refs.size,archived:data.archive.filter(a=>a.state==='archived').length};
  if(preview)return Response.json(stats);
  const timestamp=new Date().toISOString();
  const files=await collectFiles(client,refs);
  const filename=`cemetery_${timestamp.replace(/[:.]/g,'-')}.json`;
  const metadata={timestamp,created_by:user.email,version:'2.0'};
  const file=new File([JSON.stringify({metadata,data,files})],filename,{type:'application/json'});
  const {file_uri}=await client.integrations.Core.UploadPrivateFile({file});
  if(!file_uri)throw new Error('Snapshot storage failed');
  await client.entities.Backup.create({filename,file_uri,file_size:file.size,created_by_email:user.email,status:'completed',stats});
  return Response.json({stats});
 }catch(error){return Response.json({error:error.message},{status:500})}
}