import build, re
def mk(n,bs):
    g=build.logo('Marhey_700Bold',n,bs)
    return g
open('sq.html','w').write('''<html><body style="margin:0"><svg id="s" xmlns="http://www.w3.org/2000/svg" width="512" height="512"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E1650"/><stop offset=".38" stop-color="#1B2BE0"/><stop offset="1" stop-color="#E3263C"/></linearGradient></defs><rect id="r" fill="url(#bg)"/>%s</svg>
<script>const s=document.getElementById('s'),b=s.querySelector('g.w').getBBox();const S=b.width/0.84;const x=b.x+b.width/2-S/2,y=b.y+b.height/2-S/2;s.setAttribute('viewBox',[x,y,S,S].join(' '));const r=document.getElementById('r');r.setAttribute('x',x);r.setAttribute('y',y);r.setAttribute('width',S);r.setAttribute('height',S);
window.SVG=s.outerHTML;</script></body></html>'''%mk(5,0.6))
open('wide.html','w').write('''<html><body style="margin:0"><svg id="s" xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0E1650"/><stop offset=".38" stop-color="#1B2BE0"/><stop offset="1" stop-color="#E3263C"/></linearGradient></defs><rect id="r" fill="url(#bg)"/>%s</svg>
<script>const s=document.getElementById('s'),b=s.querySelector('g.w').getBBox();const W=b.width/0.72,H=W*630/1200;const x=b.x+b.width/2-W/2,y=b.y+b.height/2-H/2;s.setAttribute('viewBox',[x,y,W,H].join(' '));const r=document.getElementById('r');r.setAttribute('x',x);r.setAttribute('y',y);r.setAttribute('width',W);r.setAttribute('height',H);
window.SVG=s.outerHTML;</script></body></html>'''%mk(9,0.56))
