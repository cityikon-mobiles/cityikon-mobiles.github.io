/* Cityikon Mobiles service worker — offline app shell */
var CACHE="cityikon-v66";
var SHELL=[
  "./",
  "./index.html",
  "./icon-192.png",
  "./icon-512.png",
  "./phone-192.png",
  "./phone-512.png",
  "./manifest.webmanifest",
  "./lib/firebase-app-compat.js",
  "./lib/firebase-auth-compat.js",
  "./lib/firebase-firestore-compat.js",
  "./lib/firebase-storage-compat.js",
  "./lib/jspdf.umd.min.js",
  "./lib/heic.js?v=4216445a"
];
self.addEventListener("install",function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){return c.addAll(SHELL.map(function(u){return new Request(u,{cache:"reload"})})).catch(function(){})}));
});
self.addEventListener("activate",function(e){
  e.waitUntil(caches.keys().then(function(keys){
    return Promise.all(keys.map(function(k){if(k!==CACHE&&k!=="hisaab")return caches.delete(k)}));
  }).then(function(){return self.clients.claim()}));
});
self.addEventListener("fetch",function(e){
  var req=e.request;
  if(req.method!=="GET")return;
  var h=req.url;
  /* Let all Firebase data/auth/storage traffic go straight to network —
     Firestore's own offline cache handles connectivity. */
  if(/firestore\.googleapis|firebaseio|identitytoolkit|securetoken|firebaseinstallations|firebasestorage|googleapis\.com/.test(h))return;
  /* Page loads: try network (to pick up updates), fall back to cached app. */
  if(req.mode==="navigate"){
    /* Other pages (/imei/, /used/, /sec/, /invoice/) are separate apps: always load them normally. */
    var p=new URL(h).pathname;
    if(!(p==="/"||p==="/index.html")){
      /* Load fresh when online, keep a copy of that page for offline use. */
      e.respondWith(fetch(req,{cache:"no-cache"}).then(function(res){
        if(res&&res.status===200){var cp=res.clone();caches.open(CACHE).then(function(c){c.put(req,cp)})}
        return res;
      }).catch(function(){return caches.match(req,{ignoreSearch:true})}));
      return;
    }
    /* Open instantly from cache; fetch the latest in the background for next time. */
    var update=fetch(req,{cache:"no-cache"}).then(function(res){
      if(res&&res.status===200){var copy=res.clone();caches.open(CACHE).then(function(c){c.put("./index.html",copy)})}
      return res;
    });
    e.respondWith(
      caches.match("./index.html").then(function(m){
        if(m){e.waitUntil(update.catch(function(){}));return m}
        return update.catch(function(){return caches.match("./")});
      })
    );
    return;
  }
  /* App files + CDN libraries: use cache first, update in background. */
  e.respondWith(
    caches.match(req).then(function(m){
      var net=fetch(req).then(function(res){
        if(res&&(res.status===200||res.type==="opaque")){var copy=res.clone();caches.open(CACHE).then(function(c){c.put(req,copy)})}
        return res;
      }).catch(function(){return m});
      return m||net;
    })
  );
});
/* Aaj ka hisaab, at 9 in the evening. The page server sends one word, the sums are only here on the phone. */
self.addEventListener("push",function(e){
  var t=new Date(),d=t.getFullYear()+"-"+("0"+(t.getMonth()+1)).slice(-2)+"-"+("0"+t.getDate()).slice(-2);
  e.waitUntil(caches.open("hisaab").then(function(c){return c.match("today")}).then(function(r){return r?r.json():null}).catch(function(){return null}).then(function(o){
    return self.registration.showNotification("Aaj ka hisaab",{body:o&&o.d===d&&o.ok&&typeof o.b==="string"?o.b.slice(0,400):"Tap to see what you sold and earned today",icon:"icon-192.png",badge:"badge.png",tag:"hisaab"})}));
});
self.addEventListener("notificationclick",function(e){
  e.notification.close();
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(function(l){
    var w=l.filter(function(c){var p=new URL(c.url).pathname;return p==="/"||p==="/index.html"})[0];
    if(w)return w.focus().then(function(){w.postMessage({go:"hisaab"})}).catch(function(){return self.clients.openWindow("/#hisaab")});
    return self.clients.openWindow("/#hisaab")}));
});
