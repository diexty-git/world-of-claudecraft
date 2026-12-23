const cors={'Access-Control-Allow-Origin':'https://diexty-git.github.io','Access-Control-Allow-Headers':'apikey,content-type,authorization,x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'};
const reply=(status:number,msg:string)=>Response.json({message:msg},{status,headers:cors});
Deno.serve(async(req)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 if(req.method!=='POST'||Number(req.headers.get('content-length'))>2048)return reply(400,'bad_request');
 try{
  const {login,password}=await req.json();
  if(typeof login!=='string'||!/^[a-z][a-z0-9_]{3,23}$/.test(login)||typeof password!=='string'||password.length<10||new TextEncoder().encode(password).length>72)return reply(400,'invalid');
  const url=Deno.env.get('SUPABASE_URL')!;
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const headers={apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'};
  const quota=await fetch(url+'/rest/v1/rpc/woc_signup_slot',{method:'POST',headers,body:'{}'});
  if(!quota.ok||await quota.json()!==true)return reply(429,'rate_limit');
  const r=await fetch(url+'/auth/v1/admin/users',{method:'POST',headers,body:JSON.stringify({email:login+'@players.claudecraft.invalid',password,email_confirm:true,app_metadata:{woc:true}})});
  if(r.ok)return reply(201,'created');
  const e=await r.json();return reply(e.error_code==='email_exists'?409:400,'registration_failed');
 }catch{return reply(503,'unavailable')}
});