import sys, glob, uharfbuzz as hb
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.boundsPen import BoundsPen
import os
FD=os.environ.get("LOGO_FONTS", os.path.expanduser("~/.cache/league-fonts"))
def fp(n): return glob.glob(FD+'/*/package/*/%s.ttf'%n)[0]
def shape(text, name):
    path=fp(name); blob=hb.Blob.from_file_path(path); face=hb.Face(blob); font=hb.Font(face)
    buf=hb.Buffer(); buf.add_str(text); buf.guess_segment_properties(); hb.shape(font,buf)
    tt=TTFont(path); gs=tt.getGlyphSet(); order=tt.getGlyphOrder()
    x=0; parts=[]; bp=BoundsPen(gs)
    # RTL: harfbuzz returns visual order left->right
    for info,pos in zip(buf.glyph_infos,buf.glyph_positions):
        g=order[info.codepoint]; pen=SVGPathPen(gs); gs[g].draw(pen)
        d=pen.getCommands()
        if d: parts.append((x+pos.x_offset,pos.y_offset,d,g))
        from fontTools.pens.transformPen import TransformPen
        gs[g].draw(TransformPen(bp,(1,0,0,1,x+pos.x_offset,pos.y_offset)))
        x+=pos.x_advance
    return parts, bp.bounds, tt['head'].unitsPerEm
def svg_group(text,name,fill):
    parts,b,upm=shape(text,name)
    g=''.join('<path transform="translate(%d %d)" d="%s"/>'%(px,py,d) for px,py,d,_ in parts)
    return '<g fill="%s">%s</g>'%(fill,g), b, upm, parts
if __name__=='__main__':
    out=[]; y=0
    tests=[(t,f) for f in ['ArefRuqaa_700Bold','Rakkas_400Regular','Marhey_700Bold','Kufam_900Black','Lalezar_400Regular'] for t in ['مســـروح']]
    rows=''
    for i,(t,f) in enumerate(tests):
        g,b,upm,parts=svg_group(t,f,'#fff')
        w=b[2]-b[0]; h=b[3]-b[1]
        rows+='<svg viewBox="%d %d %d %d" width="460" height="200" style="background:#0E1650;margin:8px"><g transform="scale(1 -1)">%s</g></svg><div style="color:#8a95ff">%s %s</div>'%(b[0]-50,-b[3]-50,w+100,h+100,g,f,[p[3] for p in parts])
    open('t.html','w').write('<html><body style="background:#070a1a;width:1000px;font:12px sans-serif">'+rows+'</body></html>')
