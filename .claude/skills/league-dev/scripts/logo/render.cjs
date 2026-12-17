const { chromium } = require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch();
for(const [f,w,h,out] of [['sq.html',512,512,'logo'],['wide.html',1200,630,'wide']]){const p=await b.newPage({viewport:{width:w,height:h}});await p.goto('file://'+process.cwd()+'/'+f);await p.waitForTimeout(300);await p.screenshot({path:out+'.png'});fs.writeFileSync(out+'.svg',await p.evaluate(()=>window.SVG));
if(out==='logo'){const q=await b.newPage({viewport:{width:192,height:192}});await q.setContent('<body style="margin:0"><img src="file://'+process.cwd()+'/logo.png" width=192 height=192></body>');await q.waitForTimeout(200);await q.screenshot({path:'icon-192.png'});}}
await b.close();})();
