(() => {
  // src/parts.js
  var partSize = 6 * 1024 * 1024;
  var maxSize = 500 * 1024 * 1024;
  var types = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp", webm: "video/webm", mp4: "video/mp4" };
  var base = "https://tehllubrubzoaopxavfm.supabase.co/storage/v1/object/public/moments/";
  function describe(src) {
    if (!src?.startsWith(base)) return;
    const path = src.slice(base.length);
    const m = /^([a-f0-9-]{36}\/mm1-[a-f0-9-]{36}-([0-9]{7,9}))\/0\.(jpeg|png|webp|webm|mp4)$/.exec(path);
    if (!m) return;
    const size = Number(m[2]);
    if (size <= partSize || size > maxSize) return;
    return { path, size, type: types[m[3]], count: Math.ceil(size / partSize), part: (i) => m[1] + "/" + i + "." + m[3] };
  }
  async function piece(info, i, signal) {
    const wanted = Math.min(partSize, info.size - i * partSize);
    for (let retry = 0; ; retry++) {
      try {
        const r = await fetch(base + info.part(i), { signal, credentials: "omit", referrerPolicy: "no-referrer" });
        if (!r.ok || Number(r.headers.get("content-length")) > wanted) throw Error("Media unavailable");
        const b = await r.blob();
        if (b.size !== wanted) throw Error("Incomplete media");
        return b;
      } catch (e) {
        if (signal?.aborted || retry >= 2) throw e;
        await new Promise((r) => setTimeout(r, 600 * (retry + 1)));
      }
    }
  }

  // src/worker.js
  self.addEventListener("install", (event) => event.waitUntil(self.skipWaiting()));
  self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
  var prefix = self.registration.scope + "media-v1/";
  var cache = /* @__PURE__ */ new Map();
  function fetchPart(info, i) {
    const key = info.part(i);
    if (!cache.has(key)) {
      const pending = piece(info, i).catch((e) => {
        cache.delete(key);
        throw e;
      });
      cache.set(key, pending);
      if (cache.size > 3) cache.delete(cache.keys().next().value);
    }
    return cache.get(key);
  }
  function rangeResponse(req, info) {
    const size = info.size, range = req.headers.get("range");
    let start = 0, end = size - 1;
    const invalid = () => new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + size } });
    if (range) {
      const m = /^bytes=(\d*)-(\d*)$/i.exec(range);
      if (!m || !m[1] && !m[2]) return invalid();
      if (!m[1]) start = Math.max(0, size - Number(m[2]));
      else {
        start = Number(m[1]);
        if (m[2]) end = Math.min(end, Number(m[2]));
      }
      if (start > end) return invalid();
    }
    let offset = start;
    const headers = { "Content-Type": info.type, "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes", "X-Content-Type-Options": "nosniff", "Cache-Control": "no-store" };
    if (range) headers["Content-Range"] = "bytes " + start + "-" + end + "/" + size;
    const body = req.method === "HEAD" ? null : new ReadableStream({ async pull(c) {
      const i = Math.floor(offset / partSize), chunk = await fetchPart(info, i);
      const next = Math.min(end + 1, (i + 1) * partSize, offset + 262144);
      c.enqueue(new Uint8Array(await chunk.slice(offset - i * partSize, next - i * partSize).arrayBuffer()));
      offset = next;
      if (offset > end) c.close();
    } });
    return new Response(body, { status: range ? 206 : 200, headers });
  }
  self.addEventListener("fetch", (e) => {
    if (!e.request.url.startsWith(prefix) || !["GET", "HEAD"].includes(e.request.method)) return;
    const info = describe(base + e.request.url.slice(prefix.length));
    if (info) e.respondWith(rangeResponse(e.request, info));
  });
})();

self.addEventListener('push',event=>{
 let payload={}
 try{payload=event.data?.json()||{}}catch{}
 const topic=payload.topic||'activity'
 const labels={test:'Push notifications are working on this device.',message:'New message',photo:'New photo in Messages',music:'New song in Messages',file:'New file in Messages',video:'New video in Messages',call:'Tap to open your call in Messages.',reaction:'New message reaction',like:'Someone liked your post',comment:'New comment on your post',follow:'You have a new follower',block:'Account privacy update'}
 const path=['message','photo','music','file','video','call','reaction'].includes(topic)?'#messages':'#notifications'
 const sender=typeof payload.sender==='string'?payload.sender.slice(0,60):''
 const preview=typeof payload.preview==='string'?payload.preview.replace(/[\\r\\n]+/g,' ').trim().slice(0,140):''
 const body=topic==='message'?(preview?(sender?sender+': ':'')+preview:(sender?sender+' sent you a message':'New message')):topic==='call'?(sender?(sender+' is calling you'+(preview?' · '+preview:'')):'Someone is calling you'):(Object.prototype.hasOwnProperty.call(labels,topic)?labels[topic]:'You have new activity. Tap to view.')
 event.waitUntil((async()=>{
 const test=topic==='test',call=topic==='call'
 const tag=test?'meet-me-test-'+Date.now():call?'meet-me-incoming-call':'meet-me-'+(path==='#messages'?'message':'activity')
 const title=test?'Meet Me · Push test':call?'Incoming call · Meet Me':'Meet Me'
 const options={body:test?'This browser received the server test.':body,tag,renotify:true,icon:'./meet-192.png',badge:'./notification-small.png',data:{path,topic,sender},requireInteraction:test||call,silent:false,vibrate:call?[500,250,500,250,700]:[160,80,160],...(call?{actions:[{action:'open-chat',title:'Open Meet Me'},{action:'dismiss',title:'Dismiss'}]}:{})}
 let shown=false
 try{
  try{await self.registration.showNotification(title,options)}
  catch{await self.registration.showNotification(title,{body:options.body,tag,data:{path}})}
  shown=true
 }finally{
  const receipt={type:'meet-push-result',time:Date.now(),test,shown}
  const save=async()=>{const cache=await caches.open('meet-delivery-v1');await cache.put(new URL(test?'__mm_test':'__mm_push',self.registration.scope).href,new Response(JSON.stringify(receipt)))}
  const notify=async()=>{const tabs=await self.clients.matchAll({type:'window',includeUncontrolled:true});for(const tab of tabs)if(tab.url.startsWith(self.registration.scope))tab.postMessage(receipt)}
  await Promise.allSettled([save(),notify()])
 }
 })())
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 if(event.action==='dismiss')return
 event.waitUntil((async()=>{
   const path=event.notification.data?.path==='#messages'?'#messages':'#notifications'
   const target=new URL(path,self.registration.scope)
   const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true})
   for(const win of windows){
     const url=new URL(win.url)
     if(url.origin!==target.origin||url.pathname!==target.pathname)continue
     await win.focus()
     win.postMessage({type:'meet-open-alerts',path})
     return
   }
   await self.clients.openWindow(target.href)
 })())
})
