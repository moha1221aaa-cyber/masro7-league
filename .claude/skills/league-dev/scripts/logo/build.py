from shape import shape, fp
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
G='#FFC531'
def grp(t,f,fill,tx=0,ty=0,s=1):
    parts,b,upm=shape(t,f)
    inner=''.join('<path transform="translate(%d %d)" d="%s"/>'%(px,py,d) for px,py,d,_ in parts)
    return '<g fill="%s" transform="translate(%g %g) scale(%g)">%s</g>'%(fill,tx,ty,s,inner),parts,b
def kash(parts):
    xs=[(px,g) for px,py,d,g in parts]
    return None
def logo(f, ntat=5, bs=0.62, sw=True, by=None):
    word='مس'+'ـ'*ntat+'روح'
    gw,parts,b=grp(word,f,'#fff')
    tt=TTFont(fp(f)); gs=tt.getGlyphSet()
    kx=[]
    for px,py,d,g in parts:
        bp=BoundsPen(gs); gs[g].draw(TransformPen(bp,(1,0,0,1,px,py)))
        if g in('uni0640','kashida','tatweel') or 'uni0640' in g: kx+= [bp.bounds[0],bp.bounds[2]]; ktop=bp.bounds[3]
    _,pb,bb=grp('بنو',f,G)
    bw=(bb[2]-bb[0])*bs; cx=(min(kx)+max(kx))/2
    base= by if by else ktop+150 - bb[1]*bs
    gb,_,_=grp('بنو',f,G,cx-bw/2-bb[0]*bs,base,bs)
    top=max(b[3], base+bb[3]*bs); bot=b[1]
    x0,x1=b[0],b[2]
    swp=''
    if sw:
        y=bot-90
        swp='<path fill="%s" d="M%g %g C %g %g %g %g %g %g C %g %g %g %g %g %g Z"/>'%(G, x0-60,y+140, x0+500,y-150, x1-700,y-170, x1+60,y+200, x1-700,y-60, x0+500,y-40, x0-60,y+140)
        bot=y-140
    pad=260
    W=x1-x0+2*pad; H=top-bot+2*pad; S=max(W,H)
    cxw=(x0+x1)/2; cyw=(top+bot)/2
    vb='%g %g %g %g'%(cxw-S/2,-(cyw+S/2),S,S)
    return '<g class="w"><g transform="scale(1 -1)">%s%s%s</g></g>'%(gw,gb,swp)

cfg=[('Lalezar_400Regular',9,0.58),('Marhey_700Bold',9,0.56),('Kufam_900Black',9,0.56)]
names=['أ) خط لالةزار','ب) خط مرحي','ج) كوفي']
cells=''.join('<div style="color:#8a95ff;font:600 20px sans-serif;direction:rtl">%s</div><svg'%names[i]+' class="L" xmlns="http://www.w3.org/2000/svg">%s</svg>'%logo(f,n,s_) for i,(f,n,s_) in enumerate(cfg))
open('L.html','w').write('<html><body style="margin:0;background:#070a1a;width:1000px;display:grid;grid-template-columns:1fr;gap:20px;padding:20px;box-sizing:border-box">'+cells+"""<script>
for(const s of document.querySelectorAll('svg.L')){s.setAttribute('width',960);s.setAttribute('height',400);s.style.borderRadius='30px';s.style.background='#0E1650';
const b=s.querySelector('g.w').getBBox();const W=b.width*1.25,H=W*400/960;s.setAttribute('viewBox',[b.x+b.width/2-W/2,b.y+b.height/2-H/2,W,H].join(' '));}
</script></body></html>""")
