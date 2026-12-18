import json, gzip, struct, math, sys, numpy as np
D='/home/claude/models/mpfb/src/mpfb/data/'
SC=0.1  # decymetry -> metry
# ---------- OBJ ----------
V=[];F=[];FG=[];grp=None;groups={}
for ln in open(D+'3dobjs/base.obj'):
    if ln.startswith('v '): V.append([float(x) for x in ln.split()[1:4]])
    elif ln.startswith('g '): grp=ln.split()[1]
    elif ln.startswith('f '):
        F.append([int(t.split('/')[0])-1 for t in ln.split()[1:]]); FG.append(grp)
V=np.array(V);N0=len(V)
VG=json.load(open(D+'mesh_metadata/basemesh_vertex_groups.json'))
def vg(name):
    g=VG[name]; out=[]
    for r in g:
        if isinstance(r,list): out+=list(range(r[0],r[1]+1))
        else: out.append(r)
    return np.array(out)
# ---------- sylwetka ----------
def target(name,w):
    if w==0: return
    path=name if '/' in name else 'macrodetails/'+name
    for ln in gzip.open(D+'targets/'+path+'.target.gz','rt'):
        p=ln.split()
        if len(p)==4 and not ln.startswith('#'): V[int(p[0])]+=w*np.array([float(x) for x in p[1:]])
def shape(muscle,weight):
    target('caucasian-male-young',1.0)
    mw={'averagemuscle':1-max(0,muscle-.5)*2,'maxmuscle':max(0,muscle-.5)*2}
    ww={'minweight':max(0,.5-weight)*2,'averageweight':1-max(0,.5-weight)*2}
    for m,a in mw.items():
        for w,b in ww.items():
            if a*b>0 and not (m=='averagemuscle' and w=='averageweight'): target(f'universal-male-young-{m}-{w}',a*b)
variant=sys.argv[1]
EU='expression/units/caucasian/'
FACE={'trener':{'head/head-oval':.45,'chin/chin-prominent-incr':.35,'chin/chin-width-incr':.15,'chin/chin-bones-incr':.3,
   'l-cheek-bones-incr':.35,'r-cheek-bones-incr':.35,'nose/nose-scale-vert-incr':.2,'eyebrows/eyebrows-trans-down':.25,
   EU+'mouth-corner-puller':.7,EU+'mouth-upward-retraction':.25,EU+'eye-left-slit':.1,EU+'eye-right-slit':.1},
 'zwykly':{'head/head-round':.25,'chin/chin-width-incr':.2,EU+'mouth-corner-puller':.3,'nose/nose-scale-horiz-incr':.2}}
if variant=='trener': shape(.62,.40)
else: shape(.5,.52)
for k,w in FACE[variant].items():
    if k.startswith(('l-cheek','r-cheek')): k='cheek/'+k
    target(k,w)
P=V*SC
_bodyv=sorted(set(i for f,g in zip(F,FG) if g=='body' for i in f))
P=P-np.array([0,P[_bodyv,1].min(),0])
# ---------- szkielet ----------
rig=json.load(open(D+'rigs/standard/rig.game_engine.json'))
def pt(spec):
    if spec['strategy']=='CUBE': return P[vg(spec['cube_name'])].mean(0)
    return P[np.array(spec['vertex_indices'])].mean(0)
skip=lambda b: False
bones=[b for b in rig if not skip(b)]
heads={b:pt(rig[b]['head']) for b in bones}; tails={b:pt(rig[b]['tail']) for b in bones}
order=[];
def add(b):
    if b in order: return
    p=rig[b]['parent']
    if p: add(p)
    order.append(b)
for b in bones: add(b)
bi={b:i for i,b in enumerate(order)}
# ---------- wagi ----------
W=json.load(open(D+'rigs/standard/weights.game_engine.json'))['weights']
def remap(b):
    while skip(b): b=rig[b]['parent']
    return b
acc=[dict() for _ in range(N0)]
for b,lst in W.items():
    rb=bi[remap(b)]
    for v,w in lst: acc[v][rb]=acc[v].get(rb,0)+w
J=np.zeros((N0,4),np.uint16);WT=np.zeros((N0,4),np.float32)
for v in range(N0):
    it=sorted(acc[v].items(),key=lambda x:-x[1])[:4]
    s=sum(w for _,w in it)
    if s<=0: it=[(bi['head'],1.0)];s=1
    for k,(j,w) in enumerate(it): J[v,k]=j;WT[v,k]=w/s
dom=J[:,0]
def seg_t(v,b):
    a,c=heads[b],tails[b];d=c-a; return float(np.dot(P[v]-a,d)/np.dot(d,d))
# ---------- pomocnicze ----------
def normals(pos,tris):
    n=np.zeros_like(pos);a,b,c=pos[tris[:,0]],pos[tris[:,1]],pos[tris[:,2]];fn=np.cross(b-a,c-a)
    for k in range(3): np.add.at(n,tris[:,k],fn)
    l=np.linalg.norm(n,axis=1,keepdims=True);l[l==0]=1;return n/l
def tri(faces):
    t=[]
    for f in faces:
        for k in range(1,len(f)-1): t.append([f[0],f[k],f[k+1]])
    return np.array(t,np.int64)
prims=[]
def smooth(pos,t,it):
    import numpy as np
    n=len(pos);nb=[set() for _ in range(n)]
    for a,b,c in t: nb[a]|={b,c};nb[b]|={a,c};nb[c]|={a,b}
    nb=[list(x) for x in nb]
    for _ in range(it):
        pos=np.array([pos[i]*.4+pos[l].mean(0)*.6 if l else pos[i] for i,l in enumerate(nb)])
    return pos
def make_prim(name,faces,offset=0.0,noise=None,region=None,weights=None,sm=0,bsm=0):
    faces=[f for f in faces]
    used=sorted(set(i for f in faces for i in f));m={o:i for i,o in enumerate(used)}
    pos=P[used].copy();t=tri([[m[i] for i in f] for f in faces])
    n=normals(pos,t)
    if offset or noise is not None:
        off=offset+(noise(pos) if noise is not None else 0)
        pos=pos+n*np.reshape(off,(-1,1)); n=normals(pos,t)
    if sm: pos=smooth(pos,t,sm); n=normals(pos,t)
    if bsm:
        from collections import Counter
        ec=Counter(tuple(sorted(e)) for a,b,c in t for e in ((a,b),(b,c),(c,a)))
        nb={}
        for (a,b),cnt in ec.items():
            if cnt==1: nb.setdefault(a,[]).append(b);nb.setdefault(b,[]).append(a)
        ks=[k for k,v in nb.items() if len(v)==2]
        for _ in range(bsm):
            new={k:pos[k]*.5+(pos[nb[k][0]]+pos[nb[k][1]])*.25 for k in ks}
            for k,v in new.items(): pos[k]=v
        n=normals(pos,t)
    j=J[used].copy();w=WT[used].copy()
    if weights is not None: j[:]=0;w[:]=0;j[:,0]=bi[weights];w[:,0]=1
    col=None;ext=None
    if region is not None:
        rr=[region(o) for o in used]
        rr=[x if isinstance(x,tuple) else (x,0,0,0,0,0) for x in rr]
        r=np.array(rr,np.float32);col=np.stack([r[:,0]/16,r[:,1],r[:,2],r[:,3]],1);ext=np.stack([r[:,4],r[:,5]],1)
    prims.append(dict(name=name,pos=pos.astype(np.float32),nor=n.astype(np.float32),idx=t.astype(np.uint32),j=j,w=w.astype(np.float32),col=col,ext=ext))
body=[f for f,g in zip(F,FG) if g=='body']
# regiony ciala (kolory w apce)
headc=P[vg('joint-head')].mean(0); eyeL=P[vg('joint-l-eye')].mean(0); eyeR=P[vg('joint-r-eye')].mean(0); mouth=P[vg('joint-mouth')].mean(0)
rng=np.random.default_rng(7)
SPK=rng.uniform(.82,1.0,len(P))
def sst(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
_bt=tri(body);_bn=normals(P,_bt)
_adj={}
for a,b,c in _bt:
    for x,y in ((a,b),(b,c),(c,a)): _adj.setdefault(x,set()).add(y);_adj.setdefault(y,set()).add(x)
tooth=P[vg('helper-upper-teeth')].mean(0)
def rim(c,r,fwd=0.25):
    cand=[i for i in _adj if np.linalg.norm(P[i]-c)<r and _bn[i][2]>fwd]
    out=[i for i in cand if any(_bn[j][2]<-0.1 for j in _adj[i])]
    return P[np.array(out,int)] if out else np.zeros((0,3))
mouthL=rim(np.array([0,tooth[1],tooth[2]+0.012]),0.03)
eyeLoops=[rim(e,0.02,0.1) for e in (eyeL,eyeR)]
print('petle: usta',len(mouthL),'oczy',[len(x) for x in eyeLoops], 'usta y',mouthL[:,1].min() if len(mouthL) else None, mouthL[:,1].max() if len(mouthL) else None)
mouthC=mouthL.mean(0)
print('petle: usta',len(mouthL),'oczy',[len(x) for x in eyeLoops])
def region(v):
    p=P[v]
    if in_shoe(v): return 6
    if bi.get('head')!=dom[v] and bi.get('neck_01')!=dom[v]: return 0
    if p[2]<headc[2]-0.035 and not in_hair(p): return 0
    dark=0.0;brow=0.0
    for e,lp in zip((eyeL,eyeR),eyeLoops):
        dx=p[0]-e[0]; lat=np.sign(e[0])*dx
        if -0.019<lat<0.027 and p[2]>e[2]-0.008:
            u=(lat+0.019)/0.046
            yc=e[1]+0.0165+0.0055*np.sin(u*np.pi)-0.003*u
            th=0.0058*(1-0.55*u)+0.0018
            brow=max(brow,(1-sst(th*0.6,th*1.15,abs(p[1]-yc)))*(1-sst(0.75,1.0,u))*(sst(0,0.08,u)))
        dl=np.min(np.linalg.norm(lp-p,axis=1))
        if dl<0.0035: dark=max(dark,0.75*(1-dl/0.0035))
        rr=np.hypot(dx,p[1]-e[1])
        if 0.012<rr<0.028 and p[2]>e[2]-0.012 and p[1]<e[1]+0.012: dark=max(dark,0.12*(1-abs(rr-0.018)/0.01))
    lip=0.0
    dm=np.min(np.linalg.norm(mouthL-p,axis=1))
    if p[2]>mouthC[2]-0.012:
        up=p[1]>mouthC[1]
        lip=1-sst(0.0055 if up else 0.0075,(0.0075 if up else 0.0095),dm)
    st=0.0
    if variant=='trener' and p[2]>headc[2]-0.03 and p[1]<eyeL[1]-0.046:
        top=1-sst(eyeL[1]-0.062,eyeL[1]-0.046,p[1])
        low=sst(mouthC[1]-0.085,mouthC[1]-0.062,p[1])
        st=top*low
        if abs(p[0])<0.02 and p[1]>mouthC[1]: st=max(st,0.85*(1-sst(mouthC[1]+0.016,mouthC[1]+0.022,p[1])))
        st*=(1-lip)*SPK[v]
    if variant=='trener' and dom[v]==bi['neck_01'] and p[2]>headc[2]: st=max(st,0.3*SPK[v]*sst(mouthC[1]-0.1,mouthC[1]-0.07,p[1]))
    h=hair_amt(p)
    return (0,float(st),float(dark),float(brow),float(lip),float(h))
# ubrania: koszulka, spodenki, buty
B=lambda n: bi[n]
shirtB={B(x) for x in ['spine_01','spine_02','spine_03','clavicle_l','clavicle_r']}
def in_shirt(v):
    d=dom[v]
    if d in shirtB: return True
    if d in (B('upperarm_l'),B('upperarm_r')): return seg_t(v,'upperarm_l' if d==B('upperarm_l') else 'upperarm_r')<.48
    if d==B('neck_01'): return P[v][1]<heads['neck_01'][1]-0.005
    if d==B('pelvis'): return P[v][1]>heads['spine_01'][1]-0.075
    return False
def in_shorts(v):
    d=dom[v]
    if d==B('pelvis'): return True
    if d==B('spine_01'): return P[v][1]<heads['spine_01'][1]+0.012
    if d in (B('thigh_l'),B('thigh_r')): return seg_t(v,'thigh_l' if d==B('thigh_l') else 'thigh_r')<.55
    return False
def in_shoe(v):
    d=dom[v]
    if d in (B('foot_l'),B('foot_r'),B('ball_l'),B('ball_r')): return True
    if d in (B('calf_l'),B('calf_r')): return P[v][1]<heads['foot_l'][1]+0.045
    return False
# ---------- pokrycie wlosami (gladka funkcja) ----------
ey=(eyeL[1]+eyeR[1])/2
HL={'trener':(ey+0.047,ey+0.014,None),'zwykly':(ey+0.054,ey+0.012,None)}[variant]
def hair_line(p):
    rz=p[2]-headc[2]; ph=np.arctan2(p[0],rz); c=np.cos(ph)
    front,side,_=HL; back=mouthC[1]-0.004
    if c>=0: return side+(front-side)*c**1.4
    return side+(back-side)*(-c)**0.9
def hair_amt(p):
    if np.linalg.norm(p-headc)>0.16: return 0.0
    return sst(-0.003,0.006,p[1]-hair_line(p))
def in_hair(p): return hair_amt(p)>0.01
make_prim('skin',body,region=region)
sel=lambda fn:[f for f in body if sum(fn(i) for i in f)>=len(f)-1]
make_prim('shirt',sel(in_shirt),offset=0.0055,sm=2,bsm=12)
make_prim('shorts',sel(in_shorts),offset=0.008,sm=2,bsm=10)
make_prim('shoes',sel(in_shoe),offset=0.014,sm=14)
if False:  # garnitur wylaczony
    s3=heads['spine_03'];yV=heads['spine_02'][1]+0.0;yN=heads['neck_01'][1]
    def in_jacket(v):
        d=dom[v];p=P[v]
        if d in (B('lowerarm_l'),B('lowerarm_r')): return seg_t(v,'lowerarm_l' if d==B('lowerarm_l') else 'lowerarm_r')<.9
        if d in (B('upperarm_l'),B('upperarm_r')): return True
        if d==B('neck_01'): return False
        if d in shirtB or d==B('pelvis') or (d in (B('thigh_l'),B('thigh_r')) and seg_t(v,'thigh_l' if d==B('thigh_l') else 'thigh_r')<.12):
            if d==B('pelvis') and p[1]<heads['pelvis'][1]-0.09: return False
            if p[2]>s3[2]+0.02 and p[1]>yV and abs(p[0])<0.01+0.055*(p[1]-yV)/(yN-yV): return False
            return True
        return False
    def in_pants(v):
        d=dom[v];p=P[v]
        if d==B('pelvis'): return True
        if d==B('spine_01'): return p[1]<heads['spine_01'][1]+0.02
        if d in (B('thigh_l'),B('thigh_r'),B('calf_l'),B('calf_r')): return p[1]>heads['foot_l'][1]+0.02
        return False
    def in_tie(v):
        p=P[v];d=dom[v]
        if d not in shirtB and d!=B('neck_01') and d!=B('pelvis'): return False
        if p[2]<s3[2]+0.03: return False
        y0=heads['spine_01'][1]+0.02
        if not (y0<p[1]<yN-0.005): return False
        w=0.016+0.02*np.clip((yN-0.03-p[1])/0.08,0,1)-0.01*np.clip((y0+0.04-p[1])/0.04,0,1)
        return abs(p[0])<w
    def in_collar(v):
        p=P[v];d=dom[v]
        return d==B('neck_01') and yN-0.012<p[1]<yN+0.035
    make_prim('pants',sel(in_pants),offset=0.015,sm=1,bsm=10)
    make_prim('jacket',sel(in_jacket),offset=0.016,sm=2,bsm=14)
    make_prim('tie',sel(in_tie),offset=0.0085,sm=2,bsm=10)
    make_prim('collar',sel(in_collar),offset=0.006,sm=2,bsm=10)
    make_prim('dshoes',sel(in_shoe),offset=0.016,sm=12)
# wlosy ze skory glowy
AMT=np.zeros(len(P))
for i in set(i for f in body for i in f):
    if dom[i] in (bi['head'],bi['neck_01']): AMT[i]=hair_amt(P[i])
scalp=[f for f in body if all(AMT[i]>0.6 for i in f)]
_sv=sorted(set(i for f in scalp for i in f));_amt_of={tuple(np.round(P[i],6)):AMT[i] for i in _sv}
def amt_rows(pos): return np.array([_amt_of.get(tuple(np.round(q,6)),0.5) for q in pos])
if variant=='trener':
    def hn(pos):
        a=amt_rows(pos);top=np.clip((pos[:,1]-(ey+0.03))/0.05,0,1)
        return (0.0025+top*0.024)*np.clip((a-0.6)/0.35,0,1)-0.0006
else:
    def hn(pos):
        a=amt_rows(pos);top=np.clip((pos[:,1]-(ey+0.045))/0.05,0,1); return (0.003+top*0.009)*np.clip((a-0.6)/0.35,0,1)-0.0006
make_prim('hair',scalp,noise=hn,sm=2,bsm=8)
if variant=='trener':
    # kepki lokow na gorze i z przodu
    _st=tri(scalp);_nn=normals(P,tri(body))
    A_=P[_st[:,0]];B_=P[_st[:,1]];C_=P[_st[:,2]];ar=np.linalg.norm(np.cross(B_-A_,C_-A_),axis=1)/2
    ns=40000;fi=rng.choice(len(_st),ns,p=ar/ar.sum());r1=np.sqrt(rng.random(ns));r2=rng.random(ns)
    wa,wb,wc=1-r1,r1*(1-r2),r1*r2
    sp=A_[fi]*wa[:,None]+B_[fi]*wb[:,None]+C_[fi]*wc[:,None]
    sn=_nn[_st[fi,0]]*wa[:,None]+_nn[_st[fi,1]]*wb[:,None]+_nn[_st[fi,2]]*wc[:,None];sn/=np.linalg.norm(sn,axis=1,keepdims=True)
    am=AMT[_st[fi,0]]*wa+AMT[_st[fi,1]]*wb+AMT[_st[fi,2]]*wc
    ok=(am>0.85)&(sp[:,1]>ey+0.028);sp=sp[ok];sn=sn[ok]
    keep=[]
    grid={}
    for k in range(len(sp)):
        key=tuple((sp[k]//0.0058).astype(int));bad=False
        for dx in (-1,0,1):
            for dy in (-1,0,1):
                for dz in (-1,0,1):
                    for j in grid.get((key[0]+dx,key[1]+dy,key[2]+dz),[]):
                        if np.linalg.norm(sp[j]-sp[k])<0.0058: bad=True;break
                    if bad: break
                if bad: break
            if bad: break
        if not bad: keep.append(k);grid.setdefault(key,[]).append(k)
    # torusy = pojedyncze loki
    nu_,nv_=10,5;tv=[];tn=[];tt_=[]
    for i in range(nu_):
        for k in range(nv_):
            uu=2*np.pi*i/nu_;vv_=2*np.pi*k/nv_
            tv.append([(1+0.42*np.cos(vv_))*np.cos(uu),(1+0.42*np.cos(vv_))*np.sin(uu),0.42*np.sin(vv_)]);tn.append([np.cos(vv_)*np.cos(uu),np.cos(vv_)*np.sin(uu),np.sin(vv_)])
            a0=i*nv_+k;a1=i*nv_+(k+1)%nv_;b0=((i+1)%nu_)*nv_+k;b1=((i+1)%nu_)*nv_+(k+1)%nv_;tt_+=[[a0,b0,a1],[a1,b0,b1]]
    tv=np.array(tv);tn=np.array(tn);tt_=np.array(tt_)
    allp=[];alln=[];allt=[];base=0
    for k in keep:
        top=np.clip((sp[k,1]-(ey+0.03))/0.05,0,1)
        r=0.0042+0.0018*rng.random()
        c=sp[k]+sn[k]*((0.0025+top*0.024)-r*0.2+0.0025*rng.random())
        A=rng.normal(size=(3,3));Q,_=np.linalg.qr(A)
        nrm=sn[k];Q[:,2]=Q[:,2]*.35+nrm*.65*np.sign(rng.random()-.5);Q,_=np.linalg.qr(Q)
        pv=(tv*r)@Q.T+c;nv=tn@Q.T
        allp.append(pv);alln.append(nv);allt.append(tt_+base);base+=len(tv)
    pos=np.concatenate(allp).astype(np.float32);nor=np.concatenate(alln).astype(np.float32);idx=np.concatenate(allt).astype(np.uint32)
    j=np.zeros((len(pos),4),np.uint16);j[:,0]=bi['head'];w=np.zeros((len(pos),4),np.float32);w[:,0]=1
    prims.append(dict(name='hair',pos=pos,nor=nor,idx=idx,j=j,w=w,col=None,rigid='head'))
    print('loki',len(keep))
for e in ('helper-l-eye','helper-r-eye'):
    ev=vg(e); c=P[ev].mean(0); rad=np.linalg.norm(P[ev]-c,axis=1).mean()*0.97
    nu,nv=36,24; pts=[];nrm=[];col=[]
    for i in range(nv+1):
        th=np.pi*i/nv
        for k in range(nu):
            ph=2*np.pi*k/nu; d=np.array([np.sin(th)*np.cos(ph),np.sin(th)*np.sin(ph),np.cos(th)])  # biegun = +z (przod)
            ang=th
            reg=7 if ang<0.2 else 5 if ang<0.5 else 4
            ring=0.0
            if reg==5: ring=0.35*(ang-0.2)/0.3   # ciemniejsza obwodka teczowki
            pts.append(c+d*rad);nrm.append(d);col.append([reg/16,0,ring,1])
    tt=[]
    for i in range(nv):
        for k in range(nu):
            a0=i*nu+k;a1=i*nu+(k+1)%nu;b0=a0+nu;b1=a1+nu;tt+=[[a0,b0,a1],[a1,b0,b1]]
    pos=np.array(pts,np.float32);j=np.zeros((len(pos),4),np.uint16);j[:,0]=bi['head'];w=np.zeros((len(pos),4),np.float32);w[:,0]=1
    prims.append(dict(name='eyes',pos=pos,nor=np.array(nrm,np.float32),idx=np.array(tt,np.uint32),j=j,w=w,col=np.array(col,np.float32)))
for g_ in ('helper-upper-teeth','helper-lower-teeth'):
    make_prim('teeth',[f for f,g in zip(F,FG) if g==g_],weights='head')
_mc=mouthC+np.array([0,0,-0.03]);_u,_v=np.meshgrid(np.linspace(0,np.pi,10),np.linspace(0,2*np.pi,16))
_pts=np.stack([np.sin(_u)*np.cos(_v)*0.022,np.cos(_u)*0.013,np.sin(_u)*np.sin(_v)*0.016],-1).reshape(-1,3)+_mc
_t=[]
for i in range(15):
    for k in range(9): a0=i*10+k;_t+=[[a0,a0+1,a0+10],[a0+1,a0+11,a0+10]]
_n=(_pts-_mc);_n/=np.linalg.norm(_n,axis=1,keepdims=True)
_j=np.zeros((len(_pts),4),np.uint16);_j[:,0]=bi['head'];_w=np.zeros((len(_pts),4),np.float32);_w[:,0]=1
prims.append(dict(name='mouthin',pos=_pts.astype(np.float32),nor=(-_n).astype(np.float32),idx=np.array(_t,np.uint32)[:,::-1].copy(),j=_j,w=_w,col=None))
# ---------- GLB ----------
buf=bytearray();views=[];acc_=[]
def add_view(data,target=None):
    while len(buf)%4: buf.append(0)
    off=len(buf);buf.extend(data);v={'buffer':0,'byteOffset':off,'byteLength':len(data)}
    if target: v['target']=target
    views.append(v);return len(views)-1
def add_acc(arr,ctype,typ,target=None,minmax=False,norm=False):
    vi=add_view(arr.tobytes(),target);a={'bufferView':vi,'componentType':ctype,'count':len(arr),'type':typ}
    if norm: a['normalized']=True
    if minmax: a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
    acc_.append(a);return len(acc_)-1
nodes=[];
for b in order:
    p=rig[b]['parent'];t=heads[b]-(heads[p] if p else 0)
    nodes.append({'name':b,'translation':[float(x) for x in t]})
for b in order:
    ch=[bi[c] for c in order if rig[c]['parent']==b]
    if ch: nodes[bi[b]]['children']=ch
ibm=np.zeros((len(order),16),np.float32)
for b in order:
    m=np.eye(4,dtype=np.float32);m[:3,3]=-heads[b];ibm[bi[b]]=m.T.reshape(-1)
ibm_a=add_acc(ibm,5126,'MAT4')
mats=[];matidx={}
primsJ=[]
for pr in prims:
    if pr['name'] not in matidx: matidx[pr['name']]=len(mats);mats.append({'name':pr['name'],'pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.8}})
    if pr.get('rigid'):
        at={'POSITION':add_acc((pr['pos']-heads[pr['rigid']]).astype(np.float32),5126,'VEC3',34962,True),'NORMAL':add_acc(pr['nor'],5126,'VEC3',34962)}
    else:
        at={'POSITION':add_acc(pr['pos'],5126,'VEC3',34962,True),'NORMAL':add_acc(pr['nor'],5126,'VEC3',34962),'JOINTS_0':add_acc(pr['j'],5123,'VEC4',34962),'WEIGHTS_0':add_acc(pr['w'],5126,'VEC4',34962)}
    if pr['col'] is not None: at['COLOR_0']=add_acc(pr['col'].astype(np.float32),5126,'VEC4',34962)
    if pr.get('ext') is not None: at['TEXCOORD_1']=add_acc(pr['ext'].astype(np.float32),5126,'VEC2',34962)
    ix=pr['idx'].reshape(-1)
    primsJ.append({'attributes':at,'indices':add_acc(ix.astype(np.uint16),5123,'SCALAR',34963) if len(pr['pos'])<65536 else add_acc(ix,5125,'SCALAR',34963),'material':matidx[pr['name']]})
meshes=[]
for k,pj in enumerate(primsJ):
    meshes.append({'name':prims[k]['name'],'primitives':[pj]})
    if prims[k].get('rigid'):
        nodes.append({'name':prims[k]['name'],'mesh':k});nodes[bi[prims[k]['rigid']]].setdefault('children',[]).append(len(nodes)-1)
    else: nodes.append({'name':prims[k]['name'],'mesh':k,'skin':0})
gl={'asset':{'version':'2.0','generator':'Rozpiska avatar (MakeHuman CC0)'},'scene':0,'scenes':[{'nodes':[0]+[i for i in range(len(order),len(nodes)) if 'skin' in nodes[i]]}],
    'nodes':nodes,'meshes':meshes,'materials':mats,'skins':[{'joints':list(range(len(order))),'inverseBindMatrices':ibm_a,'skeleton':0}],
    'accessors':acc_,'bufferViews':views,'buffers':[{'byteLength':len(buf)}],
    'extras':{'joints':{b:[float(x) for x in heads[b]] for b in order},'tails':{b:[float(x) for x in tails[b]] for b in order}}}
js=json.dumps(gl,separators=(',',':')).encode()
while len(js)%4: js+=b' '
while len(buf)%4: buf.append(0)
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)
open(f'/home/claude/avatar/{variant}.glb','wb').write(out)
print(variant,len(out)//1024,'KB','height',round(P[:,1].max()-P[:,1].min(),3),'prims',[(p['name'],len(p['pos'])) for p in prims])
