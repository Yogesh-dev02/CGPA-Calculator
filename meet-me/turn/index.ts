// Supabase Edge Function name: meet-turn. Leave JWT verification enabled.
import {createClient} from "npm:@supabase/supabase-js@2"
const auth=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
const headers={'Access-Control-Allow-Origin':'https://yogesh-dev02.github.io','Access-Control-Allow-Headers':'authorization, apikey, x-client-info, content-type','Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
const reply=(value:object,status=200)=>Response.json(value,{status,headers})
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response(null,{headers})
 if(req.method!=='POST')return reply({},405)
 const jwt=req.headers.get('Authorization')?.replace(/^Bearer /i,'')
 if(!jwt)return reply({},401)
 const {data,error}=await auth.auth.getUser(jwt)
 if(error||!data.user)return reply({},401)
 const id=Deno.env.get('TURN_KEY_ID'),token=Deno.env.get('TURN_KEY_API_TOKEN')
 if(!id||!token)return reply({},503)
 try{
 const r=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(id)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ttl:3600}),signal:AbortSignal.timeout(4500)})
 if(!r.ok)return reply({},502)
 const result=await r.json()
 if(!Array.isArray(result.iceServers))return reply({},502)
 return reply({iceServers:result.iceServers})
 }catch{return reply({},502)}
})
