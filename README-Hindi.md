# SAHIL MODS Website — Hosting Guide (Hindi)

Ye ek hi server hai:
- **User Panel:** `/` — ye link sabko bhejna hai
- **Admin Panel:** `/admin` — ye sirf tumhare liye hai, kisi ko mat bhejna

Admin Panel mein jo bhi badloge (logo, naam, app link, WhatsApp/Instagram link) wo
User Panel par **turant, bina refresh kiye**, sab visitors ko dikhega. Ye real-time
hai, kyunki dono panel ek hi server par hain.

## Hosting ke steps (free — GitHub + Render)

1. **GitHub account banao** (github.com) — free hai. Phir ek naya repository banao
   (jaise `sahil-mods`) aur is zip ki saari files wahan upload kar do.
   Dhyan rahe: `server.js`, `package.json`, `render.yaml`, `public/logo.jpg` sab jayein.
2. **Render account banao** (render.com) — GitHub se hi login kar lo, free hai.
3. Render mein **New + → Web Service** dabao, apna `sahil-mods` repository chuno.
   Render `render.yaml` khud padh lega (Build: `npm install`, Start: `npm start`).
4. **ADMIN_PASSWORD set karo** — Render jab environment variable mange to
   `ADMIN_PASSWORD` mein apna khud ka strong password dalo.
   Ye password code mein nahi hai aur kisi ko batana bhi nahi hai.
   Bina iske Admin login nahi khulega.
5. **Deploy** dabao. 2–5 minute mein tumhe ek link milega, jaise
   `https://sahil-mods.onrender.com` — yahi tumhari website hai.
6. Website kholo, phir usi link ke aage `/admin` lagakar Admin Panel kholo,
   apna password dalo, aur app tabs mein apne asli APK download links dal kar Save kar do.

## Theme fix ke baad dobara upload (re-upload)

Agar website pehle se GitHub/Render par live hai aur sirf naya theme wala code
lagana hai, to poora setup dobara mat karo. Bas ye karo:

1. Is nayi zip ko phone/computer par kholo (extract karo).
2. GitHub par apna `sahil-mods` repository kholo.
3. **Add file → Upload files** dabao aur zip ke andar wali saari files
   (khaas karke `server.js`) wahan dal do — GitHub purani files ko nayi
   files se replace kar dega. Zip file khud upload mat karna, andar ki
   files upload karni hain.
4. Neeche **Commit changes** dabao.
5. Render apne aap naya version deploy karega (2–5 minute). Kuch aur
   dabane ki zaroorat nahi hai.
6. Phir apna Render wala link kholo — naya sky-blue glass theme dikhega.
   Purana page dikhe to link ko naye tab mein kholo ya refresh karo.
7. `/admin` kholkar wahi purana password dalo jo Render mein
   `ADMIN_PASSWORD` mein set hai — password waisa hi rahega, badalna
   nahi padega.

Dhyan dein: free Render par redeploy ke baad settings (`data.json`) aur
upload kiye hue logo reset ho sakte hain. Aisa ho to `/admin` mein jaakar
logo aur app download links dobara dal kar Save kar do.

## Roz ka use

- Logo / naam / link badalna ho to `/admin` kholo, badlo, **Save** dabao.
  Khuli hui User Panel wali screen par badlav turant dikhega.
- Ek baar login karne ke baad refresh par password dobara nahi mangega.
  Window band karke khologe ya Logout dabao ge to mangega.
- App tab ka download link khali chhoda to button par Hindi message aayega
  ("Download link abhi set nahi hai") — galat/fake download nahi hoga.

## Zaroori baatein (sach-sach)

- **Free hosting par data reset ho sakta hai:** settings `data.json` mein aur
  upload ki hui logo photos `uploads/` mein save hoti hain. Free Render par
  redeploy/restart ke baad ye files mit sakti hain, phir settings default par
  wapas aa jayengi. Hamesha ke liye pakka rakhna ho to paid disk/database lagega.
- Free Render par website kuch der band rehne ke baad pehli baar khulne mein
  30–60 second lag sakte hain (server so jata hai). Ye normal hai.
- Admin link (`/admin`) kisi ko mat bhejna. Password sirf tumhe pata hona chahiye.
- Ye code phone/Render par test nahi kiya gaya hai — computer par poora test
  karke diya hai (login, logo change, real-time update, download buttons).
  Hosting ke baad apne phone par ek baar khud check kar lena.
