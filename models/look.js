const LOOKS={
 trener:{skin:0xd9a37f,shirt:0xf2f1ec,shorts:0x23272e,shoes:0xe9e9e9,jacket:0x1b2132,pants:0x1b2132,tie:0x111318,collar:0xf4f4f2,dshoes:0x141518,hair:0x2a1b13,brow:0x2a1b13,stub:0x3a2418,stubA:.75,lips:0xb86e5e},
 zwykly:{skin:0xe0b090,shirt:0x2f5d8a,shorts:0x55595f,shoes:0x30343a,hair:0x4a3222,brow:0x4a3222,stub:0,stubA:0,lips:0xc27b6c}
};
const SUIT=['jacket','pants','tie','collar','dshoes'],SPORT=['shorts','shoes'];
function setOutfit(root,o){root.traverse(m=>{if(!m.isMesh)return;if(m.userData.feet){const a=m.geometry.attributes.color,c=new THREE.Color(o==='suit'?0x1a1b20:(m.userData.shoeC||0xe9e9e9)).convertSRGBToLinear();for(const i of m.userData.feet)a.setXYZ(i,c.r,c.g,c.b);a.needsUpdate=true}const n=m.material.name||m.name;if(SUIT.includes(m.userData.part))m.visible=o==='suit';if(SPORT.includes(m.userData.part))m.visible=o!=='suit'})}
function applyLook(root,L,outfit){
 const C=c=>new THREE.Color(c).convertSRGBToLinear();
 root.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;let m;
  if(n==='skin'){m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55});const reg=o.geometry.attributes.color,arr=new Float32Array(reg.count*3),sk=C(L.skin),br=C(L.brow),lp=C(L.lips),st=C(L.stub||L.skin);
   const dk=C(0x4a2a1e),hc=C(L.hair),ex=o.geometry.attributes.uv2;for(let i=0;i<reg.count;i++){const r=Math.round(reg.getX(i)*16),g=reg.getY(i),b=reg.getZ(i),bw=reg.itemSize>3?reg.getW(i):0,lip=ex?ex.getX(i):0,hr=ex?ex.getY(i):0;let c=sk.clone();if(r===6){c=C(L.shoes);(o.userData.feet=o.userData.feet||[]).push(i);o.userData.shoeC=L.shoes}else{if(lip>0)c.lerp(lp,lip*.55);if(g>0&&L.stubA)c.lerp(st,Math.min(1,g*L.stubA));if(hr>0)c.lerp(hc,hr*.92);if(bw>0)c.lerp(br,Math.min(1,bw*1.15));if(b>0)c.lerp(dk,b*.6)}arr.set([c.r,c.g,c.b],i*3)}
   o.geometry.setAttribute('color',new THREE.BufferAttribute(arr,3));}
  else if(n==='eyes'){m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.2});const reg=o.geometry.attributes.color,arr=new Float32Array(reg.count*3);for(let i=0;i<reg.count;i++){const r=Math.round(reg.getX(i)*16),c=C(r===7?0x0d0907:r===5?(L.iris||0x4a3221):0xf2eee8);if(r===5)c.multiplyScalar(1-reg.getZ(i));arr.set([c.r,c.g,c.b],i*3)}o.geometry.setAttribute('color',new THREE.BufferAttribute(arr,3));}
  else m=new THREE.MeshStandardMaterial({color:C(n==='teeth'?0xece6da:n==='mouthin'?0x3a1612:L[n]),roughness:n==='hair'?.95:n==='shoes'?.5:n==='dshoes'?.3:n==='teeth'?.3:n==='jacket'||n==='pants'?.7:.85});
  o.userData.part=n;m.name=n;m.skinning=!!o.isSkinnedMesh;o.material=m;o.castShadow=true;o.frustumCulled=false;});
 setOutfit(root,outfit||'sport');
}
