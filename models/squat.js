function makeAthlete(root,gltf){
 const ex=gltf.parser.json.extras, Jw=k=>new THREE.Vector3().fromArray(ex.joints[k]), Tw=k=>new THREE.Vector3().fromArray(ex.tails[k]);
 const bone={};root.traverse(o=>{if(o.isBone)bone[o.name]=o});
 const rest={};for(const k in bone)rest[k]=bone[k].position.clone();
 const dir=k=>Tw(k).sub(Jw(k)).normalize();
 const L={thigh:Jw('calf_l').distanceTo(Jw('thigh_l')),shin:Jw('foot_l').distanceTo(Jw('calf_l')),ua:Jw('lowerarm_l').distanceTo(Jw('upperarm_l')),fa:Jw('hand_l').distanceTo(Jw('lowerarm_l'))};
 const hipMid=Jw('thigh_l').add(Jw('thigh_r')).multiplyScalar(.5), neck=Jw('neck_01');
 const Lb=neck.y-hipMid.y;
 const qW=new THREE.Quaternion(),tmpV=new THREE.Vector3();
 function setWorld(b,q){b.parent.updateMatrixWorld(true);const pq=b.parent.getWorldQuaternion(new THREE.Quaternion());b.quaternion.copy(pq.invert().multiply(q));b.updateMatrixWorld(true)}
 function aim(b,from,to,restDir){const d=to.clone().sub(from).normalize();setWorld(b,new THREE.Quaternion().setFromUnitVectors(restDir,d))}
 function wpos(b){b.updateMatrixWorld(true);return b.getWorldPosition(new THREE.Vector3())}
 function ik(R,T,a,b,pole){const d0=T.clone().sub(R),dl=Math.min(d0.length(),a+b-1e-4),dn=d0.normalize(),ca=(a*a+dl*dl-b*b)/(2*a*dl),sa=Math.sqrt(Math.max(0,1-ca*ca)),p=pole.clone().sub(dn.clone().multiplyScalar(pole.dot(dn))).normalize();return R.clone().add(dn.clone().multiplyScalar(a*ca)).add(p.multiplyScalar(a*sa))}
 const ank={l:Jw('foot_l'),r:Jw('foot_r')}, midZ=(Jw('foot_l').z+Jw('ball_l').z)/2;
 const Rx=a=>new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),a);
 const HB={};for(const sd of['l','r']){const u=Jw('middle_01_'+sd).sub(Jw('hand_'+sd)),len=u.length();u.normalize();const w=Jw('index_01_'+sd).sub(Jw('pinky_01_'+sd));w.sub(u.clone().multiplyScalar(w.dot(u))).normalize();HB[sd]={u,w,len}}
 const out={bar:new THREE.Vector3(),barQ:new THREE.Quaternion(),lean:0};
 function pose(d){
  for(const k in bone){bone[k].position.copy(rest[k]);bone[k].quaternion.identity()}
  const sh=(2+33*d)*Math.PI/180, th=(1+112*d)*Math.PI/180;
  const A=ank.l, K=new THREE.Vector3(0,A.y+L.shin*Math.cos(sh),A.z+L.shin*Math.sin(sh)), H=new THREE.Vector3(0,K.y+L.thigh*Math.cos(th),K.z-L.thigh*Math.sin(th));
  const s=Math.asin(Math.max(-1,Math.min(1,(midZ+0.02-H.z)/Lb)));out.lean=s;
  bone.pelvis.position.copy(rest.pelvis).add(new THREE.Vector3(0,H.y-hipMid.y,H.z-hipMid.z));
  setWorld(bone.pelvis,Rx(s*.55));
  setWorld(bone.spine_01,Rx(s*.85));setWorld(bone.spine_02,Rx(s));setWorld(bone.spine_03,Rx(s));
  setWorld(bone.neck_01,Rx(s*.55));setWorld(bone.head,Rx(s*.15));
  for(const sd of['l','r']){const sg=sd==='l'?1:-1,hip=wpos(bone['thigh_'+sd]),a=ank[sd].clone();
   const knee=ik(hip,a,L.thigh,L.shin,new THREE.Vector3(sg*(.12+.25*d),0,1));
   aim(bone['thigh_'+sd],hip,knee,dir('thigh_'+sd));aim(bone['calf_'+sd],knee,a,dir('calf_'+sd));setWorld(bone['foot_'+sd],new THREE.Quaternion());}
  const q=Rx(s),sc_=wpos(bone.upperarm_l).add(wpos(bone.upperarm_r)).multiplyScalar(.5);
  out.bar.copy(sc_).add(new THREE.Vector3(0,0.008,-0.08).applyQuaternion(q));out.barQ.copy(q);
  for(const sd of['l','r']){const sg=sd==='l'?1:-1,shd=wpos(bone['upperarm_'+sd]);
   // docelowa orientacja dloni: palce w gore i lekko do tylu, wnetrze dloni do przodu, kciuk do srodka
   const u2=new THREE.Vector3(0,1,-0.25).normalize().applyQuaternion(q),w2=new THREE.Vector3(-sg,0,0);w2.sub(u2.clone().multiplyScalar(w2.dot(u2))).normalize();
   const hb=HB[sd],Mr=new THREE.Matrix4().makeBasis(hb.u,hb.w,hb.u.clone().cross(hb.w)),Mt=new THREE.Matrix4().makeBasis(u2,w2,u2.clone().cross(w2));
   const qh=new THREE.Quaternion().setFromRotationMatrix(Mt.multiply(Mr.clone().transpose()));
   const nF=new THREE.Vector3(0,0,1).applyQuaternion(q);nF.sub(u2.clone().multiplyScalar(nF.dot(u2))).normalize();
   const grip=out.bar.clone().add(new THREE.Vector3(sg*.33,0,0));
   const wrist=grip.clone().sub(u2.clone().multiplyScalar(hb.len*0.8)).sub(nF.clone().multiplyScalar(0.028));
   const el=ik(shd,wrist,L.ua,L.fa,new THREE.Vector3(sg*.2,-1,-.9).applyQuaternion(q));
   aim(bone['upperarm_'+sd],shd,el,dir('upperarm_'+sd));aim(bone['lowerarm_'+sd],el,wrist,dir('lowerarm_'+sd));
   setWorld(bone['hand_'+sd],qh);
   const tDir=u2.clone().multiplyScalar(.8).add(w2.clone().multiplyScalar(.5)).add(nF.clone().multiplyScalar(.25)).normalize();
   const t1=bone['thumb_01_'+sd];if(t1)aim(t1,wpos(t1),wpos(t1).add(tDir),dir('thumb_01_'+sd));
   for(const f of ['index','middle','ring','pinky','thumb'])for(const n of ['01','02','03']){const b=bone[f+'_'+n+'_'+sd];if(!b||(f==='thumb'&&n==='01'))continue;
    const nL=f==='thumb'?nF.clone().applyQuaternion(b.parent.getWorldQuaternion(new THREE.Quaternion()).invert()):nF.clone().applyQuaternion(qh.clone().invert());
    const fd=dir(f+'_'+n+'_'+sd),ax=new THREE.Vector3().crossVectors(fd,nL).normalize();
    const ang=f==='thumb'?.75:(n==='01'?1.15:n==='02'?1.45:1.0);b.quaternion.setFromAxisAngle(ax,ang);b.updateMatrixWorld(true);}}
  root.updateMatrixWorld(true);return out;}
 return {pose};
}
function makeBar(){const g=new THREE.Group(),met=new THREE.MeshStandardMaterial({color:0x9a9a9a,metalness:.85,roughness:.3}),pl=new THREE.MeshStandardMaterial({color:new THREE.Color(0x185fa5).convertSRGBToLinear(),roughness:.45}),pd=new THREE.MeshStandardMaterial({color:new THREE.Color(0x0c447c).convertSRGBToLinear(),roughness:.45});
 const rod=new THREE.Mesh(new THREE.CylinderGeometry(.014,.014,2.2,16),met);rod.rotation.z=Math.PI/2;g.add(rod);
 for(const s of[-1,1]){for(const[x,r,w,m]of[[.8,.225,.05,pl],[.86,.225,.05,pl],[.92,.06,.06,pd]]){const c=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,40),m);c.rotation.z=Math.PI/2;c.position.x=s*x;g.add(c)}}
 g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}
