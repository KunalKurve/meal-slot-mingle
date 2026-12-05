import { queryOptions } from '@tanstack/react-query';
import { getStaffData } from './mess.functions';
export const staffQuery=queryOptions({queryKey:['staff-mess'],queryFn:()=>getStaffData(),staleTime:10000,refetchInterval:30000});
