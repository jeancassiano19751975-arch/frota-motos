// Service worker do Frota Motos: cache do app + notificações push (Firebase Cloud Messaging)
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyCtR7WWp8-CzgaS47on3WcE0cpCA4BHnRk",
  authDomain: "frota-motos-bb6f9.firebaseapp.com",
  projectId: "frota-motos-bb6f9",
  storageBucket: "frota-motos-bb6f9.firebasestorage.app",
  messagingSenderId: "726227402345",
  appId: "1:726227402345:web:590e54fd4dac81064becf8"
});
// Mensagens com "notification" aparecem sozinhas com o app fechado
firebase.messaging();

const CACHE='frota-v5';
const ARQS=['./','index.html','firebase-config.js','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(ARQS)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==CACHE).map(k=>caches.delete(k)))));self.clients.claim()});
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin)return; // Firebase e fontes passam direto
  // rede primeiro (pega versão nova), cache se estiver sem internet
  e.respondWith(fetch(e.request).then(r=>{const c=r.clone();caches.open(CACHE).then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request).then(r=>r||caches.match('index.html'))));
});
// Tocar na notificação abre (ou traz pra frente) o app
self.addEventListener('notificationclick',e=>{
  e.notification.close();
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(ws=>{
    const w=ws.find(x=>x.url.includes('/frota-motos/'));return w?w.focus():clients.openWindow('./');
  }));
});
