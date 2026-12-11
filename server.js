// SAHIL MODS — hosting server (pure Node.js, no dependencies)
// User Panel: /   Admin Panel: /admin   (same server, same domain)
// Admin password comes ONLY from ADMIN_PASSWORD environment variable.
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;
const DATA_FILE = path.join(ROOT, 'data.json');
const UPLOADS = path.join(ROOT, 'uploads');
fs.mkdirSync(UPLOADS, { recursive: true });

const DEFAULTS = {
  siteName: 'SAHIL MODS',
  officialLine: 'SAHIL MODS app ki ekmatra official website hai, yahin se download karein latest APK version',
  logo: '/logo.jpg',
  whatsappLink: 'https://whatsapp.com/channel/0029Va4jbZEGOj9j5wOg1p12',
  instagramLink: 'https://www.instagram.com/sahil._.1i',
  floatingButtons: true,
  installText: '1. Download button dabao\n2. APK file kholo\n3. Install dabao\n4. App kholo aur login karo',
  dhyanText: 'Sirf isi official website se download karein. Koi dusra link bheje to us par bharosa na karein.',
  fish: true,
  bubbles: true,
  titleGlow: 12,
  footerText: 'SAHIL MODS — Official Download Website',
  apps: [1, 2, 3, 4].map(i => ({
    id: 'app' + i, name: 'SAHIL MODS', logo: '/logo.jpg',
    link: '', buttonText: 'Download', visible: true
  }))
};

function loadSettings() {
  try {
    const raw = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    return Object.assign({}, DEFAULTS, raw);
  } catch { return JSON.parse(JSON.stringify(DEFAULTS)); }
}
let settings = loadSettings();
function saveSettings() {
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(settings, null, 2));
  fs.renameSync(tmp, DATA_FILE); // atomic write
}

// ---------- SSE real-time ----------
const clients = new Set();
function broadcast() {
  const msg = 'data: ' + JSON.stringify(settings) + '\n\n';
  for (const res of clients) { try { res.write(msg); } catch {} }
}

// ---------- sessions ----------
const sessions = new Set();
function parseCookies(req) {
  const out = {};
  (req.headers.cookie || '').split(';').forEach(p => {
    const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = p.slice(i + 1).trim();
  });
  return out;
}
function isAdmin(req) { return sessions.has(parseCookies(req).sm_session); }

// ---------- validation ----------
function cleanUrl(u) {
  u = String(u || '').trim();
  if (!u) return '';
  try { const x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') ? u : ''; }
  catch { return ''; }
}
function cleanText(s, max) { return String(s ?? '').slice(0, max || 500); }
function sanitize(input) {
  const s = Object.assign({}, DEFAULTS);
  s.siteName = cleanText(input.siteName, 80) || DEFAULTS.siteName;
  s.officialLine = cleanText(input.officialLine, 300);
  s.logo = /^(\/logo\.jpg|\/uploads\/[A-Za-z0-9._-]+)$/.test(input.logo || '') ? input.logo : DEFAULTS.logo;
  s.whatsappLink = cleanUrl(input.whatsappLink);
  s.instagramLink = cleanUrl(input.instagramLink);
  s.floatingButtons = !!input.floatingButtons;
  s.installText = cleanText(input.installText, 2000);
  s.dhyanText = cleanText(input.dhyanText, 2000);
  s.fish = !!input.fish; s.bubbles = !!input.bubbles;
  s.titleGlow = Math.max(0, Math.min(40, Number(input.titleGlow) || 0));
  s.footerText = cleanText(input.footerText, 200);
  s.apps = (Array.isArray(input.apps) ? input.apps : []).slice(0, 12).map((a, i) => ({
    id: cleanText(a.id, 40) || ('app' + Date.now() + i),
    name: cleanText(a.name, 80) || 'App',
    logo: /^(\/logo\.jpg|\/uploads\/[A-Za-z0-9._-]+)$/.test(a.logo || '') ? a.logo : '/logo.jpg',
    link: cleanUrl(a.link),
    buttonText: cleanText(a.buttonText, 40) || 'Download',
    visible: a.visible !== false
  }));
  return s;
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > (limit || 3e6)) { reject(new Error('too big')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}
function json(res, code, obj, headers) {
  res.writeHead(code, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, headers || {}));
  res.end(JSON.stringify(obj));
}

// ---------- shared design ----------
const CSS = `
@import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@600;800;900&family=Rajdhani:wght@500;600;700&display=swap');
*{box-sizing:border-box}
html{scroll-behavior:smooth}
body{margin:0;font-family:'Rajdhani',Arial,sans-serif;color:#fff;min-height:100vh;overflow-x:hidden;position:relative;
background:
 radial-gradient(1100px 520px at 50% -8%,rgba(224,242,254,.95),rgba(125,211,252,.55) 34%,transparent 62%),
 radial-gradient(820px 620px at 88% 18%,rgba(56,189,248,.55),transparent 60%),
 radial-gradient(760px 700px at 8% 72%,rgba(14,165,233,.5),transparent 62%),
 radial-gradient(620px 420px at 50% 108%,rgba(2,132,199,.75),transparent 65%),
 linear-gradient(180deg,#7dd3fc 0%,#38bdf8 26%,#0ea5e9 52%,#0284c7 78%,#075985 100%);
background-attachment:fixed}
body:before{content:"";position:fixed;inset:0;z-index:0;pointer-events:none;opacity:.5;
background:repeating-linear-gradient(102deg,transparent 0 90px,rgba(255,255,255,.10) 118px,transparent 170px);
mix-blend-mode:screen}
body:after{content:"";position:fixed;inset:auto 0 0 0;height:34vh;z-index:0;pointer-events:none;
background:radial-gradient(60% 100% at 50% 115%,rgba(186,230,253,.5),transparent 70%)}
#fx{position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none}
.wrap{max-width:860px;margin:auto;padding:12px 16px 96px;position:relative;z-index:2}
.official{text-align:center;font-size:12.5px;font-weight:600;letter-spacing:.4px;color:#f0f9ff;text-shadow:0 1px 8px rgba(2,60,110,.75);margin:2px 52px 8px}
.corner{position:fixed;top:10px;left:10px;width:48px;height:48px;border-radius:50%;object-fit:cover;z-index:6;border:2px solid rgba(255,255,255,.9);box-shadow:0 0 18px rgba(186,230,253,.95),0 6px 16px rgba(2,60,110,.35)}
.hero{text-align:center;padding:6px 0 2px;background:none;border:0;box-shadow:none}
.heroLogo{width:210px;height:210px;max-width:62vw;aspect-ratio:1;border-radius:30px;object-fit:cover;border:2px solid rgba(255,255,255,.9);
box-shadow:0 0 42px rgba(186,230,253,.95),0 18px 38px rgba(2,60,110,.42),inset 0 1px 0 rgba(255,255,255,.9)}
@media(max-width:560px){.heroLogo{width:178px;height:178px}}
h1{font-family:'Orbitron','Rajdhani',Arial,sans-serif;font-size:clamp(36px,9vw,56px);line-height:1.08;margin:16px 0 6px;letter-spacing:2px;font-weight:900;background:none;border:0;box-shadow:none}
h1 .w{color:#fff}h1 .b{color:#38bdf8}
.glassText{-webkit-text-stroke:1px rgba(255,255,255,.35);
text-shadow:0 0 14px rgba(186,230,253,.95),0 2px 0 rgba(255,255,255,.35),0 5px 18px rgba(2,60,110,.55)}
.hero p{font-family:'Orbitron',Arial,sans-serif;letter-spacing:3px;font-weight:800;color:#e0f2fe;text-shadow:0 2px 10px rgba(2,60,110,.7)}
.apps{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px 16px;margin:20px 0 8px}
.app{text-align:center;padding:8px 4px;background:transparent;border:0;box-shadow:none;backdrop-filter:none}
.app img{width:96px;height:96px;border-radius:24px;object-fit:cover;border:1px solid rgba(255,255,255,.65);box-shadow:0 10px 26px rgba(2,60,110,.42),0 0 20px rgba(186,230,253,.55)}
.app h3{font-family:'Orbitron',Arial,sans-serif;font-size:16px;letter-spacing:1px;margin:10px 0;text-shadow:0 2px 10px rgba(2,60,110,.75)}
.dl{display:inline-block;text-decoration:none;color:#fff;font-family:'Rajdhani',Arial,sans-serif;font-weight:700;font-size:17px;letter-spacing:.5px;padding:10px 28px;border-radius:999px;
background:linear-gradient(180deg,rgba(224,242,254,.92),rgba(56,189,248,.82) 48%,rgba(2,132,199,.92));
border:1px solid rgba(255,255,255,.9);box-shadow:0 0 20px rgba(125,211,252,.95),inset 0 1px 0 rgba(255,255,255,.95),inset 0 -8px 16px rgba(2,60,110,.28)}
.dl:active{transform:scale(.97)}
.boxes{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px;align-items:start}
@media(max-width:560px){.boxes{grid-template-columns:1fr}.official{margin:2px 44px 8px;font-size:11.5px}}
.box{background:rgba(224,242,254,.10);border:1px solid rgba(255,255,255,.28);border-radius:16px;padding:10px 13px;backdrop-filter:blur(5px);-webkit-backdrop-filter:blur(5px);
font-size:14.5px;font-weight:600;line-height:1.35;white-space:pre-line;box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.box h3{font-family:'Orbitron',Arial,sans-serif;margin:0 0 5px;font-size:14px;letter-spacing:1px;color:#f0f9ff}
.foot{text-align:center;color:#e0f2fe;font-size:13px;font-weight:600;margin-top:24px;text-shadow:0 1px 8px rgba(2,60,110,.7)}
.floatBtn{position:fixed;bottom:18px;width:60px;height:60px;border-radius:50%;display:grid;place-items:center;z-index:7;text-decoration:none;overflow:hidden;backdrop-filter:blur(3px)}
.floatBtn:before{content:"";position:absolute;inset:3px 8px auto 8px;height:42%;border-radius:50%;background:linear-gradient(180deg,rgba(255,255,255,.75),rgba(255,255,255,.05));pointer-events:none}
.floatBtn svg{width:31px;height:31px;fill:#fff;position:relative;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}
.wa{left:16px;background:radial-gradient(circle at 32% 26%,#d9f99d,#25d366 52%,#128c4a);border:1.5px solid rgba(220,252,231,.95);
box-shadow:0 0 26px rgba(37,211,102,1),0 8px 20px rgba(2,60,110,.4),inset 0 2px 7px rgba(255,255,255,.85)}
.ig{right:16px;background:radial-gradient(circle at 28% 112%,#feda75,#fa7e1e 30%,#d62976 55%,#962fbf 80%,#4f5bd5);border:1.5px solid rgba(253,224,255,.95);
box-shadow:0 0 26px rgba(214,41,118,1),0 8px 20px rgba(2,60,110,.4),inset 0 2px 7px rgba(255,255,255,.75)}
input,textarea{width:100%;padding:11px 12px;margin:5px 0 11px;border-radius:11px;border:1px solid rgba(255,255,255,.55);
background:rgba(8,47,86,.42);color:#fff;font-family:'Rajdhani',Arial,sans-serif;font-size:16px;font-weight:600;outline:none;backdrop-filter:blur(4px)}
input:focus,textarea:focus{border-color:#bae6fd;box-shadow:0 0 14px rgba(125,211,252,.8)}
input[type=checkbox],input[type=range]{accent-color:#38bdf8}
label{font-weight:700;color:#f0f9ff;text-shadow:0 1px 6px rgba(2,60,110,.6)}
.btn{display:block;width:100%;padding:13px;border:1px solid rgba(255,255,255,.85);border-radius:13px;margin:10px 0;font-family:'Rajdhani',Arial,sans-serif;font-size:17px;font-weight:700;color:#fff;cursor:pointer;
background:linear-gradient(180deg,rgba(224,242,254,.92),rgba(56,189,248,.85) 48%,rgba(2,132,199,.94));
box-shadow:0 0 20px rgba(125,211,252,.9),inset 0 1px 0 rgba(255,255,255,.95)}
.btn2{background:rgba(224,242,254,.14);border:1px solid rgba(255,255,255,.5);box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
.panel{background:rgba(224,242,254,.12);border:1px solid rgba(255,255,255,.34);border-radius:20px;padding:15px;margin:12px auto;max-width:620px;
backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);box-shadow:0 14px 34px rgba(2,60,110,.28),inset 0 1px 0 rgba(255,255,255,.4)}
.panel h3{font-family:'Orbitron',Arial,sans-serif;letter-spacing:1px}
.msg{text-align:center;color:#fef9c3;font-weight:700;min-height:22px}.row{display:flex;gap:8px}.row>*{flex:1}
.small{font-size:13.5px;color:#e0f2fe;font-weight:600}.hidden{display:none!important}
`;

const WA_SVG = '<svg viewBox="0 0 32 32"><path d="M16 3C9.4 3 4 8.3 4 14.9c0 2.6.8 5 2.3 7L4.6 28l6.3-1.6a12 12 0 0 0 5.1 1.2c6.6 0 12-5.3 12-11.9S22.6 3 16 3zm5.9 16.6c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.2z"/></svg>';
const IG_SVG = '<svg viewBox="0 0 32 32"><path d="M16 4c3.9 0 4.4 0 5.9.1 4 .2 5.8 2 6 6 .1 1.5.1 2 .1 5.9s0 4.4-.1 5.9c-.2 4-2 5.8-6 6-1.5.1-2 .1-5.9.1s-4.4 0-5.9-.1c-4-.2-5.8-2-6-6C4 20.4 4 19.9 4 16s0-4.4.1-5.9c.2-4 2-5.8 6-6C11.6 4 12.1 4 16 4zm0 3.2a8.8 8.8 0 1 0 0 17.6 8.8 8.8 0 0 0 0-17.6zm0 14.5a5.7 5.7 0 1 1 0-11.4 5.7 5.7 0 0 1 0 11.4zm9.1-14.9a2 2 0 1 0 0 4.1 2 2 0 0 0 0-4.1z"/></svg>';

const BACKGROUND_JS = `
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let __fx=null,__raf=0,__settings={fish:true,bubbles:true};
const __species=[
 {top:'#fdba74',mid:'#f97316',bot:'#c2410c',fin:'rgba(251,146,60,.75)',stripe:'#fff7ed',pattern:'clown'},
 {top:'#93c5fd',mid:'#2563eb',bot:'#172554',fin:'rgba(250,204,21,.85)',stripe:'#facc15',pattern:'tang'},
 {top:'#fef08a',mid:'#eab308',bot:'#a16207',fin:'rgba(254,240,138,.8)',stripe:'#fffbeb',pattern:'bands'},
 {top:'#fbcfe8',mid:'#ec4899',bot:'#9d174d',fin:'rgba(249,168,212,.8)',stripe:'#fdf2f8',pattern:'bands'},
 {top:'#bbf7d0',mid:'#22c55e',bot:'#14532d',fin:'rgba(134,239,172,.8)',stripe:'#f0fdf4',pattern:'spots'},
 {top:'#fecaca',mid:'#ef4444',bot:'#7f1d1d',fin:'rgba(252,165,165,.8)',stripe:'#fff7ed',pattern:'bands'},
 {top:'#a5f3fc',mid:'#06b6d4',bot:'#155e75',fin:'rgba(103,232,249,.8)',stripe:'#ecfeff',pattern:'spots'},
 {top:'#ddd6fe',mid:'#8b5cf6',bot:'#4c1d95',fin:'rgba(196,181,253,.8)',stripe:'#f5f3ff',pattern:'tang'}];
const __fish=__species.map((sp,i)=>({sp:sp,y:.08+((i*137)%78)/100,size:.62+((i*53)%55)/70,
 speed:.018+((i*29)%30)/1400,dir:i%2?-1:1,phase:i*1.73,depth:.55+((i*41)%45)/100}));
const __bubbles=Array.from({length:30},(_,i)=>({x:((i*173)%100)/100,y:((i*269)%100)/100,
 r:3+((i*37)%24),speed:.018+((i*43)%40)/1600,wob:i*1.31}));
function __drawFish(ctx,f,t,W,H){
 const len=118*f.size,ht=len*.46,span=W+len*2;
 let x=((t*f.speed+f.phase)%1.25)*span-len;
 if(f.dir<0)x=W-x;
 const y=f.y*H+Math.sin(t*.0011+f.phase)*12;
 const wag=Math.sin(t*.009+f.phase*3)*.16;
 ctx.save();ctx.translate(x,y);ctx.scale(f.dir,1);ctx.globalAlpha=.58+f.depth*.42;
 ctx.shadowColor='rgba(2,60,110,.55)';ctx.shadowBlur=10;ctx.shadowOffsetY=5;
 const g=ctx.createLinearGradient(0,-ht/2,0,ht/2);
 g.addColorStop(0,f.sp.top);g.addColorStop(.48,f.sp.mid);g.addColorStop(1,f.sp.bot);
 // tail fin
 ctx.fillStyle=f.sp.fin;ctx.beginPath();
 ctx.moveTo(len*.28,0);ctx.quadraticCurveTo(len*.52,-ht*.62+wag*ht,len*.58,-ht*.58);
 ctx.quadraticCurveTo(len*.47,0,len*.58,ht*.58);ctx.quadraticCurveTo(len*.52,ht*.62+wag*ht,len*.28,0);ctx.fill();
 // dorsal fin
 ctx.beginPath();ctx.moveTo(-len*.08,-ht*.34);ctx.quadraticCurveTo(len*.08,-ht*.78,len*.3,-ht*.3);
 ctx.quadraticCurveTo(len*.1,-ht*.22,-len*.08,-ht*.34);ctx.fill();
 // body
 ctx.fillStyle=g;ctx.beginPath();
 ctx.moveTo(-len*.5,0);
 ctx.bezierCurveTo(-len*.34,-ht*.52,len*.08,-ht*.58,len*.34,-ht*.18);
 ctx.bezierCurveTo(len*.42,-ht*.05,len*.42,ht*.05,len*.34,ht*.18);
 ctx.bezierCurveTo(len*.08,ht*.58,-len*.34,ht*.52,-len*.5,0);ctx.fill();
 ctx.shadowBlur=0;ctx.shadowOffsetY=0;
 ctx.save();ctx.clip();
 // belly light
 const bg2=ctx.createLinearGradient(0,-ht/2,0,ht/2);
 bg2.addColorStop(0,'rgba(255,255,255,.5)');bg2.addColorStop(.38,'rgba(255,255,255,.05)');bg2.addColorStop(1,'rgba(2,60,110,.28)');
 ctx.fillStyle=bg2;ctx.fillRect(-len*.55,-ht*.6,len*1.15,ht*1.2);
 // patterns
 ctx.fillStyle=f.sp.stripe;ctx.globalAlpha*=.88;
 if(f.sp.pattern==='clown'||f.sp.pattern==='bands'){
   [-.24,.02,.26].forEach((px,i)=>{ctx.beginPath();
     ctx.ellipse(len*px,0,len*(i===1?.055:.04),ht*.56,.12,0,Math.PI*2);ctx.fill();});
 }else if(f.sp.pattern==='tang'){
   ctx.beginPath();ctx.ellipse(len*.02,0,len*.3,ht*.25,-.08,0,Math.PI*2);ctx.fill();
 }else{
   for(let i=0;i<9;i++){ctx.beginPath();
     ctx.arc(-len*.3+(i%3)*len*.24,-ht*.22+Math.floor(i/3)*ht*.22,2.6+f.size*2,0,Math.PI*2);ctx.fill();}
 }
 // scales
 ctx.globalAlpha=.28;ctx.strokeStyle='rgba(255,255,255,.85)';ctx.lineWidth=1.1;
 for(let r=0;r<4;r++)for(let c=0;c<7;c++){ctx.beginPath();
   ctx.arc(-len*.34+c*len*.11+(r%2)*len*.05,-ht*.3+r*ht*.2,len*.065,Math.PI*.12,Math.PI*.88);ctx.stroke();}
 ctx.restore();
 // pectoral fin
 ctx.globalAlpha=.8;ctx.fillStyle=f.sp.fin;ctx.beginPath();
 ctx.moveTo(-len*.12,ht*.12);ctx.quadraticCurveTo(len*.08,ht*.2+wag*ht*.4,len*.02,ht*.52);
 ctx.quadraticCurveTo(-len*.16,ht*.42,-len*.12,ht*.12);ctx.fill();
 // gill + eye + mouth
 ctx.globalAlpha=.55;ctx.strokeStyle='rgba(8,47,73,.65)';ctx.lineWidth=2;ctx.beginPath();
 ctx.arc(-len*.22,0,ht*.34,-1.05,1.05);ctx.stroke();
 ctx.globalAlpha=1;ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-len*.36,-ht*.13,ht*.105,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#082f49';ctx.beginPath();ctx.arc(-len*.375,-ht*.13,ht*.062,0,Math.PI*2);ctx.fill();
 ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(-len*.395,-ht*.165,ht*.022,0,Math.PI*2);ctx.fill();
 ctx.strokeStyle='rgba(8,47,73,.7)';ctx.lineWidth=1.6;ctx.beginPath();
 ctx.arc(-len*.47,ht*.05,ht*.07,.25,1.5);ctx.stroke();
 ctx.restore();
}
function __draw(t){
 if(!__fx)return;
 const ctx=__fx.getContext('2d'),W=__fx.width,H=__fx.height;
 ctx.clearRect(0,0,W,H);
 if(__settings.fish)__fish.forEach(f=>__drawFish(ctx,f,t,W,H));
 if(__settings.bubbles){
   __bubbles.forEach(b=>{
     const yy=(((b.y-t*b.speed/1000)%1)+1)%1;
     const x=b.x*W+Math.sin(t*.001+b.wob)*9,y=yy*(H+70)-35,r=b.r;
     const g=ctx.createRadialGradient(x-r*.35,y-r*.4,r*.08,x,y,r);
     g.addColorStop(0,'rgba(255,255,255,.98)');g.addColorStop(.32,'rgba(224,242,254,.34)');
     g.addColorStop(.78,'rgba(125,211,252,.13)');g.addColorStop(1,'rgba(186,230,253,.5)');
     ctx.save();ctx.shadowColor='rgba(186,230,253,.95)';ctx.shadowBlur=15;
     ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
     ctx.shadowBlur=0;ctx.strokeStyle='rgba(255,255,255,.78)';ctx.lineWidth=1.2;ctx.stroke();
     ctx.fillStyle='rgba(255,255,255,.95)';ctx.beginPath();
     ctx.ellipse(x-r*.36,y-r*.42,r*.2,r*.11,-.65,0,Math.PI*2);ctx.fill();ctx.restore();
   });
 }
}
function bg(s){
 __settings={fish:!!s.fish,bubbles:!!s.bubbles};
 document.querySelectorAll('.bubble,.fish').forEach(e=>e.remove());
 if(!__fx){__fx=document.createElement('canvas');__fx.id='fx';__fx.setAttribute('aria-hidden','true');
   document.body.prepend(__fx);
   const resize=()=>{const d=Math.min(2,window.devicePixelRatio||1);
     __fx.width=Math.round(innerWidth*d);__fx.height=Math.round(innerHeight*d);
     if(matchMedia('(prefers-reduced-motion: reduce)').matches)__draw(1400);};
   addEventListener('resize',resize);resize();}
 cancelAnimationFrame(__raf);
 if(matchMedia('(prefers-reduced-motion: reduce)').matches){__draw(1400);return;}
 const loop=t=>{__draw(t);__raf=requestAnimationFrame(loop);};
 __raf=requestAnimationFrame(loop);
}
`;

const USER_HTML = `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SAHIL MODS</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><style>${CSS}</style></head><body>
<img class="corner" id="corner" alt="logo">
<div class="wrap"><p class="official" id="official"></p>
<div class="hero"><img class="heroLogo" id="heroLogo" alt="logo"><h1 id="title" class="glassText"></h1></div>
<div class="apps" id="apps"></div>
<div class="boxes">
<div class="box"><h3>Install kaise karein</h3><span id="install"></span></div>
<div class="box"><h3>Dhyan dein</h3><span id="dhyan"></span></div></div>
<p class="foot" id="footer"></p></div>
<a class="floatBtn wa hidden" id="waBtn" target="_blank" rel="noopener" aria-label="WhatsApp">${WA_SVG}</a>
<a class="floatBtn ig hidden" id="igBtn" target="_blank" rel="noopener" aria-label="Instagram">${IG_SVG}</a>
<script>${BACKGROUND_JS}
function render(s){
  document.title=s.siteName; official.textContent=s.officialLine;
  corner.src=s.logo; heroLogo.src=s.logo;
  const parts=s.siteName.trim().split(/\\s+/); const last=parts.length>1?parts.pop():'';
  title.innerHTML='<span class="w">'+esc(parts.join(' '))+'</span>'+(last?' <span class="b">'+esc(last)+'</span>':'');
  title.style.textShadow='0 0 '+s.titleGlow+'px rgba(186,230,253,.95),0 2px 0 rgba(255,255,255,.25)';
  apps.innerHTML=s.apps.filter(a=>a.visible).map(a=>
    '<div class="app"><img src="'+esc(a.logo)+'" alt=""><h3>'+esc(a.name)+'</h3>'+
    (a.link?'<a class="dl" href="'+esc(a.link)+'" target="_blank" rel="noopener">'+esc(a.buttonText)+'</a>'
           :'<a class="dl" href="#" onclick="alert(\\'Download link abhi set nahi hai, admin jald lagayega\\');return false">'+esc(a.buttonText)+'</a>')+'</div>').join('');
  install.textContent=s.installText; dhyan.textContent=s.dhyanText; footer.textContent=s.footerText;
  waBtn.classList.toggle('hidden',!(s.floatingButtons&&s.whatsappLink)); waBtn.href=s.whatsappLink||'#';
  igBtn.classList.toggle('hidden',!(s.floatingButtons&&s.instagramLink)); igBtn.href=s.instagramLink||'#';
  bg(s);
}
fetch('/api/settings').then(r=>r.json()).then(render);
const es=new EventSource('/api/events');
es.onmessage=e=>render(JSON.parse(e.data));
</script></body></html>`;

const ADMIN_HTML = `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SAHIL MODS Admin Panel</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><style>${CSS}</style></head><body>
<img class="corner" id="corner" alt="logo">
<div class="wrap"><p class="official" id="official"></p>
<div class="hero"><h1 class="glassText" id="adminTitle"><span class="w">SAHIL</span> <span class="b">MODS</span></h1><p>Admin Panel</p></div>
<div class="panel" id="lock">
<label>Admin Password</label><input type="password" id="pass" placeholder="Password dalo">
<button class="btn" onclick="login()">Login</button><p class="msg" id="lockMsg"></p>
<p class="small">Password hosting par ADMIN_PASSWORD mein set hota hai. Ek baar login ke baad refresh par dobara nahi mangega; window band karne ya Logout par mangega.</p></div>
<div class="panel hidden" id="panel">
<label>Website Name</label><input id="fName">
<label>Top Official Line</label><input id="fOfficial">
<label>Logo Photo Choose Karo</label><input type="file" id="fLogoFile" accept="image/*">
<img id="logoPrev" style="width:84px;height:84px;border-radius:50%;object-fit:cover;display:block;margin:6px auto">
<label>WhatsApp Link</label><input id="fWa">
<label>Instagram Link</label><input id="fIg">
<label><input type="checkbox" id="fFloat" style="width:auto"> Floating WhatsApp/Instagram buttons dikhao</label><br>
<label><input type="checkbox" id="fFish" style="width:auto"> Fish dikhao</label><br>
<label><input type="checkbox" id="fBubbles" style="width:auto"> Bubbles dikhao</label>
<label>Title Glow</label><input type="range" id="fGlow" min="0" max="40">
<label>Install Box Text</label><textarea id="fInstall" rows="5"></textarea>
<label>Dhyan Dein Text</label><textarea id="fDhyan" rows="4"></textarea>
<label>Footer Text</label><input id="fFooter">
<h3>App Tabs</h3><div id="appList"></div>
<button class="btn btn2" onclick="addApp()">+ Naya App Jodo</button>
<button class="btn" onclick="saveAll()">Save Karo — User Panel par turant lagega</button>
<button class="btn btn2" onclick="logout()">Logout</button>
<p class="msg" id="msg"></p></div></div>
<script>${BACKGROUND_JS}
let S=null;
async function api(path,opts){const r=await fetch(path,opts);const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||'Error');return d;}
async function login(){try{await api('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:pass.value})});show();}catch(e){lockMsg.textContent=e.message;}}
async function logout(){await api('/api/admin/logout',{method:'POST'});location.reload();}
async function show(){S=await api('/api/settings');lock.classList.add('hidden');panel.classList.remove('hidden');fill();}
function fill(){official.textContent=S.officialLine;corner.src=S.logo;fName.value=S.siteName;fOfficial.value=S.officialLine;
 fWa.value=S.whatsappLink;fIg.value=S.instagramLink;fFloat.checked=S.floatingButtons;fFish.checked=S.fish;fBubbles.checked=S.bubbles;
 fGlow.value=S.titleGlow;fInstall.value=S.installText;fDhyan.value=S.dhyanText;fFooter.value=S.footerText;logoPrev.src=S.logo;adminTitle.style.textShadow='0 0 '+S.titleGlow+'px rgba(186,230,253,.95),0 2px 0 rgba(255,255,255,.35),0 5px 18px rgba(2,60,110,.55)';renderApps();bg(S);}
function renderApps(){appList.innerHTML=S.apps.map((a,i)=>
 '<div class="box" style="margin:10px 0"><b>App Tab '+(i+1)+'</b>'+
 '<label>Naam</label><input data-i="'+i+'" data-k="name" value="'+esc(a.name)+'">'+
 '<label>Download Link</label><input data-i="'+i+'" data-k="link" value="'+esc(a.link)+'" placeholder="https://...">'+
 '<label>Button Text</label><input data-i="'+i+'" data-k="buttonText" value="'+esc(a.buttonText)+'">'+
 '<label>Logo Photo</label><input type="file" accept="image/*" onchange="appLogo(this,'+i+')">'+
 '<img src="'+esc(a.logo)+'" style="width:54px;height:54px;border-radius:14px;object-fit:cover">'+
 '<label><input type="checkbox" data-i="'+i+'" data-k="visible" '+(a.visible?'checked':'')+' style="width:auto"> Dikhao</label>'+
 '<div class="row"><button class="btn btn2" onclick="moveApp('+i+',-1)">Upar</button>'+
 '<button class="btn btn2" onclick="moveApp('+i+',1)">Neeche</button>'+
 '<button class="btn btn2" onclick="delApp('+i+')">Delete</button></div></div>').join('');
 appList.querySelectorAll('input[data-k]').forEach(el=>el.onchange=()=>{const a=S.apps[+el.dataset.i];
   a[el.dataset.k]=el.type==='checkbox'?el.checked:el.value;});}
function addApp(){if(S.apps.length>=12){msg.textContent='Zyada se zyada 12 app tab';return;}
 S.apps.push({id:'app'+Date.now(),name:'SAHIL MODS',logo:S.logo,link:'',buttonText:'Download',visible:true});renderApps();}
function delApp(i){S.apps.splice(i,1);renderApps();}
function moveApp(i,d){const j=i+d;if(j<0||j>=S.apps.length)return;[S.apps[i],S.apps[j]]=[S.apps[j],S.apps[i]];renderApps();}
function downscale(file,cb){const img=new Image();img.onload=()=>{const sc=Math.min(1,512/Math.max(img.width,img.height));
 const cv=document.createElement('canvas');cv.width=Math.round(img.width*sc);cv.height=Math.round(img.height*sc);
 cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);cb(cv.toDataURL('image/jpeg',.86));};
 img.onerror=()=>msg.textContent='Photo sahi nahi hai';img.src=URL.createObjectURL(file);}
async function upload(dataUrl){const d=await api('/api/admin/upload',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({dataUrl})});return d.url;}
fLogoFile.onchange=()=>{const f=fLogoFile.files[0];if(!f)return;downscale(f,async u=>{try{S.logo=await upload(u);logoPrev.src=S.logo;corner.src=S.logo;msg.textContent='Logo lag gaya, ab Save dabao';}catch(e){msg.textContent=e.message;}});};
function appLogo(el,i){const f=el.files[0];if(!f)return;downscale(f,async u=>{try{S.apps[i].logo=await upload(u);renderApps();msg.textContent='App logo lag gaya, ab Save dabao';}catch(e){msg.textContent=e.message;}});}
async function saveAll(){Object.assign(S,{siteName:fName.value,officialLine:fOfficial.value,whatsappLink:fWa.value,
 instagramLink:fIg.value,floatingButtons:fFloat.checked,fish:fFish.checked,bubbles:fBubbles.checked,
 titleGlow:+fGlow.value,installText:fInstall.value,dhyanText:fDhyan.value,footerText:fFooter.value});
 try{S=await api('/api/admin/settings',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(S)});
 msg.textContent='Save ho gaya ✓ User Panel par turant lag gaya';fill();}catch(e){msg.textContent=e.message;}}
[fFish,fBubbles].forEach(el=>el.addEventListener('change',()=>bg({fish:fFish.checked,bubbles:fBubbles.checked})));
fGlow.addEventListener('input',()=>{adminTitle.style.textShadow='0 0 '+fGlow.value+'px rgba(186,230,253,.95),0 2px 0 rgba(255,255,255,.35),0 5px 18px rgba(2,60,110,.55)';});
api('/api/admin/me').then(d=>{if(d.admin)show();else{fetch('/api/settings').then(r=>r.json()).then(s=>{official.textContent=s.officialLine;corner.src=s.logo;bg(s);});}});
</script></body></html>`;

// ---------- server ----------
const MIME = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const p = url.pathname;
  try {
    if (p === '/' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(USER_HTML); }
    if (p === '/admin' && req.method === 'GET') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); return res.end(ADMIN_HTML); }
    if (p === '/logo.jpg') {
      res.writeHead(200, { 'Content-Type': 'image/jpeg' });
      return fs.createReadStream(path.join(ROOT, 'public', 'logo.jpg')).pipe(res);
    }
    if (p.startsWith('/uploads/')) {
      const name = path.basename(p);
      const file = path.join(UPLOADS, name);
      if (!fs.existsSync(file)) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(name).toLowerCase()] || 'application/octet-stream' });
      return fs.createReadStream(file).pipe(res);
    }
    if (p === '/api/settings' && req.method === 'GET') return json(res, 200, settings);
    if (p === '/api/events' && req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
      res.write('data: ' + JSON.stringify(settings) + '\n\n');
      clients.add(res);
      const ping = setInterval(() => { try { res.write(': ping\n\n'); } catch {} }, 25000);
      req.on('close', () => { clients.delete(res); clearInterval(ping); });
      return;
    }
    if (p === '/api/admin/me') return json(res, 200, { admin: isAdmin(req) });
    if (p === '/api/admin/login' && req.method === 'POST') {
      if (!process.env.ADMIN_PASSWORD) return json(res, 503, { error: 'Admin password set nahi hai. Hosting par ADMIN_PASSWORD set karo, phir restart karo.' });
      const body = JSON.parse(await readBody(req, 10000) || '{}');
      const ok = crypto.timingSafeEqual(
        crypto.createHash('sha256').update(String(body.password || '')).digest(),
        crypto.createHash('sha256').update(process.env.ADMIN_PASSWORD).digest());
      if (!ok) return json(res, 401, { error: 'Password galat hai' });
      const token = crypto.randomBytes(32).toString('hex');
      sessions.add(token);
      // Session cookie: no Max-Age/Expires => browser deletes it when window closes.
      return json(res, 200, { ok: true }, { 'Set-Cookie': 'sm_session=' + token + '; HttpOnly; Path=/; SameSite=Lax' });
    }
    if (p === '/api/admin/logout' && req.method === 'POST') {
      sessions.delete(parseCookies(req).sm_session);
      return json(res, 200, { ok: true }, { 'Set-Cookie': 'sm_session=; HttpOnly; Path=/; Max-Age=0' });
    }
    if (p === '/api/admin/settings' && req.method === 'PUT') {
      if (!isAdmin(req)) return json(res, 401, { error: 'Pehle login karo' });
      settings = sanitize(JSON.parse(await readBody(req) || '{}'));
      saveSettings(); broadcast();
      return json(res, 200, settings);
    }
    if (p === '/api/admin/upload' && req.method === 'POST') {
      if (!isAdmin(req)) return json(res, 401, { error: 'Pehle login karo' });
      const body = JSON.parse(await readBody(req, 4e6) || '{}');
      const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(body.dataUrl || '');
      if (!m) return json(res, 400, { error: 'Sirf JPG/PNG/WEBP photo chalegi' });
      const buf = Buffer.from(m[2], 'base64');
      if (buf.length > 2 * 1024 * 1024) return json(res, 400, { error: 'Photo bahut badi hai (max 2 MB)' });
      const ext = m[1] === 'jpeg' ? '.jpg' : '.' + m[1];
      const name = 'logo-' + Date.now() + ext;
      fs.writeFileSync(path.join(UPLOADS, name), buf);
      return json(res, 200, { url: '/uploads/' + name });
    }
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Page nahi mila');
  } catch (e) {
    json(res, 500, { error: 'Server error: ' + e.message });
  }
});
server.listen(PORT, () => console.log('SAHIL MODS server chal raha hai, port ' + PORT));
