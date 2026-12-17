import sys
from shape import shape, fp
from fontTools.ttLib import TTFont
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
F=sys.argv[1]; T=sys.argv[2]
parts,b,upm=shape(T,F)
tt=TTFont(fp(F)); gs=tt.getGlyphSet()
for px,py,d,g in parts:
    bp=BoundsPen(gs); gs[g].draw(TransformPen(bp,(1,0,0,1,px,py))); print(g, [round(v) for v in bp.bounds])
print('total',[round(v) for v in b],upm)
