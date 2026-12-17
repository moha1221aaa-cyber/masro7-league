const { chromium } = require('playwright');
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1000,height:800}});
const [i,o]=process.argv.slice(2);await p.goto('file://'+process.cwd()+'/'+i);await p.waitForTimeout(300);await p.screenshot({path:o,fullPage:true});await b.close();})();
