const key='gradepath-app-v2', base=self.registration.scope
const files=['./','index.html','app.webmanifest','icon-192.png','icon-512.png'].map(p=>new URL(p,base).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
for(const name of await caches.keys()) if(name.startsWith('gradepath-app-v')&&name!==key)await caches.delete(name)
await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
const url=new URL(e.request.url)
url.search=''
if(e.request.method!=='GET'||!files.includes(url.href))return
e.respondWith((async()=>{
const cache=await caches.open(key)
try{
const res=await fetch(e.request)
if(res.ok&&!res.redirected)await cache.put(url.href,res.clone()).catch(()=>{})
return res
}catch{return await cache.match(url.href)||Response.error()}
})())
})