// Supabase Edge Function "meet-push". Use verify_jwt = false.
// Device requests verify Supabase Auth here. The database webhook uses a separate secret.
import {createClient} from "npm:@supabase/supabase-js@2"
import webpush from "npm:web-push@3.6.7"
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}})
const origin="https://yogesh-dev02.github.io"
const allowed=[origin,"https://meetme-community.pages.dev",...(Deno.env.get("MEET_WEB_ORIGINS")||"").split(",").map(x=>x.trim()).filter(Boolean)]
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}

function valid(endpoint:string){
 if(typeof endpoint!=="string"||endpoint.length>2048)return false
 try{
  const url=new URL(endpoint)
  if(url.protocol!=="https:"||url.username||url.password||url.port||url.hash)return false
  const h=url.hostname
  return h==="fcm.googleapis.com"||h==="updates.push.services.mozilla.com"||h==="web.push.apple.com"||h.endsWith(".push.apple.com")||h.endsWith(".notify.windows.com")||h.endsWith(".notify.windows.net")
 }catch{return false}
}
async function send(device:{endpoint:string,subscription_keys:any},keys:{publicKey:string,privateKey:string},topic:string,notice?:{sender?:string,preview?:string}){
 const endpoint=device.endpoint
 if(!valid(endpoint))throw new Error("Invalid push provider")
 const sub=device.subscription_keys
 const payload={topic,
  ...(topic==="message"&&notice?{
   sender:typeof notice.sender==="string"?notice.sender.slice(0,60):"",
   preview:typeof notice.preview==="string"?notice.preview.slice(0,140):""
  }:{})
 }
 const options={TTL:topic==="call"?35:3600,urgency:"high" as const,vapidDetails:{subject:origin+"/meet-me/",publicKey:keys.publicKey,privateKey:keys.privateKey}}
 const packet=webpush.generateRequestDetails({endpoint,keys:sub||undefined},sub?JSON.stringify(payload):null,options)
 const headers=new Headers(packet.headers as Record<string,string>)
 headers.delete("content-length")
 const result=await fetch(endpoint,{method:"POST",headers,body:packet.body?new Uint8Array(packet.body):new Uint8Array(),redirect:"error",signal:AbortSignal.timeout(8000)})
 await result.body?.cancel()
 if(result.status===404||result.status===410){await db.from("mm_push_devices").delete().eq("endpoint",endpoint);throw new Error("Subscription expired")}
 else if(!result.ok)throw new Error("Delivery failed")
}
Deno.serve(async(req)=>{
 const requestOrigin=req.headers.get("origin")
 const responseHeaders={...headers,"Access-Control-Allow-Origin":requestOrigin&&allowed.includes(requestOrigin)?requestOrigin:origin,"Vary":"Origin"}
 const reply=(data:object,status=200)=>Response.json(data,{headers:responseHeaders,status})
 if(requestOrigin&&!allowed.includes(requestOrigin))return reply({},403)
 if(req.method==="OPTIONS")return new Response(null,{headers:responseHeaders})
 if(req.method!=="POST")return reply({},405)
 try{
  const hook=req.headers.get("x-mm-hook")
  const body=await req.json()
  if(!hook&&body.action==="login"){
   const name=body.username
   if(typeof name!=="string"||!/^[a-z0-9_][a-z0-9_.]{1,38}[a-z0-9_]$/.test(name)||typeof body.password!=="string"||body.password.length>4096)return reply({},400)
   const {data:profile,error:lookup}=await db.from("profiles").select("id").eq("username",name).maybeSingle()
   if(lookup)return reply({},503)
   let email="unknown-"+crypto.randomUUID()+"@example.invalid"
   if(profile){
    const {data}=await db.auth.admin.getUserById(profile.id)
    if(data?.user?.email)email=data.user.email
   }
   const login=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_ANON_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}})
   const {data,error}=await login.auth.signInWithPassword({email,password:body.password})
   if(error?.status===429)return reply({},429)
   if(error||!data.session||data.user?.id!==profile?.id)return reply({},401)
   return reply({access_token:data.session.access_token,refresh_token:data.session.refresh_token})
  }
  let uid=""
  if(!hook){
   const token=req.headers.get("Authorization")?.replace(/^Bearer /i,"")
   if(!token)return reply({},401)
   const {data,error}=await db.auth.getUser(token)
   if(error||!data.user)return reply({},401)
   uid=data.user.id
  }
  if(!hook&&body.action==="turn"){
 const id=Deno.env.get('TURN_KEY_ID'),token=Deno.env.get('TURN_KEY_API_TOKEN')
 if(!id||!token)return reply({},503)
 try{
 const r=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(id)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ttl:3600}),signal:AbortSignal.timeout(4500)})
 if(!r.ok)return reply({},502)
 const result=await r.json()
 if(!Array.isArray(result.iceServers))return reply({},502)
 return reply({iceServers:result.iceServers})
 }catch{return reply({},502)}
  }
  const {data:config,error}=await db.from("mm_push_settings").select("*").eq("id",1).single()
  if(error||!config)return reply({},503)
  if(hook&&config.hook!==hook)return reply({},403)
  let keys=config.vapid
  if(!keys){
   await db.from("mm_push_settings").update({vapid:webpush.generateVAPIDKeys()}).eq("id",1).is("vapid",null)
   const {data}=await db.from("mm_push_settings").select("vapid").eq("id",1).single()
   keys=data?.vapid
   if(!keys)return reply({},503)
  }
  if(hook){
   if(!Array.isArray(body.members))return reply({},400)
   const {data,error}=await db.from("mm_push_devices").select("endpoint,subscription_keys").in("member",body.members)
   if(error)return reply({},503)
   const notice={sender:typeof body.sender==="string"?body.sender.slice(0,60):"",preview:typeof body.preview==="string"?body.preview.slice(0,140):""}
   const results=await Promise.allSettled(data.map(d=>send(d,keys,body.topic||"activity",notice)))
   return reply({failed:results.filter(r=>r.status==="rejected").length})
  }
  if(body.action==="key")return reply({key:keys.publicKey})
  const endpoint=body.endpoint
  if(!valid(endpoint))return reply({error:"unsupported_push_host"},400)
  if(body.action==="test"){
   const {data}=await db.from("mm_push_devices").select("endpoint,subscription_keys").eq("member",uid).eq("endpoint",endpoint).maybeSingle()
   if(!data)return reply({},404)
   await send(data,keys,"test")
   return reply({ok:true})
  }
  if(body.action==="remove"){
    const {error}=await db.from("mm_push_devices").delete().eq("member",uid).eq("endpoint",endpoint)
    return reply({ok:!error},error?503:200)
  }
  if(body.action!=="add")return reply({},400)
  const {count,error:countErr}=await db.from("mm_push_devices").select("*",{count:"exact",head:true}).eq("member",uid)
  if(countErr)return reply({},503)
  if(Number(count)>=10){const {data}=await db.from("mm_push_devices").select("endpoint").eq("member",uid).eq("endpoint",endpoint).maybeSingle();if(!data)return reply({},429)}
  const {error:writeErr}=await db.from("mm_push_devices").upsert({endpoint,member:uid,subscription_keys:body.keys&&/^[a-zA-Z0-9_-]{87}$/.test(body.keys.p256dh)&&/^[a-zA-Z0-9_-]{22}$/.test(body.keys.auth)?{p256dh:body.keys.p256dh,auth:body.keys.auth}:null,touched:new Date().toISOString()})
  return reply({ok:!writeErr},writeErr?503:200)
 }catch{return reply({},500)}
})
