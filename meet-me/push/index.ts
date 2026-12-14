// Supabase Edge Function "meet-push". Use verify_jwt = false.
// Device requests verify Supabase Auth here. The database webhook uses a separate secret.
import {createClient} from "npm:@supabase/supabase-js@2"
import webpush from "npm:web-push@3.6.7"
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}})
const origin="https://yogesh-dev02.github.io"
const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Headers":"authorization, apikey, x-client-info, content-type","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store"}
const reply=(data:object,status=200)=>Response.json(data,{headers,status})
function valid(endpoint:string){
 if(typeof endpoint!=="string"||endpoint.length>2048)return false
 try{
  const url=new URL(endpoint)
  if(url.protocol!=="https:"||url.username||url.password||url.port||url.hash)return false
  const h=url.hostname
  return h==="fcm.googleapis.com"||h==="updates.push.services.mozilla.com"||h==="web.push.apple.com"||h.endsWith(".push.apple.com")||h.endsWith(".notify.windows.com")||h.endsWith(".notify.windows.net")
 }catch{return false}
}
async function send(endpoint:string,keys:{publicKey:string,privateKey:string}){
 if(!valid(endpoint))return
 const auth=webpush.getVapidHeaders(new URL(endpoint).origin,origin+"/meet-me/",keys.publicKey,keys.privateKey,"aes128gcm")
 const result=await fetch(endpoint,{method:"POST",headers:{...auth,TTL:"120",Urgency:"normal"},body:new Uint8Array(),redirect:"error",signal:AbortSignal.timeout(8000)})
 await result.body?.cancel()
 if(result.status===404||result.status===410)await db.from("mm_push_devices").delete().eq("endpoint",endpoint)
 else if(!result.ok)throw new Error("Delivery failed")
}
Deno.serve(async(req)=>{
 if(req.method==="OPTIONS")return new Response(null,{headers})
 if(req.method!=="POST")return reply({},405)
 try{
  const hook=req.headers.get("x-mm-hook")
  let uid=""
  if(!hook){
   const token=req.headers.get("Authorization")?.replace(/^Bearer /i,"")
   if(!token)return reply({},401)
   const {data,error}=await db.auth.getUser(token)
   if(error||!data.user)return reply({},401)
   uid=data.user.id
  }
  const body=await req.json()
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
   const {data,error}=await db.from("mm_push_devices").select("endpoint").in("member",body.members)
   if(error)return reply({},503)
   const results=await Promise.allSettled(data.map(d=>send(d.endpoint,keys)))
   return reply({failed:results.filter(r=>r.status==="rejected").length})
  }
  if(body.action==="key")return reply({key:keys.publicKey})
  const endpoint=body.endpoint
  if(!valid(endpoint))return reply({},400)
  if(body.action==="remove"){
    const {error}=await db.from("mm_push_devices").delete().eq("member",uid).eq("endpoint",endpoint)
    return reply({ok:!error},error?503:200)
  }
  if(body.action!=="add")return reply({},400)
  const {count,error:countErr}=await db.from("mm_push_devices").select("*",{count:"exact",head:true}).eq("member",uid)
  if(countErr||Number(count)>=10)return reply({},429)
  const {error:writeErr}=await db.from("mm_push_devices").upsert({endpoint,member:uid,touched:new Date().toISOString()})
  return reply({ok:!writeErr},writeErr?503:200)
 }catch{return reply({},500)}
})
