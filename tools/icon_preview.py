"""Preview sheet for icon sign-off: masks (circle, squircle, rounded square), tiny sizes, favicon on light/dark tabs. usage: python tools/icon_preview.py <out.png>"""
import sys,os
from PIL import Image,ImageDraw
I=os.path.join(os.path.dirname(__file__),'..','public','icons')
L=lambda n:Image.open(os.path.join(I,n)).convert('RGBA')
def mask(sz,kind):
    m=Image.new('L',(sz*4,sz*4),0);d=ImageDraw.Draw(m);w=sz*4
    if kind=='circle':d.ellipse((0,0,w-1,w-1),fill=255)
    elif kind=='round':d.rounded_rectangle((0,0,w-1,w-1),radius=int(w*.22),fill=255)
    else:d.rounded_rectangle((0,0,w-1,w-1),radius=int(w*.36),fill=255)
    return m.resize((sz,sz),Image.LANCZOS)
def masked(img,sz,kind,bg=(255,255,255,255)):
    i=img.resize((sz,sz),Image.LANCZOS);b=Image.new('RGBA',(sz,sz),bg);b.alpha_composite(i);o=Image.new('RGBA',(sz,sz),(0,0,0,0));o.paste(b,(0,0),mask(sz,kind));return o
W,H=1500,1010;sheet=Image.new('RGB',(W,H),(236,230,238));d=ImageDraw.Draw(sheet)
def put(img,x,y):sheet.paste(img,(x,y),img)
d.text((20,10),'Maskable 512 (white) under Android masks: circle / squircle / rounded square + the 40% safe circle',fill=(60,40,70))
mk=L('icon-maskable-512.png')
for i,k in enumerate(('circle','squircle','round')):put(masked(mk,300,k),20+i*320,40)
g=mk.resize((300,300));gd=ImageDraw.Draw(g);gd.ellipse((30,30,269,269),outline=(255,0,100,255),width=2);put(g,980,40)
d.text((980,345),'40% safe circle (red) - nothing outside',fill=(60,40,70))
d.text((20,380),'Any 512 (transparent) on light / dark home screens, masked as the OS would (no mask for "any" on most; shown also as rounded)',fill=(60,40,70))
a=L('icon-512.png')
for i,(bg,k) in enumerate([((255,255,255,255),'round'),((40,30,50,255),'round'),((250,200,225,255),'round'),((30,30,30,255),'circle')]):put(masked(a,200,k,bg),20+i*220,410)
t=L('apple-touch-icon.png');put(masked(t,200,'round'),920,410);d.text((920,615),'apple-touch-icon 180 (iOS rounds)',fill=(60,40,70))
d.text((20,640),'Small sizes (home screen / launcher): 96 64 48 32',fill=(60,40,70));x=20
for s in (96,64,48,32):put(masked(mk,s,'round'),x,665);x+=s+20
for s in (96,64,48,32):put(masked(a,s,'round',(250,200,225,255)),x,665);x+=s+20
d.text((20,790),'Favicon 16 / 32 / 48 (real size, then x4 zoom) on light and dark tab strips',fill=(60,40,70))
for j,(bg,fg) in enumerate([((255,255,255),(30,30,30)),((50,50,56),(235,235,235))]):
    y=815+j*95;d.rectangle((20,y,720,y+40),fill=bg)
    x=30
    for s in (16,32,48):
        f=L(f'favicon-{s}.png');put(f,x,y+20-s//2) if s<=32 else None;d.text((x+s+6,y+14),'back to 2000s',fill=fg);x+=s+130
    for k,s in enumerate((16,32,48)):
        f=L(f'favicon-{s}.png').resize((s*4,s*4),Image.NEAREST);b=Image.new('RGBA',f.size,bg+(255,));b.alpha_composite(f);sheet.paste(b.convert('RGB'),(760+k*210,815+j*0)) if j==0 else sheet.paste(b.convert('RGB'),(760+k*210,815+0)) if False else None
sheet.save(sys.argv[1])
