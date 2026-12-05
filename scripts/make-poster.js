// Renders web/og.png — the preview card shown when the link is shared.
const path = require('path'), M = require('../web/js/mascot.js');
(async () => {
  const { chromium } = require('playwright');
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1200, height: 630 } });
  await p.goto('file://' + path.join(__dirname, '..', 'web', 'index.html'));
  await p.waitForTimeout(300);
  const sky = await p.evaluate(() => document.getElementById('skyline').innerHTML);
  await p.setContent(`<html><head><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bangers&family=Inter:wght@500;800&display=swap"></head>
  <body style="margin:0;width:1200px;height:630px;overflow:hidden;position:relative;font-family:Inter,system-ui,sans-serif;color:#eef2ff;
   background:radial-gradient(700px 400px at 80% -10%,rgba(47,107,255,.45),transparent 70%),radial-gradient(700px 400px at 0% 110%,rgba(230,43,60,.35),transparent 70%),#03050b">
   <div style="position:absolute;left:0;right:0;bottom:0;height:300px;opacity:.9">${sky}</div>
   <div style="position:absolute;left:0;right:0;top:0;height:38px;background:#000"></div><div style="position:absolute;left:0;right:0;bottom:0;height:38px;background:#000"></div>
   <div style="position:absolute;left:820px;top:0;width:2px;height:150px;background:linear-gradient(transparent,#e8f1ff 30%)"></div>
   <img src="${M.url('vantage')}" style="position:absolute;left:735px;top:140px;height:430px;filter:drop-shadow(0 20px 30px rgba(0,0,0,.6))">
   <div style="position:absolute;left:80px;top:150px;width:620px">
     <div style="font-family:Bangers,Impact,sans-serif;font-size:128px;letter-spacing:.05em;line-height:1"><span style="color:#e62b3c;text-shadow:0 0 40px rgba(230,43,60,.5)">WEB</span><span style="color:#5aa9ff;text-shadow:0 0 40px rgba(47,107,255,.6)">DROP</span></div>
     <div style="font-size:34px;font-weight:800;margin-top:14px">Reminders that hang around.</div>
     <div style="font-size:22px;color:#93a0bd;margin-top:12px">Free · Works offline · Phone & desktop</div>
   </div></body></html>`);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(__dirname, '..', 'web', 'og.png') });
  await b.close(); console.log('web/og.png written');
})();
