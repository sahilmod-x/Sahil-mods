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
*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;color:#fff;min-height:100vh;overflow-x:hidden;
background:linear-gradient(180deg,#38bdf8 0%,#0284c7 45%,#075985 100%)}
.wrap{max-width:820px;margin:auto;padding:14px 16px 90px;position:relative;z-index:2}
.official{text-align:center;font-size:12px;color:#e0f2fe;text-shadow:0 1px 6px rgba(0,60,110,.6);margin:4px 40px 10px}
.corner{position:fixed;top:10px;left:10px;width:46px;height:46px;border-radius:50%;object-fit:cover;z-index:5;border:2px solid rgba(255,255,255,.8);box-shadow:0 0 16px rgba(125,211,252,.9)}
.hero{text-align:center;padding:8px 0 4px}.heroLogo{width:128px;height:128px;border-radius:50%;object-fit:cover;border:3px solid rgba(255,255,255,.85);box-shadow:0 0 34px rgba(186,230,253,.95)}
h1{font-size:44px;margin:12px 0 6px;letter-spacing:1px;font-weight:900}
h1 .w{color:#fff}h1 .b{color:#7dd3fc}
.glassText{text-shadow:0 2px 0 rgba(255,255,255,.25)}
.apps{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:18px;margin:22px 0}
.app{text-align:center;padding:10px 6px}.app img{width:86px;height:86px;border-radius:22px;object-fit:cover;box-shadow:0 8px 24px rgba(2,60,110,.45)}
.app h3{margin:10px 0}.dl{display:inline-block;text-decoration:none;color:#fff;font-weight:bold;padding:11px 26px;border-radius:999px;
background:linear-gradient(180deg,rgba(186,230,253,.85),rgba(2,132,199,.9));border:1px solid rgba(255,255,255,.8);
box-shadow:0 0 18px rgba(125,211,252,.9),inset 0 1px 0 rgba(255,255,255,.9)}
.boxes{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:10px}
@media(max-width:560px){.boxes{grid-template-columns:1fr}h1{font-size:36px}}
.box{background:rgba(224,242,254,.16);border:1px solid rgba(255,255,255,.35);border-radius:16px;padding:12px 14px;backdrop-filter:blur(6px);font-size:14px;white-space:pre-line}
.box h3{margin:0 0 6px;font-size:16px}.foot{text-align:center;color:#e0f2fe;font-size:13px;margin-top:26px}
.floatBtn{position:fixed;bottom:18px;width:58px;height:58px;border-radius:50%;display:grid;place-items:center;z-index:6;text-decoration:none}
.floatBtn svg{width:30px;height:30px;fill:#fff;filter:drop-shadow(0 1px 2px rgba(0,0,0,.35))}
.wa{left:16px;background:radial-gradient(circle at 32% 28%,#bbf7d0,#25d366 55%,#128c4a);box-shadow:0 0 24px rgba(37,211,102,.95),inset 0 2px 6px rgba(255,255,255,.8)}
.ig{right:16px;background:radial-gradient(circle at 30% 110%,#feda75,#fa7e1e 30%,#d62976 55%,#962fbf 80%,#4f5bd5);box-shadow:0 0 24px rgba(214,41,118,.95),inset 0 2px 6px rgba(255,255,255,.7)}
.bubble{position:fixed;bottom:-60px;border-radius:50%;z-index:1;pointer-events:none;
background:radial-gradient(circle at 32% 30%,rgba(255,255,255,.95),rgba(186,230,253,.25) 55%,rgba(125,211,252,.05));
box-shadow:0 0 18px rgba(186,230,253,.9),inset 0 0 12px rgba(255,255,255,.7);animation:rise linear infinite}
@keyframes rise{to{transform:translateY(-115vh)}}
.fish{position:fixed;z-index:1;pointer-events:none;animation:swim linear infinite;filter:drop-shadow(0 4px 8px rgba(2,60,110,.5))}
@keyframes swim{from{transform:translateX(-16vw)}to{transform:translateX(116vw)}}
@keyframes swimR{from{transform:translateX(116vw) scaleX(-1)}to{transform:translateX(-16vw) scaleX(-1)}}
input,textarea{width:100%;padding:12px;margin:6px 0 12px;border-radius:11px;border:1px solid rgba(255,255,255,.6);background:rgba(8,47,86,.55);color:#fff;font-size:16px}
label{font-weight:bold;color:#e0f2fe}.btn{display:block;width:100%;padding:14px;border:0;border-radius:13px;margin:10px 0;font-size:17px;font-weight:bold;color:#fff;cursor:pointer;
background:linear-gradient(180deg,rgba(186,230,253,.9),rgba(2,132,199,.95));box-shadow:0 0 18px rgba(125,211,252,.9)}
.btn2{background:rgba(255,255,255,.16);border:1px solid rgba(255,255,255,.6);box-shadow:none}
.panel{background:rgba(224,242,254,.16);border:1px solid rgba(255,255,255,.4);border-radius:18px;padding:16px;margin:14px auto;max-width:620px;backdrop-filter:blur(7px)}
.msg{text-align:center;color:#fef9c3;min-height:22px}.row{display:flex;gap:8px}.row>*{flex:1}
.small{font-size:13px;color:#e0f2fe}.hidden{display:none!important}
`;

const WA_SVG = '<svg viewBox="0 0 32 32"><path d="M16 3C9.4 3 4 8.3 4 14.9c0 2.6.8 5 2.3 7L4.6 28l6.3-1.6a12 12 0 0 0 5.1 1.2c6.6 0 12-5.3 12-11.9S22.6 3 16 3zm5.9 16.6c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.2z"/></svg>';
const IG_SVG = '<svg viewBox="0 0 32 32"><path d="M16 4c3.9 0 4.4 0 5.9.1 4 .2 5.8 2 6 6 .1 1.5.1 2 .1 5.9s0 4.4-.1 5.9c-.2 4-2 5.8-6 6-1.5.1-2 .1-5.9.1s-4.4 0-5.9-.1c-4-.2-5.8-2-6-6C4 20.4 4 19.9 4 16s0-4.4.1-5.9c.2-4 2-5.8 6-6C11.6 4 12.1 4 16 4zm0 3.2a8.8 8.8 0 1 0 0 17.6 8.8 8.8 0 0 0 0-17.6zm0 14.5a5.7 5.7 0 1 1 0-11.4 5.7 5.7 0 0 1 0 11.4zm9.1-14.9a2 2 0 1 0 0 4.1 2 2 0 0 0 0-4.1z"/></svg>';

function fishSVG(c1, c2) {
  return `<svg width="86" height="46" viewBox="0 0 100 54"><defs><linearGradient id="g${c1.slice(1)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c2}"/><stop offset="1" stop-color="${c1}"/></linearGradient></defs>
  <path d="M8 27 Q38 2 72 14 L92 4 Q86 27 92 50 L72 40 Q38 52 8 27Z" fill="url(#g${c1.slice(1)})"/>
  <path d="M38 12 Q48 27 38 42 M52 11 Q62 27 52 43" stroke="rgba(255,255,255,.55)" fill="none" stroke-width="3"/>
  <circle cx="24" cy="22" r="4" fill="#082f49"/><circle cx="25.5" cy="20.5" r="1.4" fill="#fff"/></svg>`;
}
const BACKGROUND_JS = `
function bg(s){
  document.querySelectorAll('.bubble,.fish').forEach(e=>e.remove());
  if(s.bubbles){for(let i=0;i<16;i++){const b=document.createElement('div');b.className='bubble';
    const sz=10+Math.random()*42;b.style.width=b.style.height=sz+'px';b.style.left=Math.random()*96+'vw';
    b.style.animationDuration=(9+Math.random()*12)+'s';b.style.animationDelay=(-Math.random()*14)+'s';document.body.appendChild(b);}}
  if(s.fish){const cols=[['#f97316','#fdba74'],['#2563eb','#facc15'],['#eab308','#fef08a'],['#ec4899','#fbcfe8'],['#22c55e','#bbf7d0'],['#ef4444','#fecaca']];
    const svgs=${JSON.stringify([['#f97316', '#fdba74'], ['#2563eb', '#facc15'], ['#eab308', '#fef08a'], ['#ec4899', '#fbcfe8'], ['#22c55e', '#bbf7d0'], ['#ef4444', '#fecaca']].map(c => fishSVG(c[0], c[1])))};
    svgs.forEach((svg,i)=>{const f=document.createElement('div');f.className='fish';f.innerHTML=svg;
      f.style.top=(8+i*15)+'vh';f.style.animationDuration=(20+i*4)+'s';f.style.animationDelay=(-i*5)+'s';
      if(i%2)f.style.animationName='swimR';document.body.appendChild(f);});}
}
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
`;

const USER_HTML = `<!DOCTYPE html><html lang="hi"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>SAHIL MODS</title><style>${CSS}</style></head><body>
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
<title>SAHIL MODS Admin Panel</title><style>${CSS}</style></head><body>
<img class="corner" id="corner" alt="logo">
<div class="wrap"><p class="official" id="official"></p>
<div class="hero"><h1 class="glassText"><span class="w">SAHIL</span> <span class="b">MODS</span></h1><p>Admin Panel</p></div>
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
 fGlow.value=S.titleGlow;fInstall.value=S.installText;fDhyan.value=S.dhyanText;fFooter.value=S.footerText;logoPrev.src=S.logo;renderApps();bg(S);}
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
