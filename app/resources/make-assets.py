"""Gera ícones e splash do Rabisco (mesma marca do index.html)."""
from PIL import Image, ImageDraw
import os

INK=(29,34,48,255); PAPER=(245,240,230,255); ACC=(228,87,46,255)

def bez(p0,p1,p2,p3,n=120):
    out=[]
    for i in range(n+1):
        t=i/n; u=1-t
        out.append((u**3*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t**3*p3[0],
                    u**3*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t**3*p3[1]))
    return out

# viewBox 32x32: "M8 21 c4-9 7 3 10-5 s4-3 6-6", ponto em (24,10) r2.4
path = bez((8,21),(12,12),(15,24),(18,16)) + bez((18,16),(21,8),(22,13),(24,10))

def draw_mark(size, bg=None, mark=0.52, radius=0.22, circle=False, dot=True, stroke_units=2.6):
    S=3
    W=size*S
    img=Image.new('RGBA',(W,W),(0,0,0,0))
    d=ImageDraw.Draw(img)
    if bg is not None:
        if circle: d.ellipse([0,0,W-1,W-1],fill=bg)
        elif radius: d.rounded_rectangle([0,0,W-1,W-1],radius=W*radius,fill=bg)
        else: d.rectangle([0,0,W-1,W-1],fill=bg)

    inset=stroke_units/2
    xs=[p[0] for p in path]; ys=[p[1] for p in path]
    x0,x1=min(xs)-inset,max(xs)+inset; y0,y1=min(ys)-inset,max(ys)+inset
    bw,bh=x1-x0,y1-y0
    k=(mark*W)/max(bw,bh)          # px por unidade
    ox=(W-bw*k)/2-x0*k; oy=(W-bh*k)/2-y0*k
    pts=[(ox+x*k,oy+y*k) for x,y in path]
    w=stroke_units*k
    col = INK if bg==PAPER else PAPER

    r=w/2
    step=max(1,r/2.2)
    # traço contínuo: círculos sobrepostos ao longo da curva
    dense=[]
    for a,b in zip(pts,pts[1:]):
        dist=((b[0]-a[0])**2+(b[1]-a[1])**2)**.5
        n=max(1,int(dist/step))
        for i in range(n):
            t=i/n; dense.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
    dense.append(pts[-1])
    for x,y in dense:
        d.ellipse([x-r,y-r,x+r,y+r],fill=col)
    if dot:
        cx,cy=pts[-1]; dr=2.4*k
        d.ellipse([cx-dr,cy-dr,cx+dr,cy+dr],fill=ACC)
    return img.resize((size,size),Image.LANCZOS)

ROOT=os.path.dirname(os.path.abspath(__file__))
os.makedirs(ROOT+'/icon',exist_ok=True)
draw_mark(1024,bg=INK,mark=0.56).save(ROOT+'/icon/icon-1024.png')
draw_mark(1024,bg=PAPER,mark=0.56).save(ROOT+'/icon/icon-1024-paper.png')

AND=os.path.join(ROOT,'..','android','app','src','main','res')
for dens,s in {'mdpi':1,'hdpi':1.5,'xhdpi':2,'xxhdpi':3,'xxxhdpi':4}.items():
    p=f'{AND}/mipmap-{dens}'; os.makedirs(p,exist_ok=True)
    draw_mark(int(48*s),bg=INK,mark=0.62,radius=0.2).save(f'{p}/ic_launcher.png')
    draw_mark(int(48*s),bg=INK,mark=0.62,circle=True).save(f'{p}/ic_launcher_round.png')
    draw_mark(int(108*s),bg=None,mark=0.42).save(f'{p}/ic_launcher_foreground.png')

os.makedirs(f'{AND}/values',exist_ok=True)
open(f'{AND}/values/ic_launcher_background.xml','w').write(
 '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#1D2230</color>\n</resources>\n')

m=draw_mark(420,bg=None,mark=0.42)
sp=Image.new('RGBA',(1440,1440),PAPER)
sp.alpha_composite(m,((1440-m.width)//2,(1440-m.height)//2))
sp.convert('RGB').save(ROOT+'/icon/splash-1440.png')
print('ok')
