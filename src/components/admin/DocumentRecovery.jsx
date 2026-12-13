import React from 'react';
import {useInfiniteQuery,useMutation,useQueryClient} from '@tanstack/react-query';
import {base44} from '@/api/base44Client';
import SecureFileLink from '@/components/documents/SecureFileLink';
import {Button} from '@/components/ui/button';
import {toast} from 'sonner';

export default function DocumentRecovery(){
 const client=useQueryClient();
 const query=useInfiniteQuery({queryKey:['archived-documents'],initialPageParam:0,
  queryFn:({pageParam})=>base44.entities.DocumentArchive.filter({state:'archived'},'-created_date',25,pageParam),
  getNextPageParam:(last,pages)=>last.length===25?pages.length*25:undefined});
 const restore=useMutation({mutationFn:id=>base44.functions.invoke('manageDocuments',{action:'restore',archiveId:id}),
  onSuccess:()=>{client.invalidateQueries();toast.success('Restored to the original record');},
  onError:()=>toast.error('Could not restore. Check that the original record still exists. The archive is retained.')});
 const items=query.data?.pages.flat()||[];
 return <div className="space-y-3 rounded-lg border p-4">
  <h3>Document archive</h3>
  {query.isLoading?'Loading archive…':query.isError?<Button onClick={()=>query.refetch()}>Retry archive</Button>:!items.length?'No archived documents.':null}
  {items.map(item=><div key={item.id} className="flex flex-wrap items-center gap-3 border-t pt-3 text-sm">
   <div className="min-w-0 flex-1 break-words"><strong>{item.document.name}</strong><p>{item.owner_label} · {item.source}</p><small>Archived {new Date(item.created_date).toLocaleDateString()} by {item.archived_by}</small></div>
   <SecureFileLink doc={item.document}/><Button disabled={restore.isPending} onClick={()=>{if(confirm(`Restore ${item.document.name} to ${item.owner_label}?`))restore.mutate(item.id)}}>Restore</Button>
  </div>)}
  {query.hasNextPage&&<Button disabled={query.isFetching} onClick={()=>query.fetchNextPage()}>Load more</Button>}
 </div>;
}