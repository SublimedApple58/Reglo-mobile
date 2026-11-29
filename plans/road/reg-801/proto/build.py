# REG-801 — anteprime Road di gruppo (app istruttore). Genera index.html.
# Misure, testi e ombre presi da reglo-mobile (src/theme/clay.ts, SheetScaffold, app/road/*).
import os, html
M = "/Users/tizianodifelice/Developer/reglo/reglo-mobile-worktrees/reg-801"
A = "file://" + M + "/assets"
FONT = "file:///Users/tizianodifelice/Developer/reglo/reglo-mobile/node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/Fonts/Ionicons.ttf"
ICON_DIR = "/tmp/hiro-anteprime/reg-801/icone"
G = {'close':0xf24a,'chevron-forward':0xf23b,'chevron-down':0xf232,'chevron-back':0xf229,'add':0xf103,'star':0xf595,
     'star-outline':0xf599,'contrast-outline':0xf28d,'checkmark':0xf21d,'thumbs-up':0xf5d4,'thumbs-down':0xf5d1,
     'volume-high':0xf613,'create-outline':0xf293,'ellipsis-horizontal':0xf2ce,'locate':0xf3c1}
def ic(name, size=20, color="#111", extra=""):
    return f'<i class="ion" style="font-size:{size}px;color:{color};{extra}">&#x{G[name]:x};</i>'

PEOPLE = {
 'luca':  ('Luca Bianchi',  '#DCFCE7', '#15803D'),
 'marta': ('Marta Rossi',   '#FFEDD5', '#C2410C'),
 'giulia':('Giulia Ferri',  '#F1F1F1', '#6D28D9'),
 'elena': ('Elena Rosa',    '#FEE2E2', '#B91C1C'),
 'gino':  ('Gino Neri',     '#CCFBF1', '#0F766E'),
 'dario': ('Dario Costa',   '#EBEBEB', '#111111'),
}
def initials(n): return ''.join(p[0] for p in n.split()[:2]).upper()
def avatar(k, size=42, selected=False, dim=False):
    n,bg,fg = PEOPLE[k]
    inner = size-8 if selected else size
    ring = f'<span class="av-ring" style="width:{size}px;height:{size}px"></span>' if selected else ''
    return (f'<span class="av-wrap" style="width:{size}px;height:{size}px;{"opacity:.45;" if dim else ""}">{ring}'
            f'<span class="av" style="width:{inner}px;height:{inner}px;background:{bg};color:{fg};font-size:{round(inner*0.3)}px">{initials(n)}'
            f'<img class="gloss" src="{A}/clay/avatar-gloss-64@3x.png"></span></span>')
def name(k): return PEOPLE[k][0]
def first(k): return PEOPLE[k][0].split()[0]

def road(k): return f'{A}/road/{k}@3x.png'
def yard(k):
    p = f'{ICON_DIR}/yard-{k}@3x.png'
    return ('file://'+p) if os.path.exists(p) else None

def cta(title, kind="primary", extra="", leading=""):
    return f'<div class="cta {kind}" style="{extra}">{leading}<span>{title}</span></div>'
def xbtn(): return f'<div class="iconbtn">{ic("close",20)}</div>'

STATUS = '''<div class="status"><span class="time">9:41</span><span class="sicons">
<svg width="18" height="12" viewBox="0 0 18 12"><rect x="0" y="8" width="3" height="4" rx="1"/><rect x="5" y="5.5" width="3" height="6.5" rx="1"/><rect x="10" y="3" width="3" height="9" rx="1"/><rect x="15" y="0" width="3" height="12" rx="1"/></svg>
<svg width="16" height="12" viewBox="0 0 16 12"><path d="M8 2.2c2.3 0 4.4.9 6 2.4l1-1.1A10 10 0 0 0 8 .6 10 10 0 0 0 1 3.5l1 1.1a8.6 8.6 0 0 1 6-2.4Zm0 3.5c1.4 0 2.6.5 3.6 1.4l1-1.1A6.8 6.8 0 0 0 8 4.1c-1.8 0-3.4.7-4.6 1.9l1 1.1c1-.9 2.2-1.4 3.6-1.4Zm0 3.4c.7 0 1.3.3 1.8.7L8 11.9 6.2 9.8c.5-.4 1.1-.7 1.8-.7Z"/></svg>
<svg width="27" height="13" viewBox="0 0 27 13"><rect x=".5" y=".5" width="23" height="12" rx="3.8" fill="none" stroke="#111" opacity=".4"/><rect x="2" y="2" width="20" height="9" rx="2.5"/><path d="M25 4.5v4c.8-.3 1.5-1.1 1.5-2s-.7-1.7-1.5-2Z" opacity=".45"/></svg>
</span></div>'''
HOME = '<div class="homebar"></div>'

# ── mappa stilizzata (stile Apple Mappe chiara, senza POI, senza blu) ──
def mapsvg(track=None, pins=None, car=None, ghost=None, segs=None, w=390, h=844, dark=False):
    import math
    out=[f'<svg class="map" viewBox="0 0 {w} {h}" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">']
    out.append(f'<rect width="{w}" height="{h}" fill="#F3EFE7"/>')
    out.append('<g transform="rotate(-14 195 422)">')
    # isolati
    import random; rnd=random.Random(7)
    xs=[-140,-60,30,118,200,292,380,470]; ys=[-120,-30,64,150,246,338,430,520,612,700,790,880,970]
    for i in range(len(xs)-1):
        for j in range(len(ys)-1):
            x0,x1,y0,y1=xs[i]+9,xs[i+1]-9,ys[j]+9,ys[j+1]-9
            r=rnd.random()
            if (i,j) in ((2,3),(4,7),(1,8)): out.append(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="10" fill="#D9EBCB"/>')
            else:
                out.append(f'<rect x="{x0}" y="{y0}" width="{x1-x0}" height="{y1-y0}" rx="8" fill="#EDE8DE"/>')
                if r>.35: out.append(f'<rect x="{x0+8}" y="{y0+8}" width="{(x1-x0)*.42:.0f}" height="{(y1-y0)*.38:.0f}" rx="4" fill="#E4DED2"/>')
                if r>.6: out.append(f'<rect x="{x0+(x1-x0)*.55:.0f}" y="{y0+(y1-y0)*.5:.0f}" width="{(x1-x0)*.34:.0f}" height="{(y1-y0)*.36:.0f}" rx="4" fill="#E4DED2"/>')
    for x in xs: out.append(f'<rect x="{x-9}" y="-200" width="18" height="1300" fill="#FFFFFF"/>')
    for y in ys: out.append(f'<rect x="-200" y="{y-9}" width="800" height="18" fill="#FFFFFF"/>')
    out.append('<rect x="187" y="-200" width="26" height="1300" fill="#FFFFFF"/><rect x="-200" y="325" width="800" height="26" fill="#FFFFFF"/>')
    out.append('<rect x="198.5" y="-200" width="3" height="1300" fill="#F5E6B3"/><rect x="-200" y="336.5" width="800" height="3" fill="#F5E6B3"/>')
    def line(pts, col, wd, op=1, dash=''):
        d='M'+' L'.join(f'{x},{y}' for x,y in pts)
        return f'<path d="{d}" fill="none" stroke="{col}" stroke-width="{wd}" stroke-linecap="round" stroke-linejoin="round" opacity="{op}" {dash}/>'
    if ghost:
        out.append(line(ghost,'#FFFFFF',9)); out.append(line(ghost,'#111111',5,.22))
    if track:
        out.append(line(track,'#FFFFFF',10)); out.append(line(track,'#111111',5.5))
    for sg in (segs or []):
        out.append(line(sg,'#FFFFFF',10)); out.append(line(sg,'#111111',5.5))
    out.append('</g>')
    out.append('</svg>')
    return '\n'.join(out)

def rot(p, a=-14, cx=195, cy=422):
    import math
    r=math.radians(a); x,y=p[0]-cx,p[1]-cy
    return (cx+x*math.cos(r)-y*math.sin(r), cy+x*math.sin(r)+y*math.cos(r))

def pin(p, kind, sg=None, big=False, label=None, size=40):
    x,y=rot(p)
    badge=''
    if sg: badge=f'<span class="sg {sg}" style="width:18px;height:18px">{ic("thumbs-up" if sg=="good" else "thumbs-down",9,"#fff")}</span>'
    return f'<div class="pin" style="left:{x-size/2:.0f}px;top:{y-size/2:.0f}px;width:{size}px;height:{size}px"><img src="{road(kind)}" style="width:{size*0.7:.0f}px;height:{size*0.7:.0f}px">{badge}</div>'

def phone(id_, body, cls=""):
    return f'<section class="phone {cls}" id="{id_}">{body}</section>'

def sheet(title, sub, body, foot="", under="", dim=True, scrolled=False):
    return (f'{under}<div class="dim"></div><div class="sheet{" scrolled" if scrolled else ""}"><div class="shead"><div class="titles"><div class="stitle">{title}</div>'
            f'{f"<div class=ssub>{sub}</div>" if sub else ""}</div>{xbtn()}</div><div class="sbody">{body}</div>'
            f'{f"<div class=sfoot>{foot}</div>" if foot else "<div style=height:34px></div>"}{HOME}</div>')

def row(lead, title, sub=None, trail="", cls="", first_=False):
    s = f'<div class="sub">{sub}</div>' if sub else ''
    return f'<div class="lrow {cls}">{"" if first_ else "<span class=div></span>"}{lead}<div class="main"><div class="t">{title}</div>{s}</div>{trail}</div>'

CHECK_ON = f'<span class="box on">{ic("checkmark",16,"#fff")}</span>'
CHECK_OFF = '<span class="box"></span>'
TICK = ic("checkmark",22,"#111")
CHEV = ic("chevron-forward",16,"#BDBDBD")

# ── sfondo agenda (dietro i fogli d'ingresso) ──
def agenda_under():
    blocks=''
    days=['Lun 30','Mar 1','Mer 2','Gio 3','Ven 4','Sab 5']
    cols=[[(0,'#FDE8E8',56),(120,'#E8F3EA',104),(300,'#FFF1DC',90)],[(60,'#FFF1DC',80),(250,'#E8F3EA',70)],[(0,'#E8F3EA',60),(180,'#FDE8E8',80),(330,'#F1EEE8',120)],[(90,'#D8F0E1',168),(360,'#FDE8E8',70)],[(30,'#FFF1DC',70),(210,'#E8F3EA',110)],[(0,'#E8F3EA',90),(150,'#F1EEE8',60)]]
    for i,c in enumerate(cols):
        blocks+=f'<div style="position:absolute;left:{16+i*60}px;top:150px;width:54px;text-align:center;font-size:12px;color:{"#111" if i==3 else "#8E8E8E"};font-weight:{600 if i==3 else 400}">{days[i]}</div>'
        for (y,col,hh) in c:
            blocks+=f'<div style="position:absolute;left:{16+i*60}px;top:{180+y}px;width:54px;height:{hh}px;border-radius:13px;background:{col}"></div>'
    return f'''<div class="under">{STATUS}<div style="padding:66px 22px 0"><div style="font-size:15px;color:#6A6A6A">Buon pomeriggio</div><div style="font-size:32px;font-weight:600;letter-spacing:-.8px;margin-top:2px">Agenda</div></div>{blocks}</div>'''

TRACK=[(40,740),(40,612),(118,612),(118,430),(200,430),(200,338),(292,338),(292,246),(200,246),(200,150)]
def live_under(extra="", top="", toast=""):
    car = rot((200,150))
    pins = pin((118,520),'s-stop','bad') + pin((240,338),'s-prec','good')
    return f'''<div class="under">{mapsvg(track=TRACK)}{pins}
      <img class="car" src="{A}/road/cars/auto-su-rosso@3x.png" style="left:{car[0]-15:.0f}px;top:{car[1]-30:.0f}px;transform:rotate(-14deg)">
      {STATUS}{top}{toast}{extra}</div>'''

def group_top():
    return f'''<div class="topcard"><div class="main"><div class="t1">Guida di gruppo</div><div class="t2">3 allievi · Peugeot 208</div></div>
      <div class="avstack">{avatar("luca",34)}{avatar("giulia",34)}{avatar("marta",34)}</div>{CHEV}</div>'''

def panel(who_k, who_sub, km, mk, end_num, end_unit, end_label):
    return f'''<div class="panel"><div class="who">{avatar(who_k,42)}<div class="main"><div class="nrow"><span class="name">{name(who_k)}</span>{ic("chevron-forward",14,"#BDBDBD","margin-left:3px")}</div>
      <div class="live"><span class="ldot"></span>{who_sub}</div></div>
      <div class="ib">{ic("star-outline",20)}</div><div class="ib">{ic("contrast-outline",20)}</div><div class="ib">{ic("chevron-down",20)}</div></div>
      <div class="stats"><div><div class="num">{km}<span class="unit"> km</span></div><div class="lab">Distanza</div></div>
      <div><div class="num">{mk}</div><div class="lab">Segnalazioni</div></div>
      <div><div class="num">{end_num}<span class="unit"> {end_unit}</span></div><div class="lab">{end_label}</div></div></div>
      <div class="actions">{cta("Segnala","primary","height:60px;border-radius:30px;flex:1",ic("add",24,"#fff"))}{cta("Termina guida","secondary","height:60px;border-radius:30px;flex:1")}</div>{HOME}</div>'''

def controls():
    return f'''<div class="speed"><div class="snum">38</div><div class="sunit">km/h</div></div>
      <div class="ctl"><div class="round">{ic("volume-high",22)}</div></div>'''

S=[]
# 01 invito
hero=f'''<div class="hero"><img src="{A}/road/cars/auto-34-rosso@3x.png" style="width:76px;height:62px;object-fit:contain">
  <div class="main"><div class="hname">Guida di gruppo</div><div class="hmeta">15:00 – 18:00 · Peugeot 208</div><div class="hmeta">Luca, Marta e Giulia</div></div></div>'''
foot=cta("Entra in Road")+cta("Non ora","secondary")
S.append(('01-invito','«Entri in modalità Road?» per la guida di gruppo',phone('s01',sheet('Entri in modalità Road?',"È l'ora della guida di gruppo.",hero,f'<div class="stack">{foot}</div>',agenda_under()))))

# 02 dove guidate (gruppo moto senza tipo)
cone = yard('slalom')
lead_strada=f'<img class="i40" src="{A}/web/nav/road-3d@3x.png">'
lead_piazz=f'<img class="i40" src="{cone}">' if cone else f'<img class="i40" src="{A}/icons3d-ai/moto@3x.png">'
lst=f'''<div class="clist">{row(lead_strada,"Su strada","Mappa e percorso, come sempre",TICK,first_=True)}{row(lead_piazz,"In piazzale","Birilli: niente mappa, esercizi e pagellino")}</div>
  <div class="note13">Lo ricordiamo sulla guida: non te lo chiediamo più.</div>'''
S.append(('02-strada-o-piazzale','Gruppo moto senza tipo: la domanda «Dove guidate oggi?»',phone('s02',sheet('Dove guidate oggi?','Guida di gruppo moto · 15:00 – 18:00',lst,cta("Continua"),agenda_under()))))

# 03 chi c'è
lst=f'''<div class="clist">{row(avatar("luca",42),name("luca"),None,CHECK_ON,first_=True)}{row(avatar("marta",42,dim=True),f'<span style="color:#8E8E8E">{name("marta")}</span>',"Assente",CHECK_OFF)}{row(avatar("giulia",42),name("giulia"),None,CHECK_ON)}</div>
  <div class="note13">Togli la spunta a chi manca. Chi arriva dopo lo aggiungi in guida.</div>'''
S.append(('03-chi-ce','Foglio «Chi c\'è?»: presenze prima di partire',phone('s03',sheet("Chi c'è?",'Guida di gruppo · 15:00 – 18:00',lst,cta("Parti con 2 allievi"),agenda_under()))))

# 04 dal vivo auto
S.append(('04-dal-vivo-gruppo-auto','Dal vivo, gruppo auto: testata gruppo in alto, «Alla guida» nel pannello',phone('s04',live_under(controls()+panel('luca','Alla guida · 12 min','6,4','2','48','min','Alla fine'),group_top()))))

# 05 chi guida adesso
lst=f'''<div class="clist">{row(avatar("luca",42),name("luca"),"Alla guida da 12 min",TICK,first_=True)}{row(avatar("giulia",42),name("giulia"),"Ha guidato 18 min")}</div>
  <div class="clist" style="margin-top:14px">{row('',"Nessuno alla guida","Cambio in corso o sosta",first_=True,cls="noav")}</div>'''
S.append(('05-chi-guida-adesso','Cambio turno: «Chi guida adesso?» (un tocco e si chiude)',phone('s05',sheet('Chi guida adesso?','Il percorso da qui in poi è di chi scegli',lst,'',live_under(controls())))))

# 06 il gruppo + menu «Ha finito»
menu=f'''<div class="menu" style="right:22px;top:442px"><div>Pagellino<i>{ic("star-outline",19)}</i></div><div>Nota<i>{ic("create-outline",19)}</i></div><div class="last">Ha finito<i>{ic("checkmark",19)}</i></div></div>'''
lst=f'''<div class="clist">{row(avatar("luca",42),name("luca"),"Alla guida · 2 segnalazioni",ic("ellipsis-horizontal",20,"#111"),first_=True,cls="pressed firstp")}{row(avatar("giulia",42),name("giulia"),"Ha guidato 18 min · 1 segnalazione",ic("ellipsis-horizontal",20,"#8E8E8E"))}{row(avatar("marta",42,dim=True),f'<span style="color:#8E8E8E">{name("marta")}</span>',"Assente",'<span class="act">È qui</span>')}</div>'''
S.append(('06-il-gruppo-ha-finito','Foglio «Il gruppo» (dalla testata): menu nativo con «Ha finito», e «È qui» per chi arriva dopo',phone('s06',sheet('Il gruppo','2 presenti su 3',lst,'',live_under(controls()))+menu)))

# 07 segnala
def tile(k,label): return f'<div class="tile"><div class="sq"><img src="{road(k)}"></div><div class="tx">{label}</div></div>'
grid=''.join(tile(k,l) for k,l in [('s-stop','Stop'),('s-prec','Precedenza'),('s-dist','Distanza'),('f-vel','Velocità'),('f-sem','Semaforo'),('f-rot','Rotonda'),('f-svo','Svolta'),('f-cor','Corsia'),('f-ped','Pedoni'),('f-spe','Specchietti'),('f-par','Parcheggio'),('f-alt','Altro')])
who=f'''<div class="whorow"><div class="wp on">{avatar("luca",52,selected=True)}<span>Luca</span></div><div class="wp">{avatar("giulia",52)}<span>Giulia</span></div><div class="whohint">Luca è alla guida</div></div>'''
seg='<div class="seg"><div class="thumb" style="left:50%"></div><span>Fatto bene</span><span class="on">Da migliorare</span></div>'
body=f'''{who}{seg}<div class="grid">{grid}</div><div class="hint125">Tocca per segnare dove sei · tieni premuto per aggiungere una nota</div>'''
S.append(('07-segnala-con-allievo','«Segnala» con la scelta dell\'allievo: chi guida è già scelto',phone('s07',sheet('Cosa è da migliorare?','Corso Francia · 15:42',body,'',live_under(controls())),'tall')))

# 08 dal vivo dopo la segnalazione (toast)
toast=f'''<div class="toast"><div class="trow"><div class="tic"><img src="{road("s-stop")}"><span class="sg bad" style="width:20px;height:20px;right:-4px;bottom:-4px">{ic("thumbs-down",10,"#fff")}</span></div>
  <div class="main"><div class="t1">Stop segnato · Luca</div><div class="t2">Corso Francia · 15:42</div></div><div class="undo">Annulla</div></div>
  <div class="choices"><div class="chip on">Punto</div><div class="chip">Zona <span>100 m</span></div></div></div>'''
S.append(('08-dal-vivo-dopo-segnalazione','Dopo la segnalazione: il toast dice a chi è andata',phone('s08',live_under(controls()+panel('luca','Alla guida · 12 min','6,4','3','48','min','Alla fine'),'',toast))))

# 09 piazzale
MOTO={'elena':('rosso','Honda CB 500'),'gino':('verde','Yamaha MT-07'),'dario':('arancio','Aprilia RS 125')}
def moto(k,size=58): return f'<img class="moto3d" src="file:///tmp/hiro-anteprime/reg-801/proto/moto/moto-{MOTO[k][0]}.png" style="width:{size}px;height:{size}px">'
HERO='/tmp/hiro-anteprime/reg-801/icone/piazzale-hero.png'
def hero_img(cls=''):
    if os.path.exists(HERO): return f'<img class="yhero-img {cls}" src="file://{HERO}">'
    # PROVVISORIO (quota Gemini finita): scena composta con oggetti 3D già approvati, in attesa dell'illustrazione vera.
    cone='file:///tmp/hiro-anteprime/reg-801/icone/yard-slalom@3x.png'
    return f'''<div class="yhero-img comp {cls}"><div class="slab"><svg viewBox="0 0 300 150"><path d="M22 112 C70 60 96 132 142 86 S212 52 258 70" fill="none" stroke="#fff" stroke-width="5" stroke-dasharray="12 12" stroke-linecap="round"/></svg></div>
      <img class="c1" src="{cone}"><img class="c2" src="{cone}"><img class="m" src="file:///tmp/hiro-anteprime/reg-801/proto/moto/moto-rosso.png"></div>'''
def tally(bad,good):
    out=''
    if bad: out+=f'<span><i class="d bad"></i>{bad}</span>'
    if good: out+=f'<span><i class="d good"></i>{good}</span>'
    return f'<span class="tally">{out}</span>'
def prow(k, bad, good, first_=False):
    return row(moto(k),name(k),MOTO[k][1],tally(bad,good)+CHEV,first_=first_,cls="mrow3")
lst=f'''<div class="clist">{prow("elena",1,2,True)}{prow("gino",1,0)}{prow("dario",0,0)}</div>'''
body=f'''<div class="page yard">{hero_img()}{STATUS}<div class="navbar"><span></span><div style="display:flex;gap:10px"><div class="iconbtn">{ic("contrast-outline",20)}</div><div class="iconbtn">{ic("chevron-down",20)}</div></div></div>
  <div class="ytitle"><div><div class="ptitle2">Piazzale</div><div class="psub"><span class="ldot"></span>Fine 18:00</div></div>
  <div class="ytime"><span class="big">24</span><span class="bunit">&nbsp;min</span></div></div>
  {lst}
  <div class="pfoot">{cta("Termina guida","secondary","height:60px;border-radius:30px")}</div>{HOME}</div>'''
PIAZZALE=body
S.append(('09-piazzale','Dal vivo «Piazzale»: hero 3D, gli allievi con la loro moto, «Termina guida» bianca',phone('s09',body)))

# 10 piazzale → allievo
YARD=[('slalom','Slalom'),('otto','Otto'),('frenata','Frenata'),('equilibrio','Equilibrio'),('partenza','Partenza e arresto')]
def ytile(k,label):
    src=yard(k)
    img=f'<img src="{src}">' if src else f'<span class="ph">{label[0]}</span>'
    return f'<div class="tile t3"><div class="sq big">{img}</div><div class="tx">{label}</div></div>'
grid=''.join(ytile(k,l) for k,l in YARD)+f'<div class="tile t3"><div class="sq big"><img src="{road("f-alt")}" style="width:50px;height:50px"></div><div class="tx">Altro</div></div>'
rows=f'''<div class="nrows" style="margin-top:22px"><div class="nrow2"><div class="main"><div class="t">Pagellino</div><div class="sub">Ancora da compilare</div></div>{CHEV}</div>
  <div class="nrow2"><div class="main"><div class="t">Nota</div><div class="sub">Guarda lontano in uscita dallo slalom</div></div>{CHEV}</div>
  <div class="nrow2 single"><div class="main"><div class="t">Ha finito</div></div></div></div>'''
body=f'''{seg}<div class="grid g3">{grid}</div>{rows}'''
def sheet_lead(lead,title,sub,body,foot="",under=""):
    h=sheet(title,sub,body,foot,under)
    return h.replace('<div class="shead">','<div class="shead lead">'+lead,1)
S.append(('10-piazzale-allievo','Piazzale, tocco su un allievo: la sua moto, gli esercizi, pagellino, nota, «Ha finito»',phone('s10',sheet_lead(moto("elena",56),'Elena Rosa','Honda CB 500',body,'',f'<div class="under">{PIAZZALE}</div>'),'tall')))

# 11 riepilogo a persone (auto)
def minimap(track=None, ghost=None, segs=None, pins=''):
    return f'<div class="mini">{mapsvg(track=track,ghost=ghost,segs=segs,w=346,h=172)}{pins}</div>'
def mpin(x,y,kind,sg):
    return f'<div class="pin sm" style="left:{x}px;top:{y}px"><img src="{road(kind)}"><span class="sg {sg}" style="width:14px;height:14px">{ic("thumbs-up" if sg=="good" else "thumbs-down",7,"#fff")}</span></div>'
MT=[(20,120),(20,64),(118,64),(118,150),(200,150),(200,64),(292,64),(292,130),(360,130)]
stats=lambda a,b,c: f'<div class="sum"><div class="stat"><div class="v">{a}<span> km</span></div><div class="l">Distanza</div></div><div class="stat"><div class="v">{b}<span> min</span></div><div class="l">Di guida</div></div><div class="stat"><div class="v">{c}</div><div class="l">Segnalazioni</div></div></div>'
def srow(k, line1, line2=None, strong=False, absent=False):
    sub=f'<div class="sub">{line1}</div>'+(f'<div class="sub {"strong" if strong else ""}">{line2}</div>' if line2 else '')
    nm=f'<span style="color:#8E8E8E">{name(k)}</span>' if absent else name(k)
    return f'<div class="nrow2 person">{avatar(k,40,dim=absent)}<div class="main"><div class="t">{nm}</div>{sub}</div>{"" if absent else CHEV}</div>'
people=f'''<div class="sech">Gli allievi</div><div class="nrows" style="margin-top:6px">{srow("luca","9,6 km · 52 min · 3 segnalazioni","Pagellino da compilare",True)}{srow("giulia","8,1 km · 41 min · 1 segnalazione","Pagellino completo")}{srow("marta","Assente",absent=True)}</div>'''
body=minimap(track=MT,pins=mpin(60,52,'s-stop','bad')+mpin(150,112,'s-prec','good')+mpin(236,60,'f-rot','bad')+mpin(300,96,'f-par','good'))+stats('17,7','93','4')+people
S.append(('11-riepilogo-a-persone','Riepilogo a fine guida: l\'uscita in alto, sotto una riga per allievo',phone('s11',sheet('Guida di gruppo','Completata · Oggi · 15:00 – 17:55',body,cta("Ripassa con Luca"),live_under()),'tall')))

# 12 resoconto di un allievo
seg1=[(20,120),(20,64),(118,64),(118,150)]; seg2=[(200,64),(292,64),(292,130),(360,130)]
def mk(kind,sg,title,sub,time_):
    return f'<div class="mrow"><div class="sy"><img src="{road(kind)}"><span class="sg {sg}" style="width:16px;height:16px;right:-5px;bottom:-5px">{ic("thumbs-up" if sg=="good" else "thumbs-down",8,"#fff")}</span></div><div class="main"><div class="t">{title}</div><div class="sub">{sub}</div></div><span class="mtime">{time_}</span></div>'
counts='<div class="counts"><span><i class="d bad"></i>2 da migliorare</span><span><i class="d good"></i>1 fatta bene</span></div>'
rows=f'''<div class="mlist">{mk("s-stop","bad","Stop","Corso Francia","15:42")}{mk("f-rot","bad","Rotonda","Piazza Rivoli","17:08")}{mk("f-par","good","Parcheggio","Via Cibrario","17:31")}</div>
  <div class="nrows"><div class="nrow2"><div class="main"><div class="t">Pagellino</div><div class="sub">Ancora da compilare</div></div>{CHEV}</div><div class="nrow2"><div class="main"><div class="t">Nota</div><div class="sub">Aggiungi una nota per Luca</div></div>{CHEV}</div></div>'''
body=minimap(ghost=MT,segs=[seg1,seg2],pins=mpin(60,52,'s-stop','bad')+mpin(236,60,'f-rot','bad')+mpin(300,96,'f-par','good'))+'<div class="cap13">In nero i tratti in cui guidava Luca.</div>'+stats('9,6','52','3')+counts+rows
back=f'<div class="iconbtn" style="margin-right:2px">{ic("chevron-back",20)}</div>'
S.append(('12-resoconto-allievo','Resoconto di un allievo: solo i suoi tratti e le sue segnalazioni',phone('s12',sheet('Luca Bianchi','Ha guidato 52 min in 2 turni',body,cta("Ripassa con Luca"),live_under(),scrolled=True),'tall')))

# 13 ripasso per allievo
RT=TRACK[:6]
card=f'''<div class="rcard"><div class="rhead"><div class="sy52"><img src="{road("s-stop")}"><span class="sg bad" style="width:22px;height:22px;right:-4px;bottom:-4px">{ic("thumbs-down",11,"#fff")}</span></div>
  <div class="main"><div class="rt">Stop</div><div class="rs">Corso Francia · 15:42</div></div>{ic("ellipsis-horizontal",20,"#6A6A6A")}</div>
  <div class="verdict"><i class="d bad"></i>Da migliorare</div><div class="rnote">Si è fermato oltre la linea: prima il piede sul freno, poi guarda a sinistra.</div>
  <div class="ractions"><div class="cta secondary" style="width:54px;padding:0">{ic("chevron-back",22)}</div>{cta("Avanti","primary","flex:1")}</div></div>'''
bar=f'''<div class="rbar"><div class="rchip">{avatar("luca",26)}<span>Luca · 1 di 3</span></div><div class="iconbtn">{ic("close",20)}</div></div>'''
px,py=rot((118,480))
bigpin=f'<div class="pin" style="left:{px-27:.0f}px;top:{py-27:.0f}px;width:54px;height:54px"><img src="{road("s-stop")}" style="width:38px;height:38px"><span class="sg bad" style="width:20px;height:20px">{ic("thumbs-down",10,"#fff")}</span></div>'
S.append(('13-ripasso-per-allievo','Ripasso, un allievo alla volta: «Luca · 1 di 3»',phone('s13',f'<div class="under">{mapsvg(ghost=TRACK,segs=[RT])}{bigpin}{STATUS}{bar}{card}{HOME}</div>')))

# 14 pagellino per allievo
def stars(n, total=5):
    return '<span class="stars">'+''.join(ic("star" if i<n else "star-outline",26,"#FACC15" if i<n else "#C9C9C9") for i in range(total))+'</span>'
def erow(label, n, prev=None, first_=False):
    return f'<div class="erow">{"" if first_ else "<span class=div></span>"}<div class="main"><div class="t">{label}</div>{f"<div class=sub>{prev}</div>" if prev else ""}</div>{stars(n)}</div>'
who=f'''<div class="whorow"><div class="wp on">{avatar("luca",52,selected=True)}<span>Luca</span><em>3 su 6</em></div><div class="wp">{avatar("giulia",52)}<span>Giulia</span><em>Completo</em></div></div>'''
lst=f'''<div class="clist">{erow("Partenza e arresto",4,"4/5 · 22 nov",True)}{erow("Uso degli specchietti",3,"2/5 · 22 nov")}{erow("Precedenze",2)}{erow("Rotonde",0)}{erow("Parcheggio",0)}{erow("Posizione in corsia",0)}</div>'''
S.append(('14-pagellino-per-allievo','Pagellino per allievo: si passa da uno all\'altro senza chiudere',phone('s14',sheet('Pagellino','Guida di gruppo · Oggi',who+lst,cta("Salva"),live_under()),'tall')))

# 15 riepilogo piazzale (senza mappa)
def srow2(k, line1, line2=None, strong=False, first_=False):
    l2 = f'<div class="sub{" strong" if strong else ""}">{line2}</div>' if line2 else ''
    dv = '' if first_ else '<span class="div"></span>'
    return f'<div class="lrow mrow3 tall2">{dv}{moto(k)}<div class="main"><div class="t">{name(k)}</div><div class="sub">{line1}</div>{l2}</div>{CHEV}</div>'
stats2=f'<div class="sum"><div class="stat"><div class="v">2<span> h </span>55<span> min</span></div><div class="l">In piazzale</div></div><div class="stat"><div class="v">9</div><div class="l">Segnalazioni</div></div></div>'
lst=f'''<div class="clist" style="margin-top:16px">{srow2("elena","2 da migliorare · 3 fatte bene","Pagellino da compilare",True,True)}{srow2("gino","1 da migliorare · 2 fatte bene","Pagellino completo")}{srow2("dario","1 fatta bene","Ha finito alle 17:10")}</div>'''
S.append(('15-riepilogo-piazzale','Riepilogo del piazzale: hero 3D, numeri, una riga per allievo con la sua moto',phone('s15',sheet('Guida di gruppo moto','Completata · Oggi · 15:00 – 17:55',hero_img('insheet')+stats2+lst,cta("Ripassa con Elena"),f'<div class="under">{PIAZZALE}</div>'),'tall')))

CSS=open('style.css').read().replace('__FONT__',FONT)
doc=f'<!doctype html><html lang="it"><head><meta charset="utf-8"><title>REG-801 · anteprime</title><style>{CSS}</style></head><body>'+''.join(f'<div class="cell"><div class="cap">{html.escape(n)} — {html.escape(d)}</div>{h}</div>' for n,d,h in S)+'</body></html>'
open('index.html','w').write(doc)
open('screens.txt','w').write('\n'.join(f'{n}\ts{n[:2]}\t{d}' for n,d,_ in S))
print(len(S),'schermate')
