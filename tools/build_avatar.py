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
    for ln in gzip.open(D+'targets/macrodetails/'+name+'.target.gz','rt'):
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
if variant=='trener': shape(.62,.40)
else: shape(.5,.52)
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
def make_prim(name,faces,offset=0.0,noise=None,region=None,weights=None,sm=0):
    faces=[f for f in faces]
    used=sorted(set(i for f in faces for i in f));m={o:i for i,o in enumerate(used)}
    pos=P[used].copy();t=tri([[m[i] for i in f] for f in faces])
    n=normals(pos,t)
    if offset or noise is not None:
        off=offset+(noise(pos) if noise is not None else 0)
        pos=pos+n*np.reshape(off,(-1,1)); n=normals(pos,t)
    if sm: pos=smooth(pos,t,sm); n=normals(pos,t)
    j=J[used].copy();w=WT[used].copy()
    if weights is not None: j[:]=0;w[:]=0;j[:,0]=bi[weights];w[:,0]=1
    col=None
    if region is not None:
        r=np.array([region(o) for o in used],np.float32);col=np.stack([r/16,np.zeros_like(r),np.zeros_like(r),np.ones_like(r)],1)
    prims.append(dict(name=name,pos=pos.astype(np.float32),nor=n.astype(np.float32),idx=t.astype(np.uint32),j=j,w=w.astype(np.float32),col=col))
body=[f for f,g in zip(F,FG) if g=='body']
# regiony ciala (kolory w apce)
headc=P[vg('joint-head')].mean(0); eyeL=P[vg('joint-l-eye')].mean(0); eyeR=P[vg('joint-r-eye')].mean(0); mouth=P[vg('joint-mouth')].mean(0)
def region(v):
    p=P[v]
    if in_shoe(v): return 6
    if bi.get('head')!=dom[v] and bi.get('neck_01')!=dom[v]: return 0
    for e in (eyeL,eyeR):
        if 0.013<p[1]-e[1]<0.024 and abs(p[0]-e[0])<0.024 and p[2]>e[2]-0.004: return 1
    if abs(p[1]-mouth[1])<0.008 and abs(p[0]-mouth[0])<0.022 and p[2]>mouth[2]-0.006: return 3
    if p[1]<eyeL[1]-0.04 and p[2]>headc[2]-0.03 and p[1]>mouth[1]-0.075 and not (abs(p[1]-mouth[1])<0.009 and abs(p[0])<0.024): return 2
    return 0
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
make_prim('skin',body,region=region)
sel=lambda fn:[f for f in body if sum(fn(i) for i in f)>=len(f)-1]
make_prim('shirt',sel(in_shirt),offset=0.0055,sm=2)
make_prim('shorts',sel(in_shorts),offset=0.008,sm=2)
make_prim('shoes',sel(in_shoe),offset=0.014,sm=14)
# wlosy ze skory glowy
ey=(eyeL[1]+eyeR[1])/2
def in_scalp(v):
    if dom[v]!=bi['head']: return False
    x,y,z=P[v]; dz=z-headc[2]
    if dz< -0.02: return y>mouth[1]+0.005
    if dz< 0.045: return y>ey+(0.004 if abs(x)>0.05 else 0.04)
    return y>ey+0.052
scalp=[f for f in body if all(in_scalp(i) for i in f)]
if variant=='trener':
    def hn(pos):
        top=np.clip((pos[:,1]-(ey+0.05))/0.06,0,1)
        k=(np.sin(pos[:,0]*310)*np.sin(pos[:,2]*290)+np.sin(pos[:,1]*270+pos[:,0]*150))*0.5
        return 0.004+top*0.024+top*0.009*k
else:
    def hn(pos):
        top=np.clip((pos[:,1]-(ey+0.05))/0.06,0,1); return 0.0025+top*0.008
make_prim('hair',scalp,noise=hn,sm=1)
for e in ('helper-l-eye','helper-r-eye'):
    c=P[vg(e)].mean(0)
    make_prim('eyes',[f for f,g in zip(F,FG) if g==e],region=lambda v,c=c:(5 if P[v][2]>c[2]+0.0085 else 4))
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
    at={'POSITION':add_acc(pr['pos'],5126,'VEC3',34962,True),'NORMAL':add_acc(pr['nor'],5126,'VEC3',34962),'JOINTS_0':add_acc(pr['j'],5123,'VEC4',34962),'WEIGHTS_0':add_acc(pr['w'],5126,'VEC4',34962)}
    if pr['col'] is not None: at['COLOR_0']=add_acc(pr['col'].astype(np.float32),5126,'VEC4',34962)
    primsJ.append({'attributes':at,'indices':add_acc(pr['idx'].reshape(-1),5125,'SCALAR',34963),'material':matidx[pr['name']]})
meshes=[]
for k,pj in enumerate(primsJ):
    meshes.append({'name':prims[k]['name'],'primitives':[pj]})
    nodes.append({'name':prims[k]['name'],'mesh':k,'skin':0})
gl={'asset':{'version':'2.0','generator':'Rozpiska avatar (MakeHuman CC0)'},'scene':0,'scenes':[{'nodes':[0]+list(range(len(order),len(nodes)))}],
    'nodes':nodes,'meshes':meshes,'materials':mats,'skins':[{'joints':list(range(len(order))),'inverseBindMatrices':ibm_a,'skeleton':0}],
    'accessors':acc_,'bufferViews':views,'buffers':[{'byteLength':len(buf)}],
    'extras':{'joints':{b:[float(x) for x in heads[b]] for b in order},'tails':{b:[float(x) for x in tails[b]] for b in order}}}
js=json.dumps(gl,separators=(',',':')).encode()
while len(js)%4: js+=b' '
while len(buf)%4: buf.append(0)
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+bytes(buf)
open(f'/home/claude/avatar/{variant}.glb','wb').write(out)
print(variant,len(out)//1024,'KB','height',round(P[:,1].max()-P[:,1].min(),3),'prims',[(p['name'],len(p['pos'])) for p in prims])
