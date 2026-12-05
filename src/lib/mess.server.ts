import { getRequestHeader } from '@tanstack/react-start/server';
export async function cloud<T>(path:string,body?:unknown,authenticated=false):Promise<T>{
 const url=process.env['SUPABASE_URL'];const key=process.env['SUPABASE_PUBLISHABLE_KEY'];
 if(!url||!key) throw new Error('The restaurant service is not configured.');
 const headers=new Headers({apikey:key,'Content-Type':'application/json'});
 if(authenticated){const bearer=getRequestHeader('authorization');if(!bearer)throw new Error('Please sign in.');headers.set('Authorization',bearer);}
 const response=await fetch(`${url}/rest/v1/${path}`,{method:body===undefined?'GET':'POST',headers,...(body===undefined?{}:{body:JSON.stringify(body)})});
 const result=await response.json();
 if(!response.ok)throw new Error(typeof result.message==='string'?result.message:'The restaurant service is temporarily unavailable.');
 return result as T;
}
