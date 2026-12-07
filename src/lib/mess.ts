import { queryOptions } from '@tanstack/react-query';
import { getPublicData } from './mess.functions';
import type { Tables } from '@/integrations/supabase/types';
export type Meal = 'breakfast' | 'lunch' | 'dinner';
export type Availability = {slot_id:string;outlet_id:string;date:string;meal_type:Meal;start_time:string;end_time:string;capacity:number;arrival_time:string;seats_free:number;bookable:boolean};
export type Booking = {code:string;date:string;meal_type:Meal;arrival_time:string;party_size:number;status:string;can_cancel?:boolean;customer_code?:string|null};
export type PublicData = {outlets:Tables<'outlets'>[];menus:Tables<'menu_days'>[];announcements:Tables<'announcements'>[];plans:Tables<'plans'>[];availability:Availability[];today:string;now:string};
export const publicQuery = queryOptions({queryKey:['public-mess'],queryFn:()=>getPublicData(),staleTime:15000,refetchInterval:30000});
export const mealName = (m:string) => m.charAt(0).toUpperCase()+m.slice(1);
export const time = (value:string) => {const [h='0',m='00']=value.split(':');const hour=Number(h);return `${hour%12||12}:${m} ${hour>=12?'pm':'am'}`};
export const dateLabel = (date:string) => date.slice(0,10).split('-').reverse().join('/');
export const indiaDate = (date = new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
export const indiaTime = (date = new Date()) => new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit',hour12:false}).format(date);
export const rupees = (n:number) => `₹${n.toLocaleString('en-IN')}`;
export const meta = (title:string,description:string) => ({meta:[{title:`${title} | SBR’s Shashank Restaurant`},{name:'description',content:description},{property:'og:title',content:`${title} | SBR’s Shashank Restaurant`},{property:'og:description',content:description},{property:'og:type',content:'website'},{name:'twitter:card',content:'summary_large_image'}]});
export function canBook(arrival:string,now:string){return Date.parse(arrival)>Date.parse(now)+30*60000 && Date.parse(arrival)<=Date.parse(now)+4*86400000;}
export function canCancel(arrival:string,now:string){return Date.parse(arrival)>=Date.parse(now)+60*60000;}
