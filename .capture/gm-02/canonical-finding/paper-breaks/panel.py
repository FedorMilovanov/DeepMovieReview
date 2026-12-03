"""РЕД.103 — the sheet boundary, before and after, side by side.

For each defect the panel shows the foot of the offending sheet and the head of
the sheet that follows it, with the boundary drawn as a dashed line. The AFTER
column is located by the heading's own display size, not by any occurrence of
its words: the plan list at the top of a route repeats every title as a link.
"""
import pymupdf, re, os, json
from PIL import Image, ImageDraw, ImageFont

DPI=90; Z=DPI/72
FONT="/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FB="/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
f14=ImageFont.truetype(FONT,14); f16=ImageFont.truetype(FB,16); f12=ImageFont.truetype(FONT,12)
MARGIN=14*72/25.4

def norm(t): return re.sub(r"[^0-9A-ZА-ЯЁ]","",t.upper())

def lines(page):
    out=[]
    for b in page.get_text("dict")["blocks"]:
        if b["type"]!=0: continue
        for l in b["lines"]:
            t="".join(s["text"] for s in l["spans"])
            out.append((norm(t),max(s["size"] for s in l["spans"]),l["bbox"][1]))
    return out

def locate(doc,needle,kind):
    """(foot sheet, head sheet, top of the matched line) in the AFTER document."""
    n=norm(needle)
    for i,p in enumerate(doc):
        hits=[(sz,y) for t,sz,y in lines(p) if n in t and (sz>=13 if kind=="heading" else sz<=10.5)]
        if not hits: continue
        y=min(y for _,y in hits)
        if y < MARGIN+210 or i==len(doc)-1: return (max(i-1,0),i,y,"boundary")
        return (i,i,y,"whole")
    return (0,1,MARGIN,"boundary")

def strip(doc,pno,kind,pt):
    p=doc[pno]; W=p.rect.width; H=p.rect.height
    if kind=="foot": clip=pymupdf.Rect(28,max(MARGIN,H-MARGIN-pt),W-28,H-MARGIN+6)
    else: clip=pymupdf.Rect(28,MARGIN-6,W-28,min(H-MARGIN,MARGIN+pt))
    pm=p.get_pixmap(dpi=DPI,clip=clip)
    return Image.frombytes("RGB",(pm.width,pm.height),pm.samples)

CASES=[
 ("headings","methodology",1,"Не сводить разные вопросы","heading","Заголовок разорван посреди фразы"),
 ("headings","pilot",10,"FILMS TEACH THROUGH","heading","Заголовок разорван посреди фразы"),
 ("headings","fast",14,"КТО ЕСТЬ КТО","heading","Заголовок один в конце листа"),
 ("headings","making",1,"01 / ЗАМЫСЕЛ","label","Номер раздела один в конце листа"),
 ("labels","fast",8,"КОНТРОПОР · 1 ЗАПИСЕЙ","label","Счётчик записей оторван от карточек"),
 ("labels","home",1,"ВЫБОР ФИЛЬМА","label","Надзаголовок один в конце листа"),
 ("labels","observatory",2,"PASS","label","Надзаголовок правил один в конце листа"),
]

def before_foot(route,pno):
    j=json.load(open(f"/tmp/w31/pag2-{route}-before.json"))
    hit=[s for s in j["stranded"] if s["page"]==pno]
    if not hit: return 170
    return min(340,max(120,842-MARGIN-hit[0]["y0"]+30))

def build(group,out):
    cases=[c for c in CASES if c[0]==group]
    HEAD=150
    colw=int((595-56)*Z); pad=16; gap=24
    W=pad*2+colw*2+gap
    rows=[]
    for c in cases: rows.append(int((before_foot(c[1],c[2])+HEAD)*Z)+92)
    H=pad+50+sum(rows)+pad
    canvas=Image.new("RGB",(W,H),"#f4f1ea"); d=ImageDraw.Draw(canvas)
    title={"headings":"РЕД.103 · Целостность заголовков на бумаге","labels":"РЕД.103 · Надзаголовки и счётчики на бумаге"}[group]
    d.text((pad,pad),title,font=f16,fill="#1b1b1b")
    d.text((pad,pad+22),"A4, printBackground:false · слева ДО, справа ПОСЛЕ · пунктир — граница листов",font=f12,fill="#5c5c5c")
    y=pad+50
    for (rowh,(_,route,before_pno,needle,kind,desc)) in zip(rows,cases):
        db=pymupdf.open(f"/tmp/w31/pdf/before-{route}.pdf")
        da=pymupdf.open(f"/tmp/w31/pdf/ship-{route}.pdf")
        af,ah,ay,mode=locate(da,needle,kind)
        foot=before_foot(route,before_pno)
        d.text((pad,y+4),f"{route} — {desc}",font=f16,fill="#1b1b1b")
        for k,(doc,pno,hno,label) in enumerate([(db,before_pno-1,before_pno,"ДО"),(da,af,ah,"ПОСЛЕ")]):
            x=pad+k*(colw+gap)
            cap=f"{label} · лист {pno+1} → {hno+1}" if not (k==1 and mode=="whole") else f"{label} · лист {hno+1}"
            d.text((x,y+26),cap,font=f14,fill="#7a4a12" if k==0 else "#1f5c34")
            fy=y+46
            if k==1 and mode=="whole":
                p=da[ah]; pm=p.get_pixmap(dpi=DPI,clip=pymupdf.Rect(28,max(MARGIN,ay-40),p.rect.width-28,min(p.rect.height-MARGIN,ay+230)))
                im=Image.frombytes("RGB",(pm.width,pm.height),pm.samples)
                canvas.paste(im,(x,fy))
                d.rectangle([x-1,fy-1,x+colw,fy+im.height],outline="#c9c2b4")
                d.text((x+6,fy+im.height+6),"разрыва нет: заголовок целиком внутри листа",font=f12,fill="#1f5c34")
                continue
            fp=strip(doc,pno,"foot",foot); hp=strip(doc,hno,"head",HEAD)
            canvas.paste(fp,(x,fy)); canvas.paste(hp,(x,fy+fp.height+8))
            d.rectangle([x-1,fy-1,x+colw,fy+fp.height+hp.height+8],outline="#c9c2b4")
            by=fy+fp.height+4
            for xx in range(x,x+colw,10): d.line([xx,by,xx+5,by],fill="#b03a2e",width=2)
        y+=rowh
    canvas.save(out)
    print(out,canvas.size)

os.makedirs("/tmp/w31/panel",exist_ok=True)
build("headings","/tmp/w31/panel/headings-before-after.png")
build("labels","/tmp/w31/panel/labels-before-after.png")
