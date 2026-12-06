import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { getStaffData, ownerSave } from '@/lib/mess.functions';
import { Page } from './mess-ui';
import { Button } from './ui/button';
import type { ReactNode } from 'react';
import type { StaffData } from '@/lib/mess.functions';
export function StaffWorkspace({title,owner=false,children}:{title:string;owner?:boolean;children:(data:StaffData)=>ReactNode}) {
 const fetch=useServerFn(getStaffData);const query=useQuery({queryKey:['staff-mess'],queryFn:()=>fetch(),refetchInterval:30000});
 return <Page title={title}>{query.isPending?<p role="status">Loading…</p>:query.error?<div role="alert"><p>{query.error.message}</p><Button onClick={()=>query.refetch()}>Try again</Button></div>:!query.data.outlet?<p>Your account is ready. An owner must assign outlet access before you can use the counter.</p>:owner&&!query.data.roles.some(r=>r.outlet_id===query.data.outlet?.id&&r.role==='owner')?<p>Owner access is required for this page.</p>:children(query.data)}</Page>;
}
export function useOwnerSave(){const query=useQueryClient();return useMutation({mutationFn:useServerFn(ownerSave),onSuccess:async()=>{await query.invalidateQueries({queryKey:['staff-mess']});await query.invalidateQueries({queryKey:['public-mess']})}})}
export function SaveStatus({pending,error,success}:{pending:boolean;error:Error|null;success:boolean}){return <>{error&&<p role="alert" className="text-destructive">{error.message}</p>}{success&&<p role="status" className="text-primary">Saved.</p>}<Button disabled={pending}>{pending?'Saving…':'Save changes'}</Button></>}
