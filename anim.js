/* Gryf – animacje ćwiczeń (three.js r128 + modele MakeHuman CC0) */
(function () {
"use strict";
const T3 = THREE, DEG = Math.PI / 180;
const V = (x = 0, y = 0, z = 0) => new T3.Vector3(x, y, z);
const toV = a => a instanceof T3.Vector3 ? a.clone() : V(a[0], a[1], a[2]);
const Q = () => new T3.Quaternion();
const qa = (ax, d) => Q().setFromAxisAngle(ax, d * DEG);
const Rx = d => qa(V(1, 0, 0), d), Ry = d => qa(V(0, 1, 0), d), Rz = d => qa(V(0, 0, 1), d);
const qm = (...qs) => qs.reduce((a, b) => a.clone().multiply(b));
const L = (a, b, t) => a + (b - a) * t;
const LV = (a, b, t) => toV(a).lerp(toV(b), t);
const sm = x => x * x * (3 - 2 * x);
const C = c => new T3.Color(c).convertSRGBToLinear();

/* ---------- wygląd ---------- */
const LOOKS = {
  trener: { skin: 0xd9a37f, shirt: 0xf2f1ec, shorts: 0x23272e, shoes: 0xe9e9e9, hair: 0x2a1b13, brow: 0x2a1b13, stub: 0x3a2418, stubA: .75, lips: 0xb86e5e },
  zwykly: { skin: 0xe0b090, shirt: 0x2f5d8a, shorts: 0x55595f, shoes: 0x30343a, hair: 0x4a3222, brow: 0x4a3222, stub: 0, stubA: 0, lips: 0xc27b6c }
};
function applyLook(root, Lk) {
  root.traverse(o => {
    if (!o.isMesh) return; const n = o.material.name; let m;
    if (n === "skin") {
      m = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .55 });
      const reg = o.geometry.attributes.color, arr = new Float32Array(reg.count * 3), sk = C(Lk.skin), br = C(Lk.brow), lp = C(Lk.lips), st = C(Lk.stub || Lk.skin), dk = C(0x4a2a1e), hc = C(Lk.hair), ex = o.geometry.attributes.uv2;
      for (let i = 0; i < reg.count; i++) {
        const r = Math.round(reg.getX(i) * 16), g = reg.getY(i), b = reg.getZ(i), bw = reg.itemSize > 3 ? reg.getW(i) : 0, lip = ex ? ex.getX(i) : 0, hr = ex ? ex.getY(i) : 0;
        let c = sk.clone();
        if (r === 6) c = C(Lk.shoes);
        else { if (lip > 0) c.lerp(lp, lip * .55); if (g > 0 && Lk.stubA) c.lerp(st, Math.min(1, g * Lk.stubA)); if (hr > 0) c.lerp(hc, hr * .92); if (bw > 0) c.lerp(br, Math.min(1, bw * 1.15)); if (b > 0) c.lerp(dk, b * .6); }
        arr.set([c.r, c.g, c.b], i * 3);
      }
      o.geometry.setAttribute("color", new T3.BufferAttribute(arr, 3));
    } else if (n === "eyes") {
      m = new T3.MeshStandardMaterial({ vertexColors: true, roughness: .2 });
      const reg = o.geometry.attributes.color, arr = new Float32Array(reg.count * 3);
      for (let i = 0; i < reg.count; i++) { const r = Math.round(reg.getX(i) * 16), c = C(r === 7 ? 0x0d0907 : r === 5 ? 0x4a3221 : 0xf2eee8); if (r === 5) c.multiplyScalar(1 - reg.getZ(i)); arr.set([c.r, c.g, c.b], i * 3); }
      o.geometry.setAttribute("color", new T3.BufferAttribute(arr, 3));
    } else {
      const col = n === "teeth" ? 0xece6da : n === "mouthin" ? 0x3a1612 : (Lk[n] != null ? Lk[n] : 0x888888);
      m = new T3.MeshStandardMaterial({ color: C(col), roughness: n === "hair" ? .95 : n === "shoes" ? .5 : n === "teeth" ? .3 : .85 });
      if (["shirt", "shorts"].includes(n)) { const cnt = o.geometry.attributes.position.count, arr = new Float32Array(cnt * 3), c = m.color.clone(); for (let i = 0; i < cnt; i++) arr.set([c.r, c.g, c.b], i * 3); o.geometry.setAttribute("color", new T3.BufferAttribute(arr, 3)); m.color.set(0xffffff); m.vertexColors = true; }
    }
    o.userData.part = n; m.name = n; m.skinning = !!o.isSkinnedMesh; o.material = m; o.castShadow = true; o.frustumCulled = false;
  });
}

/* ---------- mięśnie (podświetlenie) ---------- */
const MUS = {
  quads: [["thigh", "f"]], hams: [["thigh", "b"]], glutes: [["pelvis", "b"]], adductors: [["thigh", "m"]], calves: [["calf", "b"]],
  chest: [["spine_03", "f"]], delts: [["upperarm", "p"], ["clavicle", "*"]], reardelts: [["upperarm", "pb"]], triceps: [["upperarm", "b"]], biceps: [["upperarm", "f"]],
  lats: [["spine_02", "bl"], ["spine_03", "bl"]], traps: [["spine_03", "bu"], ["neck_01", "b"], ["clavicle", "*"]], lowback: [["spine_01", "b"], ["spine_02", "bc"]],
  abs: [["spine_01", "f"], ["spine_02", "f"], ["pelvis", "fu"]], obliques: [["spine_01", "l"], ["spine_02", "l"]], forearms: [["lowerarm", "*"]]
};
const MUSPL = { quads: "czworogłowe uda", hams: "tył uda", glutes: "pośladki", adductors: "przywodziciele", calves: "łydki", chest: "klatka", delts: "barki", reardelts: "tył barków", triceps: "triceps", biceps: "biceps", lats: "najszersze grzbietu", traps: "czworoboczne", lowback: "prostowniki grzbietu", abs: "brzuch", obliques: "skośne brzucha", forearms: "przedramiona" };
const HLCOL = C(0xEF9F27);
function muscleWeights(mesh, rig, list) {
  const g = mesh.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position, bn = mesh.skeleton.bones.map(b => b.name), f = new Float32Array(si.count);
  if (!si) return f;
  const rules = [];
  list.forEach(k => (MUS[k] || []).forEach(([b, flt]) => ["", "_l", "_r"].forEach(s => { if (rig.J[b + s]) rules.push([b + s, flt]); })));
  const ruleBy = {}; rules.forEach(([b, flt]) => (ruleBy[b] = ruleBy[b] || []).push(flt));
  const IX = [si.getX.bind(si), si.getY.bind(si), si.getZ.bind(si), si.getW.bind(si)], WX = [sw.getX.bind(sw), sw.getY.bind(sw), sw.getZ.bind(sw), sw.getW.bind(sw)];
  const p = V(), h = V(), tl = V(), c = V(), d = V();
  for (let i = 0; i < si.count; i++) {
    let s = 0; p.fromBufferAttribute(pos, i);
    for (let k = 0; k < 4; k++) {
      const w = WX[k](i); if (w < .05) continue; const nm = bn[IX[k](i)], fl = ruleBy[nm]; if (!fl) continue;
      h.copy(rig.J[nm]); tl.copy(rig.T[nm]); const ab = tl.clone().sub(h), u = Math.max(0, Math.min(1, p.clone().sub(h).dot(ab) / ab.lengthSq()));
      c.copy(h).addScaledVector(ab, u); d.copy(p).sub(c);
      const side = Math.sign(h.x || 1e-9);
      if (fl.some(x => x === "*" || (x === "f" && d.z > .004) || (x === "b" && d.z < -.004) || (x === "p" && u < .45) || (x === "pb" && u < .5 && d.z < -.002) || (x === "bl" && d.z < -.01 && Math.abs(p.x) > .055) || (x === "bu" && d.z < -.005 && u > .45) || (x === "bc" && d.z < -.01 && Math.abs(p.x) < .06) || (x === "l" && Math.abs(p.x) > .085) || (x === "m" && d.x * side < -.01) || (x === "fu" && d.z > .02 && p.y > h.y + .03))) s += w;
    }
    f[i] = Math.min(1, s * 1.2);
  }
  return f;
}

/* ---------- szkielet i pozy ---------- */
function makeRig(root, gltf) {
  const ex = gltf.parser.json.extras, J = {}, Tl = {};
  for (const k in ex.joints) { J[k] = toV(ex.joints[k]); Tl[k] = toV(ex.tails[k]); }
  const bone = {}; root.traverse(o => { if (o.isBone) bone[o.name] = o; });
  const rest = {}; for (const k in bone) rest[k] = bone[k].position.clone();
  const dir = k => Tl[k].clone().sub(J[k]).normalize();
  const mid = (a, b) => a.clone().add(b).multiplyScalar(.5);
  const B = {
    Lt: J.calf_l.distanceTo(J.thigh_l), Ls: J.foot_l.distanceTo(J.calf_l), Lua: J.lowerarm_l.distanceTo(J.upperarm_l), Lfa: J.hand_l.distanceTo(J.lowerarm_l),
    Lh: J.middle_01_l.distanceTo(J.hand_l), hipY: mid(J.thigh_l, J.thigh_r).y, hipX: J.thigh_l.x, ankY: J.foot_l.y, ankZ: J.foot_l.z, shY: J.upperarm_l.y, shX: J.upperarm_l.x,
    footVec: J.ball_l.clone().sub(J.foot_l), midZ: (J.foot_l.z + J.ball_l.z) / 2, ballY: J.ball_l.y,
    shOff: mid(J.upperarm_l, J.upperarm_r).sub(mid(J.thigh_l, J.thigh_r))
  };
  B.R = B.Lua + B.Lfa + .8 * B.Lh; B.headY = J.head.y; B.Rw = B.Lua + B.Lfa; B.Lleg = B.Lt + B.Ls; B.Lsh = B.shOff.length(); B.shAnk = B.Lsh + B.Lleg;
  const RAD = { thigh_l: new Array(12).fill(.06), calf_l: new Array(12).fill(.05) };
  root.traverse(o => { if (!o.isSkinnedMesh || !["skin", "shorts"].includes(o.userData.part)) return;
    const g = o.geometry, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, pos = g.attributes.position, bn = o.skeleton.bones.map(b => b.name), p = V();
    for (let i = 0; i < pos.count; i++) { let bb = null, bw = 0; for (let k = 0; k < 4; k++) { const w = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)][k], ix = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)][k]; if (w > bw) { bw = w; bb = bn[ix]; } }
      if (!RAD[bb] || bw < .5) continue; p.fromBufferAttribute(pos, i); const h = J[bb], ab = Tl[bb].clone().sub(h), u = p.clone().sub(h).dot(ab) / ab.lengthSq(); if (u < 0 || u > 1) continue;
      const c = h.clone().addScaledVector(ab, u); if (Math.abs(p.x - c.x) > .045) continue; const bin = Math.min(11, Math.floor(u * 12)); RAD[bb][bin] = Math.max(RAD[bb][bin], p.z - c.z); } });
  const HEADP = []; let headTop = 0;
  root.traverse(o => { if (!o.isMesh) return; const part = o.userData.part; if (!["skin", "hair"].includes(part)) return;
    const pos = o.geometry.attributes.position, p = V();
    if (!o.isSkinnedMesh) { for (let i = 0; i < pos.count; i += 4) { p.fromBufferAttribute(pos, i); HEADP.push(p.clone()); headTop = Math.max(headTop, p.y + J.head.y); } return; }
    const si = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, bn = o.skeleton.bones.map(b => b.name);
    for (let i = 0; i < pos.count; i += 2) { const ws = [sw.getX(i), sw.getY(i), sw.getZ(i), sw.getW(i)], ix = [si.getX(i), si.getY(i), si.getZ(i), si.getW(i)]; let hw = 0; for (let k = 0; k < 4; k++) if (bn[ix[k]] === "head" || bn[ix[k]] === "neck_01") hw += ws[k];
      if (hw < .6) continue; p.fromBufferAttribute(pos, i); HEADP.push(p.clone().sub(J.head)); headTop = Math.max(headTop, p.y); } });
  function headFrontZ(y, band = .03) { const hb = bone.head; hb.updateMatrixWorld(true); const hq = hb.getWorldQuaternion(Q()), hp = hb.getWorldPosition(V()); let z = -9; const q = V();
    for (const p of HEADP) { q.copy(p).applyQuaternion(hq).add(hp); if (Math.abs(q.y - y) < band && Math.abs(q.x) < .09) z = Math.max(z, q.z); } return z; }
  function headBackZ(y, band = .03) { const hb = bone.head; hb.updateMatrixWorld(true); const hq = hb.getWorldQuaternion(Q()), hp = hb.getWorldPosition(V()); let z = 9; const q = V();
    for (const p of HEADP) { q.copy(p).applyQuaternion(hq).add(hp); if (Math.abs(q.y - y) < band && Math.abs(q.x) < .1) z = Math.min(z, q.z); } return z; }
  function frontZ(S, y) { let z = -9;
    for (const sd of ["l", "r"]) { if (!S.knee[sd]) continue; for (const [a, b, bn] of [[S.hip[sd], S.knee[sd], "thigh_l"], [S.knee[sd], S.ank[sd], "calf_l"]]) {
      const d = b.clone().sub(a), dn = d.clone().normalize(), n = V(0, dn.z, -dn.y).normalize();
      for (let i = 0; i <= 24; i++) { const u = i / 24, r = RAD[bn][Math.min(11, Math.floor(u * 12))], q = a.clone().addScaledVector(d, u).addScaledVector(n, r); if (Math.abs(q.y - y) < .035) z = Math.max(z, q.z); } } }
    return z; }
  const HB = {}; for (const sd of ["l", "r"]) { const u = J["middle_01_" + sd].clone().sub(J["hand_" + sd]), len = u.length(); u.normalize(); const w = J["index_01_" + sd].clone().sub(J["pinky_01_" + sd]); w.sub(u.clone().multiplyScalar(w.dot(u))).normalize(); HB[sd] = { u, w, len }; }

  function setWorld(b, q) { b.parent.updateMatrixWorld(true); const pq = b.parent.getWorldQuaternion(Q()); b.quaternion.copy(pq.invert().multiply(q)); b.updateMatrixWorld(true); }
  function aim(b, from, to, rd) { const d = to.clone().sub(from); if (d.lengthSq() < 1e-10) return; setWorld(b, Q().setFromUnitVectors(rd, d.normalize())); }
  function wpos(b) { b.updateMatrixWorld(true); return b.getWorldPosition(V()); }
  function ik(Rt, Tg, a, b, pole) {
    const d0 = Tg.clone().sub(Rt), dl = Math.min(Math.max(d0.length(), Math.abs(a - b) + 1e-4), a + b - 1e-4), dn = d0.normalize(), ca = (a * a + dl * dl - b * b) / (2 * a * dl), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    let p = pole.clone().sub(dn.clone().multiplyScalar(pole.dot(dn))); if (p.lengthSq() < 1e-8) p = V(0, 0, 1); p.normalize();
    return Rt.clone().add(dn.clone().multiplyScalar(a * ca)).add(p.multiplyScalar(a * sa));
  }
  const CURL = { bar: [1.15, 1.45, 1.0, .75], cup: [.55, .7, .5, .35], flat: [.04, .04, .03, .08], open: [.3, .35, .25, .25], fist: [1.45, 1.6, 1.2, .9] };
  function handPose(sd, u, w, type) {
    const sg = sd === "l" ? 1 : -1;
    w = w.clone().sub(u.clone().multiplyScalar(w.dot(u))).normalize();
    const hb = HB[sd], Mr = new T3.Matrix4().makeBasis(hb.u, hb.w, hb.u.clone().cross(hb.w)), Mt = new T3.Matrix4().makeBasis(u, w, u.clone().cross(w));
    const qh = Q().setFromRotationMatrix(Mt.multiply(Mr.clone().transpose()));
    setWorld(bone["hand_" + sd], qh);
    const palm = u.clone().cross(w).multiplyScalar(sg), cu = CURL[type] || CURL.open;
    const tDir = type === "flat" ? u.clone().multiplyScalar(.45).add(w.clone().multiplyScalar(.9)) : u.clone().multiplyScalar(.8).add(w.clone().multiplyScalar(.5)).add(palm.clone().multiplyScalar(.25));
    const t1 = bone["thumb_01_" + sd]; if (t1) aim(t1, wpos(t1), wpos(t1).add(tDir.normalize()), dir("thumb_01_" + sd));
    const nH = palm.clone().applyQuaternion(qh.clone().invert());
    for (const f of ["index", "middle", "ring", "pinky", "thumb"]) for (const n of ["01", "02", "03"]) {
      const b = bone[f + "_" + n + "_" + sd]; if (!b || (f === "thumb" && n === "01")) continue;
      const nL = f === "thumb" ? palm.clone().applyQuaternion(b.parent.getWorldQuaternion(Q()).invert()) : nH;
      const ax = V().crossVectors(dir(f + "_" + n + "_" + sd), nL).normalize();
      b.quaternion.setFromAxisAngle(ax, f === "thumb" ? cu[3] : cu[n === "01" ? 0 : n === "02" ? 1 : 2]); b.updateMatrixWorld(true);
    }
    return palm;
  }
  const tok = (S, sd, w) => { const sg = sd === "l" ? 1 : -1; if (w === "med") return S.side.clone().multiplyScalar(-sg); if (w === "lat") return S.side.clone().multiplyScalar(sg); if (w === "fwd") return S.fwd.clone(); if (w === "up") return S.up.clone(); if (w === "wup") return V(0, 1, 0); if (w === "wfwd") return V(0, 0, 1); return toV(w); };

  function pose(sp) {
    for (const k in bone) { bone[k].position.copy(rest[k]); bone[k].quaternion.identity(); }
    const Y = Ry(sp.yaw || 0), pp = sp.pelvis || {}, tp = sp.torso || {};
    const P = qm(Y, Rx(pp.pitch || 0), Rz(pp.roll || 0), Ry(pp.twist || 0));
    const Tq = qm(Y, Rx(tp.pitch != null ? tp.pitch : (pp.pitch || 0)), Rz(tp.roll || 0), Ry(tp.twist != null ? tp.twist : (pp.twist || 0)));
    setWorld(bone.pelvis, P);
    const hipMid = () => mid(wpos(bone.thigh_l), wpos(bone.thigh_r));
    const an = sp.anchor || { hip: [0, B.hipY, J.thigh_l.z] };
    if (an.hip) { bone.pelvis.position.add(toV(an.hip).sub(hipMid())); bone.pelvis.updateMatrixWorld(true); }
    setWorld(bone.spine_01, P.clone().slerp(Tq, .4)); setWorld(bone.spine_02, P.clone().slerp(Tq, .75)); setWorld(bone.spine_03, Tq);
    const hd = sp.head || 0; setWorld(bone.neck_01, qm(Tq, Rx(hd * .5))); setWorld(bone.head, qm(Tq, Rx(hd)));
    if (sp.shrug) for (const sd of ["l", "r"]) { const c = bone["clavicle_" + sd]; if (!c) continue; const f = V(0, 0, 1).applyQuaternion(Tq); setWorld(c, qm(Q().setFromAxisAngle(f, (sd === "l" ? 1 : -1) * sp.shrug * DEG), c.getWorldQuaternion(Q()))); }
    if (an.shoulder) { const sm_ = mid(wpos(bone.upperarm_l), wpos(bone.upperarm_r)); bone.pelvis.position.add(toV(an.shoulder).sub(sm_)); bone.pelvis.updateMatrixWorld(true); }
    root.updateMatrixWorld(true);
    const S = { B, P, T: Tq, up: V(0, 1, 0).applyQuaternion(Tq), fwd: V(0, 0, 1).applyQuaternion(Tq), side: V(1, 0, 0).applyQuaternion(Tq), pUp: V(0, 1, 0).applyQuaternion(P), pFwd: V(0, 0, 1).applyQuaternion(P),
      sh: { l: wpos(bone.upperarm_l), r: wpos(bone.upperarm_r) }, hip: { l: wpos(bone.thigh_l), r: wpos(bone.thigh_r) }, grip: {}, palm: {}, ank: {}, knee: {} };
    S.frontZ = y => frontZ(S, y); S.headFrontZ = headFrontZ; S.headBackZ = headBackZ;
    S.shMid = mid(S.sh.l, S.sh.r); S.hipMid = mid(S.hip.l, S.hip.r);
    /* nogi */
    const legs = typeof sp.legs === "function" ? sp.legs(S) : (sp.legs || {});
    for (const sd of ["l", "r"]) {
      const sg = sd === "l" ? 1 : -1, ls = legs[sd]; if (!ls) continue;
      const hip = S.hip[sd]; let K, A;
      if (ls.flex != null) {
        const base = qm(P, Rz(sg * (ls.abd || 0)), Rx(-ls.flex));
        K = hip.clone().add(V(0, -1, 0).applyQuaternion(base).multiplyScalar(B.Lt));
        A = K.clone().add(V(0, -1, 0).applyQuaternion(qm(base, Rx(ls.knee || 0))).multiplyScalar(B.Ls));
      } else {
        if (ls.ball) { const a = ls.fp || 0; A = toV(ls.ball).sub(B.footVec.clone().applyQuaternion(qm(Y, Rx(a)))); }
        else A = toV(ls.ankle);
        K = ik(hip, A, B.Lt, B.Ls, toV(ls.pole || [sg * .15, 0, 1]));
      }
      aim(bone["thigh_" + sd], hip, K, dir("thigh_" + sd)); aim(bone["calf_" + sd], K, A, dir("calf_" + sd));
      if (ls.fr != null || ls.flex != null) { bone["foot_" + sd].quaternion.copy(Rx(ls.fr || 0)); bone["foot_" + sd].updateMatrixWorld(true); }
      else setWorld(bone["foot_" + sd], qm(Y, Rx(ls.fp || 0), Ry(sg * (ls.toe || 0))));
      S.ank[sd] = wpos(bone["foot_" + sd]); S.knee[sd] = K.clone();
    }
    /* ręce */
    const arms = typeof sp.arms === "function" ? sp.arms(S) : (sp.arms || {});
    for (const sd of ["l", "r"]) {
      const sg = sd === "l" ? 1 : -1, as = arms[sd]; if (!as) continue;
      const shd = wpos(bone["upperarm_" + sd]); const type = as.hand || "bar";
      if (as.flex != null) {
        const M0 = qm(Tq, Rz(sg * (as.abd || 0)), Rx(-as.flex), Ry(sg * (as.rot || 0))), M1 = qm(M0, Rx(-(as.elbow || 0)));
        const El = shd.clone().add(V(0, -1, 0).applyQuaternion(M0).multiplyScalar(B.Lua)), Wr = El.clone().add(V(0, -1, 0).applyQuaternion(M1).multiplyScalar(B.Lfa));
        aim(bone["upperarm_" + sd], shd, El, dir("upperarm_" + sd)); aim(bone["lowerarm_" + sd], El, Wr, dir("lowerarm_" + sd));
        const u = as.u ? tok(S, sd, as.u) : V(0, -1, 0).applyQuaternion(M1).normalize();
        const w = as.w ? tok(S, sd, as.w) : V(sg, 0, 0).applyQuaternion(M1).applyAxisAngle(u, sg * (as.pr || 0) * DEG);
        const palm = handPose(sd, u, w, type);
        S.palm[sd] = palm; S.grip[sd] = Wr.clone().add(u.clone().multiplyScalar(HB[sd].len * .8)).add(palm.clone().multiplyScalar(.028));
        S.wvec = S.wvec || {}; S.wvec[sd] = w.clone().sub(u.clone().multiplyScalar(w.dot(u))).normalize();
      } else {
        const G = toV(as.grip), pole = toV(as.pole || [sg, -1, -.3]);
        let u = as.u && as.u !== "auto" ? tok(S, sd, as.u).normalize() : G.clone().sub(shd).normalize();
        const w0 = tok(S, sd, as.w || "med");
        let Wr, El, palm;
        for (let it = 0; it < 3; it++) {
          const w = w0.clone().sub(u.clone().multiplyScalar(w0.dot(u))).normalize(); palm = u.clone().cross(w).multiplyScalar(sg);
          Wr = type === "flat" ? G.clone().sub(u.clone().multiplyScalar(HB[sd].len * .45)).sub(palm.clone().multiplyScalar(.022)) : G.clone().sub(u.clone().multiplyScalar(HB[sd].len * (type === "cup" ? .5 : .8))).sub(palm.clone().multiplyScalar(type === "cup" ? .02 : .028));
          El = ik(shd, Wr, B.Lua, B.Lfa, pole);
          if (!(as.u && as.u !== "auto")) u = Wr.clone().sub(El).normalize(); else break;
        }
        aim(bone["upperarm_" + sd], shd, El, dir("upperarm_" + sd)); aim(bone["lowerarm_" + sd], El, Wr, dir("lowerarm_" + sd));
        palm = handPose(sd, u, w0, type); S.palm[sd] = palm; S.grip[sd] = G;
        S.wvec = S.wvec || {}; S.wvec[sd] = w0.clone().sub(u.clone().multiplyScalar(w0.dot(u))).normalize();
      }
    }
    root.updateMatrixWorld(true);
    return S;
  }
  B.headTop = headTop; return { pose, B, J, T: Tl, bone };
}

/* ---------- sprzęt ---------- */
const MAT = {};
function mats() {
  if (MAT.steel) return MAT;
  MAT.steel = new T3.MeshStandardMaterial({ color: 0x9a9a9a, metalness: .85, roughness: .3 });
  MAT.dark = new T3.MeshStandardMaterial({ color: C(0x2b2f36), metalness: .4, roughness: .5 });
  MAT.plate = new T3.MeshStandardMaterial({ color: C(0x185fa5), roughness: .45 });
  MAT.plate2 = new T3.MeshStandardMaterial({ color: C(0x0c447c), roughness: .45 });
  MAT.pad = new T3.MeshStandardMaterial({ color: C(0x1d2026), roughness: .7 });
  MAT.frame = new T3.MeshStandardMaterial({ color: C(0x4d5560), metalness: .5, roughness: .45 });
  MAT.iron = new T3.MeshStandardMaterial({ color: C(0x23262b), metalness: .3, roughness: .55 });
  MAT.cable = new T3.MeshStandardMaterial({ color: C(0x111111), roughness: .6 });
  MAT.mat = new T3.MeshStandardMaterial({ color: C(0x3b6e8f), roughness: .9 });
  return MAT;
}
const cyl = (r, l, m, seg = 24) => { const o = new T3.Mesh(new T3.CylinderGeometry(r, r, l, seg), m); return o; };
const box = (x, y, z, m) => new T3.Mesh(new T3.BoxGeometry(x, y, z), m);
function makeProp(p) {
  const M = mats(), g = new T3.Group();
  switch (p.type) {
    case "bar": { const len = p.len || 2.2, rod = cyl(.014, len, M.steel, 16); rod.rotation.z = Math.PI / 2; g.add(rod);
      if (!p.empty) for (const s of [-1, 1]) for (const [x, r, w, m] of [[.8, .225, .05, M.plate], [.86, .225, .05, M.plate], [.92, .06, .06, M.plate2]]) { const c = cyl(r, w, m, 40); c.rotation.z = Math.PI / 2; c.position.x = s * x * len / 2.2; g.add(c); }
      break; }
    case "db": { const h = cyl(.016, .16, M.steel, 12); h.rotation.z = Math.PI / 2; g.add(h); const r = p.r || .085;
      for (const s of [-1, 1]) { const c = cyl(r, .05, M.iron, 6); c.rotation.z = Math.PI / 2; c.position.x = s * .105; g.add(c); } break; }
    case "kb": { const b = new T3.Mesh(new T3.SphereGeometry(.11, 24, 16), M.iron); b.position.y = -.15; g.add(b); const h = new T3.Mesh(new T3.TorusGeometry(.065, .014, 8, 24, Math.PI), M.iron); h.position.y = -.07; g.add(h);
      const h2 = cyl(.014, .13, M.iron, 10); h2.rotation.z = Math.PI / 2; h2.position.y = 0; g.add(h2); break; }
    case "bench": { const ax = p.dir || "z", len = p.len || 1.2, wd = p.wid || .3, h = p.h || .44;
      const top = ax === "z" ? box(wd, .07, len, M.pad) : box(len, .07, wd, M.pad); top.position.y = -.035; g.add(top);
      for (const s of [-1, 1]) { const lg = ax === "z" ? box(wd * .7, h - .07, .06, M.frame) : box(.06, h - .07, wd * .7, M.frame); lg.position.y = -.07 - (h - .07) / 2; if (ax === "z") lg.position.z = s * (len / 2 - .12); else lg.position.x = s * (len / 2 - .12); g.add(lg); }
      break; }
    case "box": { const b = box(p.s[0], p.s[1], p.s[2], M[p.m || "pad"]); g.add(b); break; }
    case "cyl": { const c = cyl(p.r, p.l, M[p.m || "pad"], 20); g.add(c); break; }
    case "line": { const c = cyl(.006, 1, M.cable, 8); c.position.y = .5; g.add(c); break; }
    case "rod": { const c = cyl(p.r || .02, 1, M[p.m || "frame"], 12); c.position.y = .5; g.add(c); break; }
    case "pullup": { const w = p.w || 1.4, y = p.y; const b = cyl(.016, w, M.steel, 16); b.rotation.z = Math.PI / 2; b.position.y = y; g.add(b);
      for (const s of [-1, 1]) { const po = box(.07, y + .1, .07, M.frame); po.position.set(s * (w / 2 + .03), (y + .1) / 2, 0); g.add(po); } break; }
    case "column": { const h = p.h || 2.2; const po = box(.12, h, .12, M.frame); po.position.y = h / 2; g.add(po); const st = box(.24, .5, .14, M.iron); st.position.set(0, .35, -.02); g.add(st);
      const pu = cyl(.04, .03, M.dark, 16); pu.rotation.z = Math.PI / 2; pu.position.set(0, p.py, p.pz || .08); g.add(pu);
      if (p.arm) { const bm = box(.08, .08, Math.abs(p.pz) + .06, M.frame); bm.position.set(0, h - .04, p.pz / 2); g.add(bm); } break; }
    case "dip": { for (const s of [-1, 1]) { const b = cyl(.02, .7, M.steel, 12); b.rotation.x = Math.PI / 2; b.position.set(s * p.x, p.y, p.z || .1); g.add(b);
        for (const e of [-1, 1]) { const po = box(.05, p.y, .05, M.frame); po.position.set(s * (p.x + .03), p.y / 2, (p.z || .1) + e * .3); g.add(po); } } break; }
    case "mat": { const m = box(p.s[0], .012, p.s[1], M.mat); m.position.y = .006; g.add(m); break; }
  }
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}
function updateProp(o, p) {
  if (p.type === "line" || p.type === "rod") { const a = toV(p.a), b = toV(p.b), d = b.clone().sub(a); o.position.copy(a); o.quaternion.setFromUnitVectors(V(0, 1, 0), d.clone().normalize()); o.scale.set(1, d.length(), 1); return; }
  if (p.c) o.position.copy(toV(p.c));
  if (p.axis) o.quaternion.setFromUnitVectors(p.type === "cyl" ? V(0, 1, 0) : V(1, 0, 0), toV(p.axis).normalize());
  else if (p.down) o.quaternion.setFromUnitVectors(V(0, -1, 0), toV(p.down).normalize());
  else if (p.q) o.quaternion.copy(p.q);
  else if (p.rx != null) o.quaternion.copy(Rx(p.rx));
}

/* ---------- ćwiczenia ---------- */
const flatLegs = (x, z, pole) => ({ l: { ankle: [x, .072, z], pole: pole || [.15, 0, 1] }, r: { ankle: [-x, .072, z], pole: pole ? [-pole[0], pole[1], pole[2]] : [-.15, 0, 1] } });
const both = f => ({ l: f("l", 1), r: f("r", -1) });
const hang = (S, sd, x, z, k = .975) => { const s = S.sh[sd], R = S.B.R * k, dx = x - s.x, dz = z - s.z; return V(x, s.y - Math.sqrt(Math.max(.0025, R * R - dx * dx - dz * dz)), z); };
const reachUp = (S, sd, x, z, k = .965) => { const s = S.sh[sd], R = S.B.R * k, dx = x - s.x, dz = z - s.z; return V(x, s.y + Math.sqrt(Math.max(.0025, R * R - dx * dx - dz * dz)), z); };
function squatHip(B, d, ax) { const sh = (2 + 33 * d) * DEG, th = (1 + 112 * d) * DEG, A = V(ax, B.ankY, B.ankZ), K = V(0, A.y + B.Ls * Math.cos(sh), A.z + B.Ls * Math.sin(sh)); return V(0, K.y + B.Lt * Math.cos(th), K.z - B.Lt * Math.sin(th)); }
const lean = (B, H, zT, len) => Math.asin(Math.max(-1, Math.min(1, (zT - H.z) / (len || .571)))) / DEG;
const STAND = B => ({ hip: [0, B.hipY - .004, B.ankZ - .02] });
const hangArmsDB = (S, pr = 90) => both((sd, sg) => ({ flex: 3, abd: 7, elbow: 8, pr, hand: "bar" }));
const dbsAtGrips = S => ["l", "r"].filter(sd => S.grip[sd]).map(sd => ({ id: "db" + sd, type: "db", c: S.grip[sd], axis: S.wvec[sd] }));

const SEAT = (tilt = -6, z = -.2) => [{ id: "seat", type: "box", s: [.46, .1, .48], c: [0, .47, .1] }, { id: "sfr", type: "box", m: "frame", s: [.1, .42, .1], c: [0, .21, .08] }, { id: "back", type: "box", s: [.46, .78, .1], c: [0, .9, z], rx: tilt }];
const SEATED = B => ({ hip: [0, .6, 0] });
const seatLegs = B => both((sd, sg) => ({ ankle: [sg * .17, B.ankY, .44], pole: [sg * .15, .3, 1] }));
const sideHandles = both((sd, sg) => ({ grip: [sg * .3, .58, .06], u: [0, -.3, 1], w: "wup", pole: [sg, -.5, -.5] }));
const EX = {
  "Przysiad ze sztangą": { mus: ["quads", "glutes", "adductors"], ph: ["w dół", "w górę"], dur: [2, 1.2], pose: (d, B) => {
    const H = squatHip(B, d, .196), s = lean(B, H, B.midZ + .02);
    return { anchor: { hip: H }, pelvis: { pitch: s * .55 }, torso: { pitch: s }, head: -s * .3,
      legs: both((sd, sg) => ({ ankle: [sg * .196, B.ankY, B.ankZ], pole: [sg * (.12 + .25 * d), 0, 1] })),
      arms: S => { const q = Rx(s), bar = S.shMid.clone().add(V(0, .008, -.08).applyQuaternion(q)); S.bar = bar; const u = V(0, 1, -.25).normalize().applyQuaternion(q);
        return both((sd, sg) => ({ grip: bar.clone().add(V(sg * .33, 0, 0)), u, w: "med", pole: V(sg * .2, -1, -.9).applyQuaternion(q) })); },
      props: S => [{ id: "bar", type: "bar", c: S.bar }] }; } },
  "Przysiad goblet": { mus: ["quads", "glutes"], ph: ["w dół", "w górę"], dur: [2, 1.2], pose: (d, B) => {
    const H = squatHip(B, d, .17), s = lean(B, H, B.midZ + .02) * .75;
    return { anchor: { hip: H }, pelvis: { pitch: s * .6 }, torso: { pitch: s }, head: -s * .3,
      legs: both((sd, sg) => ({ ankle: [sg * .17, B.ankY, B.ankZ], pole: [sg * (.12 + .25 * d), 0, 1] })),
      arms: S => { const c = S.shMid.clone().add(S.fwd.clone().multiplyScalar(.2)).add(S.up.clone().multiplyScalar(-.2)); S.dbc = c;
        return both((sd, sg) => ({ grip: c.clone().add(S.up.clone().multiplyScalar(.07)).add(S.side.clone().multiplyScalar(sg * .035)), u: S.side.clone().multiplyScalar(-sg * .7).add(S.fwd.clone().multiplyScalar(.3)).add(S.up.clone().multiplyScalar(.2)), w: "fwd", hand: "cup", pole: [sg * .2, -1, .1] })); },
      props: S => [{ id: "db", type: "db", r: .1, c: S.dbc, axis: S.up }] }; } },
  "Martwy ciąg": { mus: ["glutes", "hams", "lowback"], ph: ["w górę", "w dół"], dur: [1.6, 2], pose: (t, B) => {
    const k = sm(t), bz = B.midZ + .04, A = V(0, B.ankY, B.ankZ), yTop = B.shY - B.R * .97, yb = L(.225, yTop, k), gap = .02;
    // goleń tak pochylona, żeby jej przód na wysokości sztangi był za sztangą
    const shMax = 15 * DEG; let sh = shMax;
    if (yb > A.y + .02) sh = Math.min(shMax, Math.max(0, Math.atan((bz - gap - .045 - A.z) / (yb - A.y))));
    sh *= sm(Math.max(0, Math.min(1, (A.y + B.Ls - .03 - yb) / .12)));
    const K = V(0, A.y + B.Ls * Math.cos(sh), A.z + B.Ls * Math.sin(sh));
    // barki nad sztangą, biodro z przecięcia okręgów (udo i tułów)
    const S0 = V(0, yb + B.R * .975, L(bz + .035, A.z + .035, sm(Math.max(0, (k - .45) / .55)))), Lt = B.Lt, Lb = B.Lsh, dv = S0.clone().sub(K), d = Math.min(dv.length(), Lt + Lb - 1e-4);
    const a = (Lt * Lt - Lb * Lb + d * d) / (2 * d), h = Math.sqrt(Math.max(0, Lt * Lt - a * a)), u = dv.clone().normalize(), P2 = K.clone().addScaledVector(u, a);
    const H = P2.clone().add(V(0, u.z, -u.y).multiplyScalar(h)); if (H.z > P2.z) H.copy(P2).add(V(0, -u.z, u.y).multiplyScalar(h));
    const st = S0.clone().sub(H), phi = Math.atan2(st.z, st.y) / DEG - 3;
    return { anchor: { hip: H }, pelvis: { pitch: phi * .9 }, torso: { pitch: phi }, head: -phi * .35,
      legs: both((sd, sg) => ({ ankle: [sg * .13, B.ankY, B.ankZ], pole: [sg * .2, 0, 1] })),
      arms: S => { const z = Math.max(bz, S.frontZ(yb) + .016); S.bar = V(0, yb, z); return both((sd, sg) => ({ grip: [sg * .24, yb, z], w: "med", pole: [sg * .4, 0, -1] })); },
      props: S => [{ id: "bar", type: "bar", c: S.bar }] }; } },
  "Martwy ciąg rumuński": { mus: ["hams", "glutes", "lowback"], ph: ["w dół", "w górę"], dur: [2, 1.4], pose: (t, B) => {
    const k = sm(t), hz = B.ankZ - .02 - .08 * k, K = V(0, B.ankY + B.Ls * Math.cos(2 * DEG * k), B.ankZ + B.Ls * Math.sin(2 * DEG * k)), th = Math.asin(Math.min(1, (K.z - hz) / B.Lt)), H = V(0, K.y + B.Lt * Math.cos(th), hz), phi = 72 * k;
    return { anchor: { hip: H }, pelvis: { pitch: phi * .9 }, torso: { pitch: phi }, head: -phi * .3,
      legs: both((sd, sg) => ({ ankle: [sg * .13, B.ankY, B.ankZ], pole: [sg * .1, 0, 1] })),
      arms: S => { let bz = L(.12, .09, k), y = hang(S, "l", .24, bz).y; for (let i = 0; i < 3; i++) { bz = Math.max(B.midZ, S.frontZ(y) + .026); y = hang(S, "l", .24, bz).y; } const g = both((sd, sg) => ({ grip: hang(S, sd, sg * .24, bz), w: "med", pole: [sg * .3, 0, -1] })); S.bar = g.l.grip.clone().add(g.r.grip).multiplyScalar(.5); return g; },
      props: S => [{ id: "bar", type: "bar", c: S.bar }] }; } },
  "Wyciskanie sztangi leżąc": { mus: ["chest", "triceps", "delts"], ph: ["w dół", "w górę"], dur: [1.8, 1.2], cam: { t: [0, .62, -.1], d: 3.3, yaw: 70, pitch: 18 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .54, .22] }, pelvis: { pitch: -90 }, torso: { pitch: -86 }, head: 4,
      legs: both((sd, sg) => ({ ankle: [sg * .26, B.ankY, .64], pole: [sg * .4, 1, .3] })),
      arms: S => { const sx = S.shMid; const y = L(sx.y + B.R * .93, sx.y + .12, k), z = L(sx.z + .02, sx.z + .13, k); S.bar = V(0, y, z);
        return both((sd, sg) => ({ grip: [sg * .28, y, z], u: [0, .75, -.66], w: "med", pole: [sg * .55, -1, .75] })); },
      props: S => [{ id: "bench", type: "bench", c: [0, .44, -.1], len: 1.25, dir: "z" }, { id: "bar", type: "bar", c: S.bar }] }; } },
  "Wyciskanie hantli leżąc": { mus: ["chest", "triceps", "delts"], ph: ["w dół", "w górę"], dur: [1.8, 1.2], cam: { t: [0, .62, -.1], d: 3.3, yaw: 70, pitch: 18 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .54, .22] }, pelvis: { pitch: -90 }, torso: { pitch: -86 }, head: 4,
      legs: both((sd, sg) => ({ ankle: [sg * .26, B.ankY, .64], pole: [sg * .4, 1, .3] })),
      arms: S => { const sx = S.shMid; return both((sd, sg) => ({ grip: [sg * L(.17, .24, k), L(sx.y + B.R * .93, sx.y + .06, k), L(sx.z + .02, sx.z + .16, k)], u: [0, .75, -.66], w: "med", pole: [sg * .35, -1, 1] })); },
      props: S => [{ id: "bench", type: "bench", c: [0, .44, -.1], len: 1.25, dir: "z" }, ...dbsAtGrips(S)] }; } },
  "Wyciskanie żołnierskie": { mus: ["delts", "triceps"], ph: ["w górę", "w dół"], dur: [1.5, 1.9], cam: { t: [0, 1.12, 0], d: 4.4, yaw: 55, pitch: 6 }, pose: (t, B) => {
    const k = t, y0 = B.shY + .035, yT = B.shY + B.R * 1.0, y = L(y0, yT, k), top = B.headTop + .025;
    const pass = sm(Math.max(0, Math.min(1, (y - y0) / .08))) * (1 - sm(Math.max(0, Math.min(1, (y - (top - .03)) / .1))));
    return { anchor: STAND(B), pelvis: { pitch: -2 * pass }, torso: { pitch: -2 - 5 * pass }, head: -16 * pass + 4 * sm(Math.max(0, (k - .85) / .15)), legs: flatLegs(.13, B.ankZ),
      arms: S => { const z0 = S.shMid.z + .13, zT = S.shMid.z + .0, back = sm(Math.max(0, Math.min(1, (y - top) / .1)));
        let z = L(z0, zT, back); if (y < top + .02) z = Math.max(z, S.headFrontZ(y) + .032); S.bar = V(0, y, z);
        return both((sd, sg) => ({ grip: [sg * .25, y, z], u: LV([0, .7, -.7], [0, 1, -.2], sm(k)), w: "med", pole: LV([sg * .4, -1, .7], [sg * 1, 0, 0], sm(k)) })); },
      props: S => [{ id: "bar", type: "bar", c: S.bar }] }; } },
  "Wyciskanie hantli nad głowę": { mus: ["delts", "triceps"], ph: ["w górę", "w dół"], dur: [1.4, 1.8], cam: { t: [0, 1.12, 0], d: 4.4, yaw: 55, pitch: 6 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: -2 }, legs: flatLegs(.13, B.ankZ),
      arms: S => { const s = S.shMid; return both((sd, sg) => ({ grip: [sg * L(.24, .15, k), L(s.y + .06, s.y + B.R * 1.0, k), L(s.z + .05, s.z, k)], u: LV([0, .85, -.5], [0, 1, -.1], k), w: "med", pole: LV([sg * 1, -.6, .2], [sg * 1, 0, 0], k) })); },
      props: S => dbsAtGrips(S) }; } },
  "Wiosłowanie sztangą": { mus: ["lats", "traps", "biceps"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], pose: (t, B) => {
    const k = sm(t), K = V(0, B.ankY + B.Ls * Math.cos(8 * DEG), B.ankZ + B.Ls * Math.sin(8 * DEG)), hz = -.2, th = Math.asin((K.z - hz) / B.Lt), H = V(0, K.y + B.Lt * Math.cos(th), hz);
    return { anchor: { hip: H }, pelvis: { pitch: 52 }, torso: { pitch: 58 }, head: -25, legs: both((sd, sg) => ({ ankle: [sg * .14, B.ankY, B.ankZ], pole: [sg * .15, 0, 1] })),
      arms: S => { const g = both((sd, sg) => { const a = hang(S, sd, sg * .25, S.sh[sd].z + .03, .995), b = S.hipMid.clone().add(S.up.clone().multiplyScalar(.27)).add(S.fwd.clone().multiplyScalar(.16)).add(V(sg * .25, 0, 0)); return { grip: a.lerp(b, k), w: "med", pole: [sg * .35, .4, -1] }; }); S.bar = g.l.grip.clone().add(g.r.grip).multiplyScalar(.5); return g; },
      props: S => [{ id: "bar", type: "bar", c: S.bar }] }; } },
  "Wiosłowanie hantlem": { mus: ["lats", "traps", "biceps"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], cam: { t: [0, .7, .15], d: 3.2, yaw: -65, pitch: 14 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .9, 0] }, pelvis: { pitch: 72, roll: -4 }, torso: { pitch: 80 }, head: -12,
      legs: { l: { ankle: [.16, .47, -.42], pole: [0, -1, .3], fr: 80 }, r: { ankle: [-.3, B.ankY, .05], pole: [-.2, 0, 1] } },
      arms: S => { const s = S.sh.r, a = hang(S, "r", s.x - .01, s.z + .01, .997), b = s.clone().add(V(.02, -.27, -.29)), m = s.clone().add(V(-.01, -.4, -.12));
        const g = k < .5 ? a.clone().lerp(m, k * 2) : m.clone().lerp(b, k * 2 - 1); if (k > .2 && k < .8) { const q = 1 - Math.abs(k - .5) / .3; g.lerp(a.clone().lerp(b, k), -.15 * q); } return {
        l: { grip: [S.sh.l.x + .03, .45, S.sh.l.z + .04], u: [0, 0, 1], w: "med", hand: "flat", pole: [.3, .2, -1] },
        r: { grip: g, w: "wfwd", pole: [-.12, .6, -1] } }; },
      props: S => [{ id: "bench", type: "bench", c: [.18, .42, .2], len: 1.25, dir: "z", h: .42 }, { id: "dbr", type: "db", c: S.grip.r, axis: S.wvec.r }] }; } },
  "Podciąganie na drążku": { mus: ["lats", "biceps", "traps"], ph: ["w górę", "w dół"], dur: [1.3, 1.9], cam: { t: [0, 1.65, 0], d: 4.6, yaw: 40, pitch: 6 }, pose: (t, B) => {
    const k = sm(t), by = 2.45, sy = L(by - Math.sqrt((B.R * .99) ** 2 - .14 ** 2), by - .13, k);
    return { anchor: { shoulder: [0, sy, L(.0, -.2, k)] }, pelvis: { pitch: L(0, -9, k) }, torso: { pitch: L(0, -18, k) }, head: L(0, -18, k),
      legs: both((sd, sg) => ({ flex: L(12, 22, k), knee: 35, abd: 3, fr: 20 })),
      arms: S => { S.bar = V(0, by, 0); return both((sd, sg) => ({ grip: [sg * .33, by, 0], w: "med", pole: [sg * 1, -.6, .25] })); },
      props: () => [{ id: "pu", type: "pullup", y: by, w: 1.4 }] }; } },
  "Ściąganie drążka do klatki": { mus: ["lats", "biceps"], ph: ["w dół", "w górę"], dur: [1.3, 1.9], cam: { t: [0, 1.15, .1], d: 3.8, yaw: 50, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .58, 0] }, pelvis: { pitch: L(-4, -10, k) }, torso: { pitch: L(-6, -16, k) }, head: L(-8, -2, k),
      legs: both((sd, sg) => ({ ankle: [sg * .17, B.ankY, .46], pole: [sg * .1, .3, 1] })),
      arms: S => { const g = both((sd, sg) => { const a = reachUp(S, sd, sg * .4, S.sh[sd].z + .12), b = V(sg * .4, S.sh[sd].y + .04, S.sh[sd].z + .17); return { grip: a.lerp(b, k), w: "med", pole: [sg * 1, -1, -.15] }; }); S.bar = g.l.grip.clone().add(g.r.grip).multiplyScalar(.5); return g; },
      props: S => [{ id: "seat", type: "box", s: [.45, .1, .45], c: [0, .45, .02] }, { id: "seatleg", type: "box", m: "frame", s: [.08, .4, .08], c: [0, .2, .02] }, { id: "tpad", type: "cyl", r: .05, l: .5, c: [0, .73, .3], axis: [1, 0, 0] },
        { id: "col", type: "column", c: [0, 0, -.45], h: 2.45, py: 2.38, pz: .82, arm: 1 }, { id: "cab", type: "line", a: [0, 2.38, .37], b: S.bar }, { id: "bar", type: "bar", c: S.bar, len: 1.2, empty: true }] }; } },
  "Bułgarski przysiad": { mus: ["quads", "glutes"], ph: ["w dół", "w górę"], dur: [1.9, 1.3], cam: { t: [0, .85, -.15], d: 3.9, yaw: 75, pitch: 8 }, pose: (t, B) => {
    const k = sm(t), sh = L(5, 15, k) * DEG, th = L(25, 82, k) * DEG, A = V(.12, B.ankY, .25), K = V(.12, A.y + B.Ls * Math.cos(sh), A.z + B.Ls * Math.sin(sh)), H = V(0, K.y + B.Lt * Math.cos(th), K.z - B.Lt * Math.sin(th));
    return { anchor: { hip: H }, pelvis: { pitch: L(8, 20, k) }, torso: { pitch: L(10, 22, k) }, head: -8,
      legs: { l: { ankle: A, pole: [.1, 0, 1] }, r: { ankle: [-.12, .52, -.58], pole: [0, -1, .25], fr: 75 } },
      arms: S => both((sd, sg) => ({ grip: hang(S, sd, sg * .24, S.sh[sd].z + .02), w: "wfwd", pole: [sg, 0, -.4] })),
      props: S => [{ id: "bench", type: "bench", c: [0, .45, -.7], len: 1.1, dir: "x" }, ...dbsAtGrips(S)] }; } },
  "Wykroki": { mus: ["quads", "glutes"], ph: ["w dół", "w górę"], dur: [1.8, 1.3], cam: { t: [0, .75, 0], d: 3.5, yaw: 75, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, L(.84, .5, k), -.02] }, pelvis: { pitch: 2 }, torso: { pitch: 4 },
      legs: { l: { ankle: [.12, B.ankY, .4], pole: [.05, 0, 1] }, r: { ball: [-.12, B.ballY, -.42], fp: L(35, 52, k), pole: [0, -1, .25] } },
      arms: S => both((sd, sg) => ({ grip: hang(S, sd, sg * .24, S.sh[sd].z + .02), w: "wfwd", pole: [sg, 0, -.4] })),
      props: S => dbsAtGrips(S) }; } },
  "Hip thrust": { mus: ["glutes", "hams"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], cam: { t: [0, .4, 0], d: 3.2, yaw: 85, pitch: 12 }, pose: (t, B) => {
    const k = sm(t), phi = L(-38, -90, k);
    return { anchor: { shoulder: [0, .5, -.47] }, pelvis: { pitch: phi - 4 }, torso: { pitch: phi }, head: L(5, 28, k),
      legs: both((sd, sg) => ({ ankle: [sg * .19, B.ankY, .43], pole: [sg * .2, 1, .3] })),
      arms: S => { S.bar = S.hipMid.clone().add(S.pFwd.clone().multiplyScalar(.15)); return both((sd, sg) => ({ grip: S.bar.clone().add(V(sg * .42, 0, 0)), w: "med", pole: [sg, .3, -.3] })); },
      props: S => [{ id: "bench", type: "bench", c: [0, .42, -.62], len: 1.1, dir: "x", h: .42 }, { id: "bar", type: "bar", c: S.bar }] }; } },
  "Uginanie nóg siedząc": { mus: ["hams"], ph: ["uginaj", "prostuj"], dur: [1.3, 1.8], cam: { t: [0, .7, .2], d: 3.2, yaw: 80, pitch: 12 }, pose: (t, B) => {
    const k = sm(t), kn = L(12, 105, k) * DEG;
    return { anchor: { hip: [0, .6, 0] }, pelvis: { pitch: -10 }, torso: { pitch: -16 },
      legs: S => both((sd, sg) => { const Kp = V(sg * .12, .6, S.hip[sd].z + B.Lt * .995), dv = V(0, -Math.sin(kn), Math.cos(kn)); S.rol = Kp.clone().add(dv.clone().multiplyScalar(B.Ls - .04)).add(V(0, -Math.cos(kn), -Math.sin(kn)).multiplyScalar(.075)); S.rol.x = 0; return { ankle: Kp.clone().add(dv.multiplyScalar(B.Ls)), pole: [0, 1, .1], fr: L(10, -10, k) }; }),
      arms: both((sd, sg) => ({ grip: [sg * .3, .58, .06], u: [0, -.3, 1], w: "wup", pole: [sg, -.5, -.5] })),
      props: S => [{ id: "seat", type: "box", s: [.46, .1, .5], c: [0, .47, .12] }, { id: "back", type: "box", s: [.46, .75, .1], c: [0, .85, -.2], rx: -16 }, { id: "frame", type: "box", m: "frame", s: [.1, .42, .1], c: [0, .21, .1] },
        { id: "tpad", type: "cyl", r: .05, l: .5, c: [0, .74, .36], axis: [1, 0, 0] }, { id: "rol", type: "cyl", r: .055, l: .45, c: S.rol, axis: [1, 0, 0] }, { id: "hl", type: "cyl", m: "frame", r: .02, l: .14, c: [.3, .52, .06], axis: [0, 1, 0] }, { id: "hr", type: "cyl", m: "frame", r: .02, l: .14, c: [-.3, .52, .06], axis: [0, 1, 0] }] }; } },
  "Uginanie nóg leżąc": { mus: ["hams"], ph: ["uginaj", "prostuj"], dur: [1.3, 1.8], cam: { t: [0, .6, -.1], d: 3.3, yaw: 80, pitch: 16 }, pose: (t, B) => {
    const k = sm(t), kn = L(5, 105, k) * DEG;
    return { anchor: { hip: [0, .6, 0] }, pelvis: { pitch: 90 }, torso: { pitch: 84 }, head: -35,
      legs: S => both((sd, sg) => { const Kp = V(sg * .11, .58, S.hip[sd].z - B.Lt * .99), dv = V(0, Math.sin(kn), -Math.cos(kn)); S.rol = Kp.clone().add(dv.clone().multiplyScalar(B.Ls - .03)).add(V(0, Math.cos(kn), Math.sin(kn)).multiplyScalar(.075)); S.rol.x = 0; return { ankle: Kp.clone().add(dv.multiplyScalar(B.Ls)), pole: [0, -1, 0], fr: L(30, 10, k) }; }),
      arms: S => both((sd, sg) => ({ grip: [sg * .2, .5, .9], u: [0, -.2, 1], w: "med", pole: [sg, -.4, -.3] })),
      props: S => [{ id: "bench", type: "bench", c: [0, .5, .28], len: 1.25, dir: "z", h: .5 }, { id: "rol", type: "cyl", r: .055, l: .45, c: S.rol, axis: [1, 0, 0] }, { id: "hdl", type: "cyl", m: "frame", r: .02, l: .5, c: [0, .5, .9], axis: [1, 0, 0] }] }; } },
  "Prostowanie ramion nad głową": { mus: ["triceps"], ph: ["w dół", "w górę"], dur: [1.8, 1.3], cam: { t: [0, 1.12, 0], d: 4.3, yaw: 60, pitch: 6 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: -3 }, head: 4, legs: flatLegs(.13, B.ankZ),
      arms: S => { const s = S.shMid, c0 = s.clone().add(S.up.clone().multiplyScalar(B.R * .985)).add(S.fwd.clone().multiplyScalar(.2)), c1 = s.clone().add(S.up.clone().multiplyScalar(B.Lua * .95 + .0)).add(S.fwd.clone().multiplyScalar(-B.Lfa * .8)); const c = c0.lerp(c1, k); S.dbc = c.clone().sub(S.up.clone().multiplyScalar(.075));
        for (let it = 0; it < 2; it++) { let need = 0; for (const off of [-.13, -.09, -.04, 0, .05, .1, .13]) { const py = S.dbc.y + off, bz = S.headBackZ(py, .025); if (bz < 8) { const rad = Math.abs(off) > .075 ? .1 : .02; need = Math.min(need, bz - .022 - rad - S.dbc.z); } }
          if (need < 0 && k > .02) { c.z += need; S.dbc.z += need; } }
        return both((sd, sg) => ({ grip: c.clone().add(S.side.clone().multiplyScalar(sg * .035)), u: S.side.clone().multiplyScalar(-sg).add(S.up.clone().multiplyScalar(.35)), w: "fwd", hand: "cup", pole: [sg * .25, 1, .6] })); },
      props: S => [{ id: "db", type: "db", r: .1, c: S.dbc, axis: S.up }] }; } },
  "Prostowanie ramion na wyciągu": { mus: ["triceps"], ph: ["w dół", "w górę"], dur: [1.2, 1.8], fy: 35, cam: { t: [0, 1.1, .2], d: 3.8, yaw: 70, pitch: 8 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 10 }, pelvis: { pitch: 4 }, head: -5, legs: flatLegs(.14, B.ankZ),
      arms: both((sd, sg) => ({ flex: 14, abd: 5, elbow: L(105, 6, k), pr: 165, hand: "bar" })),
      props: S => { const b = S.grip.l.clone().add(S.grip.r).multiplyScalar(.5); return [{ id: "col", type: "column", c: [0, 0, .55], h: 2.3, py: 2.15, pz: -.1 }, { id: "cab", type: "line", a: [0, 2.15, .45], b }, { id: "bar", type: "bar", c: b, len: .45, empty: true }]; } }; } },
  "Uginanie ramion z hantlami": { mus: ["biceps", "forearms"], ph: ["w górę", "w dół"], dur: [1.3, 1.8], pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 0 }, legs: flatLegs(.13, B.ankZ),
      arms: both((sd, sg) => ({ flex: L(2, 12, k), abd: 6, elbow: L(6, 138, k), pr: 8, hand: "bar" })),
      props: S => dbsAtGrips(S) }; } },
  "Wspięcia na palce": { mus: ["calves"], ph: ["w górę", "w dół"], dur: [1.1, 1.6], cam: { t: [0, .95, 0], d: 3.9, yaw: 75, pitch: 6 }, pose: (t, B) => {
    const k = sm(t), a = L(-14, 32, k), Ab = V(0, .12 + B.ballY, .12).sub(B.footVec.clone().applyQuaternion(Rx(a)));
    return { anchor: { hip: [0, Ab.y + B.Lleg - .006, Ab.z - .02] }, legs: both((sd, sg) => ({ ball: [sg * .12, .12 + B.ballY, .12], fp: a, pole: [sg * .1, 0, 1] })),
      arms: both((sd, sg) => ({ flex: 3, abd: 7, elbow: 8, pr: 90, hand: "bar" })),
      props: S => [{ id: "step", type: "box", m: "iron", s: [.6, .12, .32], c: [0, .06, .01] }, ...dbsAtGrips(S)] }; } },
  "Pompki": { mus: ["chest", "triceps", "delts"], ph: ["w dół", "w górę"], dur: [1.6, 1.1], cam: { t: [0, .3, 0], d: 4.0, yaw: 70, pitch: 14 }, pose: (t, B) => {
    const k = sm(t), Lb = B.shAnk - .02, ay = .1, sy = L(.03 + B.Rw * .98, .2, k), az = .57 - Math.sqrt(Lb * Lb - (.03 + B.Rw * .98 - ay) ** 2), sz = az + Math.sqrt(Math.max(0, Lb * Lb - (sy - ay) ** 2)), phi = Math.atan2(sz - az, sy - ay) / DEG;
    return { anchor: { shoulder: [0, sy, sz] }, pelvis: { pitch: phi }, torso: { pitch: phi }, head: -20,
      legs: S => both((sd, sg) => ({ ankle: S.hip[sd].clone().sub(S.up.clone().multiplyScalar(B.Lleg * .995)).add(V(-sg * .03, 0, 0)), pole: [0, -1, 0], fr: 10 })),
      arms: both((sd, sg) => ({ grip: [sg * .25, .0, .57], u: [0, 0, 1], w: "med", hand: "flat", pole: [sg * .6, 0, -1] })),
      props: () => [{ id: "mat", type: "mat", s: [.8, 1.9], c: [0, 0, -.2] }] }; } },
  "Face pull": { mus: ["reardelts", "traps"], ph: ["przyciągnij", "oddaj"], dur: [1.2, 1.8], fy: 35, cam: { t: [0, 1.2, .3], d: 3.6, yaw: 55, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: -4 }, legs: flatLegs(.15, B.ankZ),
      arms: S => both((sd, sg) => ({ grip: LV(V(sg * .07, S.sh[sd].y + .12, S.sh[sd].z + B.R * .9), V(sg * .25, S.sh[sd].y + .2, S.sh[sd].z + .07), k), u: "auto", w: "wup", hand: "bar", pole: [sg, .8, -.4] })),
      props: S => [{ id: "col", type: "column", c: [0, 0, 1.05], h: 2.2, py: 1.62, pz: -.1 }, { id: "c1", type: "line", a: [0, 1.62, .95], b: S.grip.l }, { id: "c2", type: "line", a: [0, 1.62, .95], b: S.grip.r }] }; } },
  "Kettlebell swing": { mus: ["glutes", "hams"], ph: ["zamach", "w dół"], dur: [.8, 1], pose: (t, B) => {
    const k = sm(t), sh = L(10, 2, k) * DEG, K = V(0, B.ankY + B.Ls * Math.cos(sh), B.ankZ + B.Ls * Math.sin(sh)), hz = L(-.2, -.01, k), th = Math.asin(Math.max(0, Math.min(1, (K.z - hz) / B.Lt))), H = V(0, K.y + B.Lt * Math.cos(th), hz), phi = L(62, -3, k), al = L(-28, 88, k) * DEG;
    return { anchor: { hip: H }, pelvis: { pitch: phi * .85 }, torso: { pitch: phi }, head: -phi * .35, legs: both((sd, sg) => ({ ankle: [sg * .2, B.ankY, B.ankZ], pole: [sg * .25, 0, 1] })),
      arms: S => { const dv = V(0, -Math.cos(al), Math.sin(al)), c = S.shMid.clone().add(dv.clone().multiplyScalar(B.R * .97)); S.kb = c; S.kbd = dv; return both((sd, sg) => ({ grip: c.clone().add(V(sg * .045, 0, 0)), w: "med", pole: [sg * .3, -1, -.5] })); },
      props: S => [{ id: "kb", type: "kb", c: S.kb, down: S.kbd }] }; } },
  "Plank": { mus: ["abs", "obliques"], ph: ["trzymaj", "trzymaj"], dur: [2, 2], cam: { t: [0, .3, .02], d: 4.0, yaw: 70, pitch: 14 }, pose: (t, B) => {
    const Lb = B.shAnk - .02, ay = .1, sy = B.Lua + .035 + .006 * t, az = .5 - Math.sqrt(Lb * Lb - (sy - ay) ** 2), phi = Math.atan2(.5 - az, sy - ay) / DEG;
    return { anchor: { shoulder: [0, sy, .5] }, pelvis: { pitch: phi }, torso: { pitch: phi }, head: -15,
      legs: S => both((sd, sg) => ({ ankle: S.hip[sd].clone().sub(S.up.clone().multiplyScalar(B.Lleg * .995)), pole: [0, -1, 0], fr: 10 })),
      arms: both((sd, sg) => ({ grip: [sg * .12, .0, .5 + B.Lfa + .03], u: [-sg * .3, 0, 1], w: "med", hand: "flat", pole: [0, -1, -.4] })),
      props: () => [{ id: "mat", type: "mat", s: [.8, 1.9], c: [0, 0, -.25] }] }; } },
  /* --- maszyny --- */
  "Wyciskanie na maszynie": { mus: ["chest", "triceps", "delts"], ph: ["wypchnij", "wróć"], dur: [1.2, 1.8], cam: { t: [0, 1.0, .25], d: 3.8, yaw: 60, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: SEATED(B), pelvis: { pitch: -6 }, torso: { pitch: -8 }, legs: seatLegs(B),
      arms: S => both((sd, sg) => ({ grip: [sg * .24, S.sh[sd].y - .1, L(S.sh[sd].z + .14, S.sh[sd].z + B.R * .9, k)], u: [0, 1, .1], w: "med", pole: [sg, -.6, -.4] })),
      props: S => [...SEAT(-8, -.2), { id: "col", type: "box", m: "frame", s: [.12, 1.7, .12], c: [0, .85, -.4] }, { id: "beam", type: "box", m: "frame", s: [.1, .1, .5], c: [0, 1.68, -.18] },
        ...["l", "r"].flatMap(sd => [{ id: "h" + sd, type: "cyl", m: "dark", r: .018, l: .14, c: S.grip[sd], axis: [0, 1, 0] }, { id: "lv" + sd, type: "rod", a: [S.grip[sd].x, 1.68, .05], b: S.grip[sd] }])] }; } },
  "Rozpiętki na maszynie": { mus: ["chest", "delts"], ph: ["zbliż", "rozłóż"], dur: [1.3, 1.8], cam: { t: [0, 1.05, .1], d: 3.8, yaw: 35, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: SEATED(B), pelvis: { pitch: -4 }, torso: { pitch: -6 }, legs: seatLegs(B),
      arms: both((sd, sg) => ({ flex: L(-5, 78, k), abd: 88, elbow: 25, pr: 90, hand: "bar" })),
      props: S => [...SEAT(-6, -.2), { id: "col", type: "box", m: "frame", s: [.12, 1.9, .12], c: [0, .95, -.38] },
        ...["l", "r"].flatMap(sd => [{ id: "h" + sd, type: "cyl", m: "dark", r: .018, l: .16, c: S.grip[sd], axis: [0, 1, 0] }, { id: "lv" + sd, type: "rod", a: [S.sh[sd].x, S.grip[sd].y + .3, S.sh[sd].z - .05], b: S.grip[sd].clone().add(V(0, .08, 0)) }])] }; } },
  "Wiosłowanie na wyciągu siedząc": { mus: ["lats", "traps", "biceps"], ph: ["przyciągnij", "oddaj"], dur: [1.2, 1.8], fy: 40, cam: { t: [0, .75, .3], d: 3.7, yaw: 70, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .5, 0] }, pelvis: { pitch: L(8, -4, k) }, torso: { pitch: L(14, -6, k) }, head: -5,
      legs: both((sd, sg) => ({ ankle: [sg * .14, .26, .62], pole: [sg * .15, 1, .2], fp: -62 })),
      arms: S => { const a = V(0, S.sh.l.y - .12, S.sh.l.z + B.R * .92), b = S.hipMid.clone().add(S.up.clone().multiplyScalar(.2)).add(S.fwd.clone().multiplyScalar(.14)); const c = a.lerp(b, k); S.h = c;
        return both((sd, sg) => ({ grip: c.clone().add(V(sg * .03, 0, 0)), u: [0, 0, 1], w: "wup", pole: [sg * .3, -.4, -1] })); },
      props: S => [{ id: "bench", type: "box", s: [.36, .4, 1.0], c: [0, .2, .1] }, { id: "foot", type: "box", m: "frame", s: [.5, .3, .05], c: [0, .22, .72], rx: -28 }, { id: "col", type: "column", c: [0, 0, 1.0], h: 1.2, py: .28, pz: -.1 }, { id: "cab", type: "line", a: [0, .28, .9], b: S.h }, { id: "vh", type: "cyl", m: "dark", r: .015, l: .1, c: S.h, axis: [0, 0, 1] }] }; } },
  "Wyciskanie nad głowę na maszynie": { mus: ["delts", "triceps"], ph: ["w górę", "w dół"], dur: [1.3, 1.8], cam: { t: [0, 1.1, 0], d: 4.2, yaw: 55, pitch: 8 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: SEATED(B), pelvis: { pitch: -6 }, torso: { pitch: -8 }, legs: seatLegs(B),
      arms: S => both((sd, sg) => { const g0 = V(sg * .27, S.sh[sd].y + .06, S.sh[sd].z + .06), g1 = reachUp(S, sd, sg * .2, S.sh[sd].z + .02, 1.0); return { grip: g0.lerp(g1, k), u: LV([0, .9, -.4], [0, 1, -.1], k), w: "med", pole: LV([sg, -.5, .2], [sg, 0, 0], k) }; }),
      props: S => [...SEAT(-8, -.2), { id: "col", type: "box", m: "frame", s: [.12, 1.6, .12], c: [0, .8, -.4] },
        ...["l", "r"].flatMap(sd => [{ id: "h" + sd, type: "cyl", m: "dark", r: .018, l: .14, c: S.grip[sd], axis: [1, 0, 0] }, { id: "lv" + sd, type: "rod", a: [S.grip[sd].x * 1.4, 1.5, -.38], b: S.grip[sd].clone().add(V(S.grip[sd].x > 0 ? .07 : -.07, 0, 0)) }])] }; } },
  "Odwrotne rozpiętki na maszynie": { mus: ["reardelts", "traps"], ph: ["rozłóż", "zbliż"], dur: [1.3, 1.8], fy: 140, cam: { t: [0, 1.05, .1], d: 3.9, yaw: -140, pitch: 14 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .6, -.02] }, pelvis: { pitch: 6 }, torso: { pitch: 10 }, head: -5, legs: seatLegs(B),
      arms: both((sd, sg) => ({ flex: L(84, -8, k), abd: 88, elbow: 10, pr: 90, hand: "bar" })),
      props: S => { const piv = sd => V(sd === "l" ? .1 : -.1, S.sh[sd].y + .3, S.sh[sd].z + .1);
        return [{ id: "seat", type: "box", s: [.46, .1, .44], c: [0, .47, .02] }, { id: "sfr", type: "box", m: "frame", s: [.1, .42, .1], c: [0, .21, .05] }, { id: "pad", type: "box", s: [.34, .55, .1], c: [0, 1.0, .25], rx: 10 },
          { id: "post", type: "box", m: "frame", s: [.1, .1, 1.0], c: [0, S.sh.l.y + .3, -.25] }, { id: "colb", type: "box", m: "frame", s: [.12, S.sh.l.y + .35, .12], c: [0, (S.sh.l.y + .35) / 2, -.72] }, { id: "pv", type: "cyl", m: "dark", r: .05, l: .14, c: [0, S.sh.l.y + .3, S.sh.l.z + .1], axis: [0, 1, 0] },
          ...["l", "r"].flatMap(sd => [{ id: "h" + sd, type: "cyl", m: "dark", r: .018, l: .16, c: S.grip[sd], axis: [0, 1, 0] }, { id: "lv" + sd, type: "rod", a: piv(sd), b: S.grip[sd].clone().add(V(0, .08, 0)) }])]; } }; } },
  "Odwodzenie nóg na maszynie": { mus: ["glutes"], ph: ["rozsuń", "zsuń"], dur: [1.2, 1.7], cam: { t: [0, .7, .2], d: 3.4, yaw: 25, pitch: 24 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .62, 0] }, pelvis: { pitch: -8 }, torso: { pitch: -14 }, legs: both((sd, sg) => ({ flex: 88, knee: 90, abd: L(4, 32, k), fr: 5 })), arms: sideHandles,
      props: S => [{ id: "seat", type: "box", s: [.46, .1, .5], c: [0, .49, .12] }, { id: "sfr", type: "box", m: "frame", s: [.1, .44, .1], c: [0, .22, .1] }, { id: "back", type: "box", s: [.46, .78, .1], c: [0, .92, -.22], rx: -14 },
        ...["l", "r"].flatMap(sd => { const sg = sd === "l" ? 1 : -1, h = S.hip[sd], kn = S.knee[sd], th = kn.clone().sub(h), dn = th.clone().normalize(), lat = V(dn.z, 0, -dn.x).multiplyScalar(sg * 1).normalize(), mid = h.clone().lerp(kn, .72).add(lat.clone().multiplyScalar(.11)).add(V(0, .01, 0));
          const fp = S.ank[sd].clone().add(V(0, -.05, .06));
          return [{ id: "p" + sd, type: "cyl", r: .045, l: .26, c: mid, axis: dn }, { id: "f" + sd, type: "box", m: "frame", s: [.12, .025, .16], c: fp }, { id: "fa" + sd, type: "rod", r: .015, a: [fp.x, .05, fp.z - .05], b: fp }]; })] }; } },
  "Przywodzenie nóg na maszynie": { mus: ["adductors"], ph: ["zsuń", "rozsuń"], dur: [1.2, 1.7], cam: { t: [0, .7, .2], d: 3.4, yaw: 25, pitch: 24 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .62, 0] }, pelvis: { pitch: -8 }, torso: { pitch: -14 }, legs: both((sd, sg) => ({ flex: 88, knee: 90, abd: L(34, 4, k), fr: 5 })), arms: sideHandles,
      props: S => [{ id: "seat", type: "box", s: [.46, .1, .5], c: [0, .49, .12] }, { id: "sfr", type: "box", m: "frame", s: [.1, .44, .1], c: [0, .22, .1] }, { id: "back", type: "box", s: [.46, .78, .1], c: [0, .92, -.22], rx: -14 },
        ...["l", "r"].flatMap(sd => { const sg = sd === "l" ? 1 : -1, h = S.hip[sd], kn = S.knee[sd], th = kn.clone().sub(h), dn = th.clone().normalize(), lat = V(dn.z, 0, -dn.x).multiplyScalar(sg * -1).normalize(), mid = h.clone().lerp(kn, .72).add(lat.clone().multiplyScalar(.11)).add(V(0, .01, 0));
          const fp = S.ank[sd].clone().add(V(0, -.05, .06));
          return [{ id: "p" + sd, type: "cyl", r: .045, l: .26, c: mid, axis: dn }, { id: "f" + sd, type: "box", m: "frame", s: [.12, .025, .16], c: fp }, { id: "fa" + sd, type: "rod", r: .015, a: [fp.x, .05, fp.z - .05], b: fp }]; })] }; } },
  "Wspięcia na palce siedząc": { mus: ["calves"], ph: ["w górę", "w dół"], dur: [1.1, 1.6], cam: { t: [0, .78, .15], d: 3.7, yaw: 75, pitch: 8 }, pose: (t, B) => {
    const k = sm(t), a = L(-14, 30, k), ball = V(0, .1 + B.ballY, .56), A = ball.clone().sub(B.footVec.clone().applyQuaternion(Rx(a)));
    return { anchor: { hip: [0, A.y + B.Ls * .995 + .005, A.z - B.Lt * .99] }, pelvis: { pitch: -2 }, torso: { pitch: 2 },
      legs: both((sd, sg) => ({ ball: [sg * .12, ball.y, ball.z], fp: a, pole: [sg * .1, 1, .2] })),
      arms: S => both((sd, sg) => ({ grip: S.knee[sd].clone().add(V(sg * .1, .1, .02)), u: [0, 0, 1], w: "wup", pole: [sg, -.5, -.3] })),
      props: S => [{ id: "seat", type: "box", s: [.42, .1, .4], c: [0, S.hipMid.y - .13, .05] }, { id: "sfr", type: "box", m: "frame", s: [.1, .4, .1], c: [0, .2, .05] }, { id: "step", type: "box", m: "iron", s: [.46, .1, .18], c: [0, .05, .62] },
        { id: "pad", type: "cyl", r: .05, l: .46, c: S.knee.l.clone().add(S.knee.r).multiplyScalar(.5).add(V(0, .07, -.07)), axis: [1, 0, 0] }] }; } },
  "Przysiad na suwnicy Smitha": { mus: ["quads", "glutes"], ph: ["w dół", "w górę"], dur: [2, 1.2], cam: { t: [0, .95, 0], d: 4.2, yaw: 50, pitch: 8 }, pose: (t, B) => {
    const d = sm(t) * .92, az = B.ankZ + .1, sh = (2 + 24 * d) * DEG, th = (1 + 105 * d) * DEG, K = V(0, B.ankY + B.Ls * Math.cos(sh), az + B.Ls * Math.sin(sh)), H = V(0, K.y + B.Lt * Math.cos(th), K.z - B.Lt * Math.sin(th)), s = lean(B, H, az - .02) * .9;
    return { anchor: { hip: H }, pelvis: { pitch: s * .55 }, torso: { pitch: s }, head: -s * .3,
      legs: both((sd, sg) => ({ ankle: [sg * .17, B.ankY, az], pole: [sg * (.12 + .2 * d), 0, 1] })),
      arms: S => { const q = Rx(s), bar = S.shMid.clone().add(V(0, .008, -.08).applyQuaternion(q)); S.bar = bar; const u = V(0, 1, -.25).normalize().applyQuaternion(q);
        return both((sd, sg) => ({ grip: bar.clone().add(V(sg * .33, 0, 0)), u, w: "med", pole: V(sg * .2, -1, -.9).applyQuaternion(q) })); },
      props: S => [{ id: "bar", type: "bar", c: S.bar, len: 1.5, empty: true }, ...[-1, 1].map(x => ({ id: "rail" + x, type: "box", m: "frame", s: [.06, 2.3, .06], c: [x * .8, 1.15, S.bar.z] })), ...[-1, 1].map(x => ({ id: "plt" + x, type: "cyl", m: "plate", r: .2, l: .05, c: [x * .66, S.bar.y, S.bar.z], axis: [1, 0, 0] }))] }; } },
  "Hack przysiad": { mus: ["quads", "glutes"], ph: ["w dół", "w górę"], dur: [2, 1.2], cam: { t: [0, .9, -.1], d: 4.2, yaw: 75, pitch: 8 }, pose: (t, B) => {
    const k = sm(t), u = V(0, Math.cos(25 * DEG), -Math.sin(25 * DEG)), A = V(0, .14, .2), H = A.clone().add(u.clone().multiplyScalar(L(.84, .4, k))).add(V(0, 0, -.12 * k));
    return { anchor: { hip: H }, pelvis: { pitch: -18 }, torso: { pitch: -25 }, head: 5,
      legs: both((sd, sg) => ({ ankle: [sg * .15, A.y, A.z], pole: [sg * .2, .2, 1], fp: -18 })),
      arms: S => both((sd, sg) => ({ grip: S.sh[sd].clone().add(S.up.clone().multiplyScalar(.06)).add(S.fwd.clone().multiplyScalar(.12)).add(V(sg * .1, 0, 0)), u: S.up.clone(), w: "med", pole: [sg, -1, .2] })),
      props: S => { const q = Rx(-25), bc = S.shMid.clone().sub(S.fwd.clone().multiplyScalar(.13)).sub(S.up.clone().multiplyScalar(.32));
        return [{ id: "back", type: "box", s: [.46, .95, .08], c: bc, q }, ...["l", "r"].map(sd => ({ id: "sp" + sd, type: "cyl", r: .05, l: .2, c: S.sh[sd].clone().add(S.up.clone().multiplyScalar(.09)).add(S.fwd.clone().multiplyScalar(.02)), axis: S.fwd })),
          { id: "plat", type: "box", m: "frame", s: [.62, .05, .5], c: [0, .07, .3], rx: -18 }, ...[-1, 1].map(x => ({ id: "rail" + x, type: "box", m: "iron", s: [.06, 1.9, .06], c: [x * .36, .95, -.33], rx: -25 }))]; } }; } },
  "Uginanie ramion na modlitewniku": { mus: ["biceps", "forearms"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], cam: { t: [0, 1.0, .2], d: 3.6, yaw: 70, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: SEATED(B), pelvis: { pitch: 4 }, torso: { pitch: 10 }, head: -8, legs: seatLegs(B),
      arms: both((sd, sg) => ({ flex: 50, abd: 10, elbow: L(12, 125, k), pr: 6, hand: "bar" })),
      props: S => { const b = S.grip.l.clone().add(S.grip.r).multiplyScalar(.5), pc = S.shMid.clone().add(S.fwd.clone().multiplyScalar(.12)).add(S.up.clone().multiplyScalar(-.21));
        return [{ id: "seat", type: "box", s: [.42, .1, .4], c: [0, .47, .05] }, { id: "sfr", type: "box", m: "frame", s: [.1, .42, .1], c: [0, .21, .05] }, { id: "pad", type: "box", s: [.55, .06, .34], c: pc, q: qm(Rx(50)) }, { id: "pst", type: "box", m: "frame", s: [.08, pc.y - .1, .08], c: [0, (pc.y - .1) / 2, pc.z + .05] }, { id: "bar", type: "bar", c: b, len: .9, empty: true }]; } }; } },
  "Brzuszki na maszynie": { mus: ["abs"], ph: ["zwiń", "wróć"], dur: [1.2, 1.7], cam: { t: [0, .95, .1], d: 3.6, yaw: 75, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: SEATED(B), pelvis: { pitch: -4 }, torso: { pitch: L(-4, 34, k) }, head: L(0, 14, k), legs: seatLegs(B),
      arms: S => both((sd, sg) => ({ grip: S.sh[sd].clone().add(S.up.clone().multiplyScalar(.1)).add(S.fwd.clone().multiplyScalar(.06)).add(V(-sg * .06, 0, 0)), u: S.up.clone(), w: "fwd", pole: [sg, -.6, .3] })),
      props: S => [{ id: "seat", type: "box", s: [.46, .1, .48], c: [0, .47, .1] }, { id: "sfr", type: "box", m: "frame", s: [.1, .42, .1], c: [0, .21, .08] },
        { id: "back", type: "box", s: [.44, .6, .08], c: S.shMid.clone().sub(S.fwd.clone().multiplyScalar(.15)).sub(S.up.clone().multiplyScalar(.2)), q: S.T },
        ...["l", "r"].map(sd => ({ id: "h" + sd, type: "cyl", m: "dark", r: .02, l: .14, c: S.grip[sd], axis: S.fwd }))] }; } },
  /* --- dodatkowe z listy --- */
  "Prasa nożna": { mus: ["quads", "glutes"], ph: ["w dół", "w górę"], dur: [1.8, 1.3], fy: 40, cam: { t: [0, .8, .35], d: 4.2, yaw: 80, pitch: 10 }, pose: (t, B) => {
    const k = sm(t), dv = V(0, .62, .78).normalize(), hip = V(0, .5, 0), dist = L(.9, .6, k), ank = hip.clone().add(dv.clone().multiplyScalar(dist)).add(V(0, -.04, 0));
    return { anchor: { hip }, pelvis: { pitch: -55 }, torso: { pitch: -60 }, head: 35,
      legs: both((sd, sg) => ({ ankle: ank.clone().add(V(sg * .14, 0, 0)), pole: [sg * .25, .78, -.62], fp: -128 })),
      arms: both((sd, sg) => ({ grip: [sg * .3, .5, .08], u: [0, -.2, 1], w: "wup", pole: [sg, -.5, -.3] })),
      props: S => { const pc = ank.clone().add(dv.clone().multiplyScalar(.09)); return [{ id: "back", type: "box", s: [.5, .85, .1], c: [0, .62, -.38], rx: -60 }, { id: "seat", type: "box", s: [.5, .1, .4], c: [0, .4, -.05], rx: -10 }, { id: "fr", type: "box", m: "frame", s: [.1, .35, .1], c: [0, .18, -.1] },
        { id: "plat", type: "box", m: "frame", s: [.62, .7, .06], c: pc, rx: -38.5 }, { id: "rail1", type: "box", m: "iron", s: [.05, .05, 1.3], c: [.46, .66, .72], rx: -38.5 }, { id: "rail2", type: "box", m: "iron", s: [.05, .05, 1.3], c: [-.46, .66, .72], rx: -38.5 }]; } }; } },
  "Wyprosty nóg na maszynie": { mus: ["quads"], ph: ["prostuj", "opuść"], dur: [1.2, 1.8], cam: { t: [0, .7, .2], d: 3.2, yaw: 80, pitch: 12 }, pose: (t, B) => {
    const k = sm(t), kn = L(92, 10, k) * DEG;
    return { anchor: { hip: [0, .6, 0] }, pelvis: { pitch: -4 }, torso: { pitch: -6 },
      legs: S => both((sd, sg) => { const Kp = V(sg * .12, .6, S.hip[sd].z + B.Lt * .995), dv = V(0, -Math.sin(kn), Math.cos(kn)); S.rol = Kp.clone().add(dv.clone().multiplyScalar(B.Ls - .06)).add(V(0, Math.cos(kn), Math.sin(kn)).multiplyScalar(.075)); S.rol.x = 0; return { ankle: Kp.clone().add(dv.multiplyScalar(B.Ls)), pole: [0, 1, .1], fr: 0 }; }),
      arms: both((sd, sg) => ({ grip: [sg * .3, .58, .06], u: [0, -.3, 1], w: "wup", pole: [sg, -.5, -.5] })),
      props: S => [{ id: "seat", type: "box", s: [.46, .1, .5], c: [0, .47, .12] }, { id: "back", type: "box", s: [.46, .75, .1], c: [0, .85, -.16], rx: -6 }, { id: "frame", type: "box", m: "frame", s: [.1, .42, .1], c: [0, .21, .1] },
        { id: "rol", type: "cyl", r: .055, l: .45, c: S.rol, axis: [1, 0, 0] }, { id: "hl", type: "cyl", m: "frame", r: .02, l: .14, c: [.3, .52, .06], axis: [0, 1, 0] }, { id: "hr", type: "cyl", m: "frame", r: .02, l: .14, c: [-.3, .52, .06], axis: [0, 1, 0] }] }; } },
  "Rozpiętki na wyciągu": { mus: ["chest", "delts"], ph: ["zbliż", "rozłóż"], dur: [1.3, 1.8], cam: { t: [0, 1.15, .15], d: 4.2, yaw: 35, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, B.hipY - .03, -.02] }, pelvis: { pitch: 8 }, torso: { pitch: 16 }, head: -10,
      legs: { l: { ankle: [.14, B.ankY, .25], pole: [.1, 0, 1] }, r: { ankle: [-.14, B.ankY, -.22], pole: [-.1, 0, 1] } },
      arms: S => both((sd, sg) => { const a = S.sh[sd].clone().add(V(sg * .88, .34, .2).normalize().multiplyScalar(B.R * .93)), b = V(sg * .05, S.sh[sd].y - .2, S.sh[sd].z + .46); return { grip: a.lerp(b, k), u: "auto", w: "wup", pole: [sg * .5, -.4, -1] }; }),
      props: S => [{ id: "cl", type: "column", c: [1.05, 0, .1], h: 2.2, py: 1.95, pz: 0 }, { id: "cr", type: "column", c: [-1.05, 0, .1], h: 2.2, py: 1.95, pz: 0 }, { id: "c1", type: "line", a: [1.0, 1.95, .1], b: S.grip.l }, { id: "c2", type: "line", a: [-1.0, 1.95, .1], b: S.grip.r }] }; } },
  "Dipy": { mus: ["chest", "triceps"], ph: ["w dół", "w górę"], dur: [1.6, 1.2], cam: { t: [0, 1.25, 0], d: 4, yaw: 60, pitch: 8 }, pose: (t, B) => {
    const k = sm(t), by = 1.2;
    return { anchor: { shoulder: [0, L(by + B.Rw * .97, by + .3, k), L(.02, -.06, k)] }, pelvis: { pitch: L(6, 18, k) }, torso: { pitch: L(8, 26, k) }, head: -10,
      legs: both((sd, sg) => ({ flex: L(10, 25, k), knee: 75, abd: 2, fr: 25 })),
      arms: both((sd, sg) => ({ grip: [sg * .26, by, .02], u: [0, -.5, 1], w: "wfwd", pole: [sg * .15, 0, -1] })),
      props: () => [{ id: "dip", type: "dip", x: .26, y: by, z: .1 }] }; } },
  "Spacer farmera": { mus: ["forearms", "traps", "glutes"], ph: ["marsz", "marsz"], dur: [1.1, 1.1], cycle: true, pose: (t, B) => {
    const a = t * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
    return { anchor: { hip: [0, B.hipY - .03 + .012 * Math.abs(c), .0] }, torso: { pitch: 2 }, pelvis: { twist: 4 * s }, head: 0,
      legs: { l: { flex: 22 * s, knee: Math.max(4, 45 * Math.max(0, c)) + 4, fr: -8 * s }, r: { flex: -22 * s, knee: Math.max(4, 45 * Math.max(0, -c)) + 4, fr: 8 * s } },
      arms: both((sd, sg) => ({ flex: 3 - 4 * s * sg, abd: 9, elbow: 6, pr: 90, hand: "bar" })),
      props: S => dbsAtGrips(S).map(p => Object.assign(p, { r: .1 })) }; } },
  "Plank boczny": { mus: ["obliques", "abs"], ph: ["w górę", "w dół"], dur: [1.5, 1.5], fy: -60, cam: { t: [0, .4, -.1], d: 3.6, yaw: -100, pitch: 10 }, pose: (t, B) => {
    const k = sm(t), phi = L(83, 74, k);
    return { anchor: { shoulder: [0, B.Lua + .035 + B.shX, .45] }, pelvis: { pitch: phi, twist: -90 }, torso: { pitch: phi, twist: -90 }, head: -5,
      legs: S => both((sd, sg) => ({ ankle: S.hip[sd].clone().sub(S.up.clone().multiplyScalar(B.Lleg * .995)), pole: S.fwd.clone(), fr: 0 })),
      arms: S => ({ l: { grip: [S.sh.l.x - B.Lfa - .02, .0, S.sh.l.z + .03], u: [-1, 0, 0], w: [0, 0, -1], hand: "flat", pole: [0, -1, .2] }, r: { grip: S.sh.r.clone().add(V(0, B.R * .95, 0)), w: "wfwd", hand: "open", pole: [0, 0, -1] } }),
      props: () => [{ id: "mat", type: "mat", s: [.8, 1.9], c: [0, 0, -.2] }] }; } },
  "Dead bug": { mus: ["abs"], ph: ["prawa ręka, lewa noga", "lewa ręka, prawa noga"], dur: [1.6, 1.6], cycle: true, cam: { t: [0, .35, -.1], d: 3.2, yaw: 75, pitch: 22 }, pose: (t, B) => {
    const s = Math.sin(t * Math.PI * 2), a = Math.max(0, s), b = Math.max(0, -s);
    return { anchor: { hip: [0, .11, .1] }, pelvis: { pitch: -90 }, torso: { pitch: -90 }, head: 10,
      legs: { l: { flex: L(90, 18, a), knee: L(90, 4, a), abd: 4, fr: 10 }, r: { flex: L(90, 18, b), knee: L(90, 4, b), abd: 4, fr: 10 } },
      arms: { l: { flex: L(88, 172, b), abd: 6, elbow: 5, pr: 90, hand: "open" }, r: { flex: L(88, 172, a), abd: 6, elbow: 5, pr: 90, hand: "open" } },
      props: () => [{ id: "mat", type: "mat", s: [.8, 1.9], c: [0, 0, -.1] }] }; } },
  "Pallof press": { mus: ["obliques", "abs"], ph: ["wypchnij", "przyciągnij"], dur: [1.3, 1.6], cam: { t: [.3, 1.1, .3], d: 4, yaw: 30, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, B.hipY - .05, -.02] }, torso: { pitch: 2 }, legs: flatLegs(.2, B.ankZ, [.2, 0, 1]),
      arms: S => { const c = V(0, S.shMid.y - .14, L(S.shMid.z + .17, S.shMid.z + .52, k)); S.h = c; return both((sd, sg) => ({ grip: c.clone().add(V(sg * .025, 0, 0)), u: [-sg * .5, .2, 1], w: "wup", hand: "bar", pole: [sg * .3, -1, -.3] })); },
      props: S => [{ id: "col", type: "column", c: [1.1, 0, .35], h: 2.2, py: 1.22, pz: 0 }, { id: "cab", type: "line", a: [1.05, 1.22, .35], b: S.h }] }; } },
  /* --- nowe (partie) --- */
  "Uginanie ramion ze sztangą": { mus: ["biceps", "forearms"], ph: ["w górę", "w dół"], dur: [1.3, 1.8], pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 0 }, legs: flatLegs(.13, B.ankZ),
      arms: both((sd, sg) => ({ flex: L(2, 14, k), abd: 9, elbow: L(6, 136, k), pr: 0, hand: "bar" })),
      props: S => { const b = S.grip.l.clone().add(S.grip.r).multiplyScalar(.5); return [{ id: "bar", type: "bar", c: b, len: 1.3, empty: true }, ...[-1, 1].map(x => ({ id: "pl" + x, type: "cyl", m: "plate", r: .13, l: .04, c: b.clone().add(V(x * .5, 0, 0)), axis: [1, 0, 0] }))]; } }; } },
  "Uginanie młotkowe": { mus: ["biceps", "forearms"], ph: ["w górę", "w dół"], dur: [1.3, 1.8], pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 0 }, legs: flatLegs(.13, B.ankZ),
      arms: both((sd, sg) => ({ flex: L(2, 12, k), abd: 6, elbow: L(6, 132, k), pr: 90, hand: "bar" })),
      props: S => dbsAtGrips(S) }; } },
  "Uginanie ramion na wyciągu": { mus: ["biceps", "forearms"], ph: ["w górę", "w dół"], dur: [1.3, 1.8], fy: 30, cam: { t: [0, 1.0, .2], d: 3.9, yaw: 60, pitch: 8 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 0 }, legs: flatLegs(.13, B.ankZ),
      arms: both((sd, sg) => ({ flex: L(4, 14, k), abd: 7, elbow: L(6, 136, k), pr: 0, hand: "bar" })),
      props: S => { const b = S.grip.l.clone().add(S.grip.r).multiplyScalar(.5); return [{ id: "col", type: "column", c: [0, 0, .62], h: 2.2, py: .18, pz: -.1 }, { id: "cab", type: "line", a: [0, .18, .52], b }, { id: "bar", type: "bar", c: b, len: .5, empty: true }]; } }; } },
  "Uginanie na ławce skośnej": { mus: ["biceps", "forearms"], ph: ["w górę", "w dół"], dur: [1.3, 1.9], cam: { t: [0, .85, 0], d: 3.6, yaw: 75, pitch: 8 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .55, .05] }, pelvis: { pitch: -20 }, torso: { pitch: -35 }, head: 8, legs: both((sd, sg) => ({ ankle: [sg * .2, B.ankY, .5], pole: [sg * .2, .3, 1] })),
      arms: both((sd, sg) => ({ flex: L(-33, -22, k), abd: 9, elbow: L(5, 128, k), pr: 4, hand: "bar" })),
      props: S => [{ id: "seat", type: "box", s: [.4, .08, .4], c: [0, .43, .08] }, { id: "sfr", type: "box", m: "frame", s: [.08, .4, .08], c: [0, .2, .05] },
        { id: "back", type: "box", s: [.32, .95, .08], c: S.shMid.clone().sub(S.fwd.clone().multiplyScalar(.15)).sub(S.up.clone().multiplyScalar(.28)), q: S.T }, ...dbsAtGrips(S)] }; } },
  "Wyciskanie wąsko": { mus: ["triceps", "chest", "delts"], ph: ["w dół", "w górę"], dur: [1.8, 1.2], cam: { t: [0, .62, -.1], d: 3.3, yaw: 70, pitch: 18 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .54, .22] }, pelvis: { pitch: -90 }, torso: { pitch: -86 }, head: 4,
      legs: both((sd, sg) => ({ ankle: [sg * .26, B.ankY, .64], pole: [sg * .4, 1, .3] })),
      arms: S => { const sx = S.shMid; const y = L(sx.y + B.R * .93, sx.y + .11, k), z = L(sx.z + .03, sx.z + .19, k); S.bar = V(0, y, z);
        return both((sd, sg) => ({ grip: [sg * .2, y, z], u: [0, .75, -.66], w: "med", pole: [sg * .2, -1, .95] })); },
      props: S => [{ id: "bench", type: "bench", c: [0, .44, -.1], len: 1.25, dir: "z" }, { id: "bar", type: "bar", c: S.bar }] }; } },
  "Wyciskanie francuskie": { mus: ["triceps"], ph: ["w dół", "w górę"], dur: [1.8, 1.3], cam: { t: [0, .7, -.15], d: 3.3, yaw: 75, pitch: 16 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .54, .22] }, pelvis: { pitch: -90 }, torso: { pitch: -86 }, head: 4,
      legs: both((sd, sg) => ({ ankle: [sg * .26, B.ankY, .64], pole: [sg * .4, 1, .3] })),
      arms: both((sd, sg) => ({ flex: 104, abd: 6, elbow: L(6, 112, k), pr: 165, hand: "bar" })),
      props: S => { const b = S.grip.l.clone().add(S.grip.r).multiplyScalar(.5); return [{ id: "bench", type: "bench", c: [0, .44, -.1], len: 1.25, dir: "z" }, { id: "bar", type: "bar", c: b, len: 1.2, empty: true }, ...[-1, 1].map(x => ({ id: "pl" + x, type: "cyl", m: "plate", r: .12, l: .04, c: b.clone().add(V(x * .46, 0, 0)), axis: [1, 0, 0] }))]; } }; } },
  "Prostowanie ramienia w opadzie": { mus: ["triceps"], ph: ["prostuj", "ugnij"], dur: [1.2, 1.7], cam: { t: [0, .75, .15], d: 3.3, yaw: -75, pitch: 12 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .9, 0] }, pelvis: { pitch: 72, roll: -4 }, torso: { pitch: 80 }, head: -12,
      legs: { l: { ankle: [.16, .47, -.42], pole: [0, -1, .3], fr: 80 }, r: { ankle: [-.3, B.ankY, .05], pole: [-.2, 0, 1] } },
      arms: S => ({ l: { grip: [S.sh.l.x + .03, .45, S.sh.l.z + .04], u: [0, 0, 1], w: "med", hand: "flat", pole: [.3, .2, -1] },
        r: { flex: -4, abd: 6, elbow: L(96, 4, k), pr: 90, hand: "bar" } }),
      props: S => [{ id: "bench", type: "bench", c: [.18, .42, .2], len: 1.25, dir: "z", h: .42 }, { id: "dbr", type: "db", c: S.grip.r, axis: S.wvec.r }] }; } },
  "Pompki wąskie": { mus: ["triceps", "chest", "delts"], ph: ["w dół", "w górę"], dur: [1.6, 1.1], cam: { t: [0, .3, 0], d: 4.0, yaw: 70, pitch: 14 }, pose: (t, B) => {
    const k = sm(t), Lb = B.shAnk - .02, ay = .1, sy = L(.03 + B.Rw * .98, .21, k), az = .57 - Math.sqrt(Lb * Lb - (.03 + B.Rw * .98 - ay) ** 2), sz = az + Math.sqrt(Math.max(0, Lb * Lb - (sy - ay) ** 2)), phi = Math.atan2(sz - az, sy - ay) / DEG;
    return { anchor: { shoulder: [0, sy, sz] }, pelvis: { pitch: phi }, torso: { pitch: phi }, head: -20,
      legs: S => both((sd, sg) => ({ ankle: S.hip[sd].clone().sub(S.up.clone().multiplyScalar(B.Lleg * .995)).add(V(-sg * .03, 0, 0)), pole: [0, -1, 0], fr: 10 })),
      arms: both((sd, sg) => ({ grip: [sg * .15, .0, .57], u: [-sg * .15, 0, 1], w: "med", hand: "flat", pole: [sg * .2, 0, -1] })),
      props: () => [{ id: "mat", type: "mat", s: [.8, 1.9], c: [0, 0, -.2] }] }; } },
  "Unoszenie hantli bokiem": { mus: ["delts", "traps"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], fy: 0, cam: { t: [0, 1.15, 0], d: 4.2, yaw: 25, pitch: 6 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 2 }, legs: flatLegs(.13, B.ankZ),
      arms: both((sd, sg) => ({ flex: L(8, 22, k), abd: L(10, 84, k), elbow: 16, pr: 90, hand: "bar" })),
      props: S => dbsAtGrips(S) }; } },
  "Unoszenie hantli w przód": { mus: ["delts"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], cam: { t: [0, 1.15, .1], d: 4.2, yaw: 65, pitch: 6 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 0 }, legs: flatLegs(.13, B.ankZ),
      arms: both((sd, sg) => ({ flex: L(4, 88, k), abd: 9, elbow: 12, pr: 150, hand: "bar" })),
      props: S => dbsAtGrips(S) }; } },
  "Arnoldki": { mus: ["delts", "triceps"], ph: ["w górę", "w dół"], dur: [1.5, 1.9], cam: { t: [0, 1.15, 0], d: 4.4, yaw: 40, pitch: 6 }, pose: (t, B) => {
    const k = sm(t), th = Math.PI * sm(Math.min(1, k * 1.6));
    return { anchor: STAND(B), torso: { pitch: -2 }, legs: flatLegs(.13, B.ankZ),
      arms: S => both((sd, sg) => { const s = S.sh[sd], a = V(sg * .12, s.y + .12, s.z + .17), m = V(sg * .3, s.y + .24, s.z + .06), e = reachUp(S, sd, sg * .15, s.z, 1.0);
        const g = k < .5 ? a.clone().lerp(m, k * 2) : m.clone().lerp(e, k * 2 - 1);
        return { grip: g, u: [0, 1, 0], w: [sg * Math.cos(th), 0, Math.sin(th)], pole: LV([sg * .3, -1, .7], [sg, 0, 0], k) }; }),
      props: S => dbsAtGrips(S) }; } },
  "Unoszenie ramienia bokiem na wyciągu": { mus: ["delts"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], fy: 0, cam: { t: [0, 1.1, 0], d: 4.2, yaw: 20, pitch: 8 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 2, roll: -3 }, legs: flatLegs(.13, B.ankZ),
      arms: { l: { flex: L(14, 22, k), abd: L(-6, 84, k), elbow: 14, pr: 90, hand: "bar" }, r: { grip: [-.62, 1.15, .05], u: [0, 1, 0], w: "wfwd", hand: "bar", pole: [-.3, -1, -.3] } },
      props: S => [{ id: "col", type: "column", c: [-.7, 0, .05], h: 2.2, py: .16, pz: .08 }, { id: "cab", type: "line", a: [-.7, .16, .13], b: S.grip.l }, { id: "hd", type: "cyl", m: "dark", r: .018, l: .12, c: S.grip.l, axis: S.wvec.l }] }; } },
  "Odwrotne rozpiętki w opadzie": { mus: ["reardelts", "traps"], ph: ["rozłóż", "zbliż"], dur: [1.2, 1.8], fy: 0, cam: { t: [0, .95, .1], d: 3.9, yaw: 25, pitch: 16 }, pose: (t, B) => {
    const k = sm(t), K = V(0, B.ankY + B.Ls * Math.cos(10 * DEG), B.ankZ + B.Ls * Math.sin(10 * DEG)), hz = -.22, th = Math.asin((K.z - hz) / B.Lt), H = V(0, K.y + B.Lt * Math.cos(th), hz);
    return { anchor: { hip: H }, pelvis: { pitch: 64 }, torso: { pitch: 72 }, head: -28, legs: both((sd, sg) => ({ ankle: [sg * .14, B.ankY, B.ankZ], pole: [sg * .15, 0, 1] })),
      arms: both((sd, sg) => ({ flex: L(74, 4, k), abd: 86, elbow: 16, pr: 90, hand: "bar" })),
      props: S => dbsAtGrips(S) }; } },
  "Wyciskanie sztangi na ławce skośnej": { mus: ["chest", "delts", "triceps"], ph: ["w dół", "w górę"], dur: [1.8, 1.2], cam: { t: [0, .9, -.1], d: 3.6, yaw: 70, pitch: 12 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .56, .12] }, pelvis: { pitch: -50 }, torso: { pitch: -60 }, head: 6, legs: both((sd, sg) => ({ ankle: [sg * .26, B.ankY, .58], pole: [sg * .35, .6, .6] })),
      arms: S => { const s = S.shMid, top = V(0, s.y + B.R * .93, s.z + .02), bot = s.clone().add(S.fwd.clone().multiplyScalar(.15)).add(S.up.clone().multiplyScalar(-.11)); const c = top.lerp(bot, k); S.bar = c;
        return both((sd, sg) => ({ grip: c.clone().add(V(sg * .28, 0, 0)), u: S.up.clone().multiplyScalar(.75).sub(S.fwd.clone().multiplyScalar(.66)), w: "med", pole: [sg * .6, -1, .1] })); },
      props: S => [{ id: "seat", type: "box", s: [.36, .08, .4], c: [0, .44, .16] }, { id: "sfr", type: "box", m: "frame", s: [.08, .42, .08], c: [0, .21, .14] },
        { id: "back", type: "box", s: [.32, 1.0, .08], c: S.shMid.clone().sub(S.fwd.clone().multiplyScalar(.15)).sub(S.up.clone().multiplyScalar(.24)), q: S.T }, { id: "bar", type: "bar", c: S.bar }] }; } },
  "Wyciskanie hantli na ławce skośnej": { mus: ["chest", "delts", "triceps"], ph: ["w dół", "w górę"], dur: [1.8, 1.2], cam: { t: [0, .9, -.1], d: 3.6, yaw: 70, pitch: 12 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .56, .12] }, pelvis: { pitch: -50 }, torso: { pitch: -60 }, head: 6, legs: both((sd, sg) => ({ ankle: [sg * .26, B.ankY, .58], pole: [sg * .35, .6, .6] })),
      arms: S => both((sd, sg) => { const s = S.sh[sd], top = V(sg * .16, s.y + B.R * .93, s.z + .02), bot = s.clone().add(S.fwd.clone().multiplyScalar(.1)).add(S.up.clone().multiplyScalar(-.1)).add(V(sg * .1, 0, 0));
        return { grip: top.lerp(bot, k), u: S.up.clone().multiplyScalar(.75).sub(S.fwd.clone().multiplyScalar(.66)), w: "med", pole: [sg * .5, -1, .2] }; }),
      props: S => [{ id: "seat", type: "box", s: [.36, .08, .4], c: [0, .44, .16] }, { id: "sfr", type: "box", m: "frame", s: [.08, .42, .08], c: [0, .21, .14] },
        { id: "back", type: "box", s: [.32, 1.0, .08], c: S.shMid.clone().sub(S.fwd.clone().multiplyScalar(.15)).sub(S.up.clone().multiplyScalar(.24)), q: S.T }, ...dbsAtGrips(S)] }; } },
  "Rozpiętki z hantlami": { mus: ["chest", "delts"], ph: ["w dół", "w górę"], dur: [1.8, 1.3], fy: 0, cam: { t: [0, .7, -.1], d: 3.5, yaw: 35, pitch: 26 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .54, .22] }, pelvis: { pitch: -90 }, torso: { pitch: -86 }, head: 4,
      legs: both((sd, sg) => ({ ankle: [sg * .26, B.ankY, .64], pole: [sg * .4, 1, .3] })),
      arms: both((sd, sg) => ({ flex: L(86, 6, k), abd: 78, elbow: 24, pr: 90, hand: "bar" })),
      props: S => [{ id: "bench", type: "bench", c: [0, .44, -.1], len: 1.25, dir: "z" }, ...dbsAtGrips(S)] }; } },
  "Pompki z nogami na podwyższeniu": { mus: ["chest", "triceps", "delts"], ph: ["w dół", "w górę"], dur: [1.6, 1.1], cam: { t: [0, .4, -.1], d: 4.0, yaw: 70, pitch: 12 }, pose: (t, B) => {
    const k = sm(t), Lb = B.shAnk - .02, ay = .5, s0 = .03 + B.Rw * .98, sy = L(s0, .21, k), az = .57 - Math.sqrt(Lb * Lb - (s0 - ay) ** 2), sz = az + Math.sqrt(Math.max(0, Lb * Lb - (sy - ay) ** 2)), phi = Math.atan2(sz - az, sy - ay) / DEG;
    return { anchor: { shoulder: [0, sy, sz] }, pelvis: { pitch: phi }, torso: { pitch: phi }, head: -20,
      legs: S => both((sd, sg) => ({ ankle: S.hip[sd].clone().sub(S.up.clone().multiplyScalar(B.Lleg * .995)).add(V(-sg * .03, 0, 0)), pole: [0, -1, 0], fr: 10 })),
      arms: both((sd, sg) => ({ grip: [sg * .27, .0, .57], u: [0, 0, 1], w: "med", hand: "flat", pole: [sg * .6, 0, -1] })),
      props: () => [{ id: "mat", type: "mat", s: [.8, 1.0], c: [0, 0, .35] }, { id: "bench", type: "bench", c: [0, .44, az - .02], len: .5, dir: "x", wid: .38 }] }; } },
  "Wiosłowanie z oparciem na ławce": { mus: ["lats", "traps", "reardelts"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], cam: { t: [0, .8, .2], d: 3.7, yaw: 70, pitch: 10 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: { hip: [0, .86, -.12] }, pelvis: { pitch: 40 }, torso: { pitch: 55 }, head: -25, legs: both((sd, sg) => ({ ankle: [sg * .2, B.ankY, -.38], pole: [sg * .2, 0, 1] })),
      arms: S => both((sd, sg) => { const s = S.sh[sd], a = hang(S, sd, s.x + sg * .02, s.z + .03, .995), b = s.clone().add(V(sg * .05, -.18, -.27)); return { grip: a.lerp(b, k), w: "wfwd", pole: [sg * .6, .5, -1] }; }),
      props: S => { const pc = S.shMid.clone().add(S.fwd.clone().multiplyScalar(.16)).sub(S.up.clone().multiplyScalar(.27)), pb = pc.clone().sub(S.up.clone().multiplyScalar(.36)).add(S.fwd.clone().multiplyScalar(.05));
        return [{ id: "pad", type: "box", s: [.34, .8, .08], c: pc, q: S.T }, { id: "pst", type: "rod", r: .03, a: [0, .03, pb.z + .05], b: pb }, { id: "base", type: "box", m: "frame", s: [.5, .05, .12], c: [0, .025, pb.z + .05] }, ...dbsAtGrips(S)]; } }; } },
  "Ściąganie drążka prostymi rękami": { mus: ["lats"], ph: ["w dół", "w górę"], dur: [1.3, 1.8], cam: { t: [0, 1.25, .3], d: 4.2, yaw: 70, pitch: 8 }, pose: (t, B) => {
    const k = sm(t), K = V(0, B.ankY + B.Ls * Math.cos(10 * DEG), B.ankZ + B.Ls * Math.sin(10 * DEG)), hz = -.1, th = Math.asin((K.z - hz) / B.Lt), H = V(0, K.y + B.Lt * Math.cos(th), hz);
    return { anchor: { hip: H }, pelvis: { pitch: 20 }, torso: { pitch: 26 }, head: -10, legs: both((sd, sg) => ({ ankle: [sg * .14, B.ankY, B.ankZ], pole: [sg * .15, 0, 1] })),
      arms: both((sd, sg) => ({ flex: L(140, 22, k), abd: 6, elbow: 12, pr: 170, hand: "bar" })),
      props: S => { const b = S.grip.l.clone().add(S.grip.r).multiplyScalar(.5); return [{ id: "col", type: "column", c: [0, 0, .95], h: 2.3, py: 2.15, pz: -.1 }, { id: "cab", type: "line", a: [0, 2.15, .85], b }, { id: "bar", type: "bar", c: b, len: .75, empty: true }]; } }; } },
  "Wiosłowanie odwrotne": { mus: ["lats", "traps", "biceps"], ph: ["w górę", "w dół"], dur: [1.2, 1.8], cam: { t: [0, .6, .3], d: 3.9, yaw: 75, pitch: 10 }, pose: (t, B) => {
    const k = sm(t), by = .95, Lb = B.shAnk - .02, ay = .08, sy = L(by - B.R * .97, by - .15, k), sz = L(0, -.1, k), az = sz + Math.sqrt(Math.max(0, Lb * Lb - (sy - ay) ** 2)), phi = -Math.atan2(az - sz, sy - ay) / DEG;
    return { anchor: { shoulder: [0, sy, sz] }, pelvis: { pitch: phi }, torso: { pitch: phi }, head: L(0, 8, k),
      legs: S => both((sd, sg) => ({ ankle: S.hip[sd].clone().sub(S.up.clone().multiplyScalar(B.Lleg * .995)).add(V(-sg * .03, 0, 0)), pole: [0, 1, 0], fr: -20 })),
      arms: both((sd, sg) => ({ grip: [sg * .32, by, 0], w: "med", u: [0, 0, -1], pole: [sg * .8, -1, .2] })),
      props: () => [{ id: "pu", type: "pullup", y: by, w: 1.4 }] }; } },
  "Szrugsy": { mus: ["traps"], ph: ["w górę", "w dół"], dur: [1.1, 1.5], cam: { t: [0, 1.15, 0], d: 3.9, yaw: 40, pitch: 6 }, pose: (t, B) => {
    const k = sm(t);
    return { anchor: STAND(B), torso: { pitch: 0 }, shrug: L(0, 24, k), legs: flatLegs(.13, B.ankZ),
      arms: both((sd, sg) => ({ flex: 2, abd: 7, elbow: 6, pr: 90, hand: "bar" })), props: S => dbsAtGrips(S) }; } },
  "Hiperekstensje": { mus: ["lowback", "glutes", "hams"], ph: ["w górę", "w dół"], dur: [1.4, 1.8], cam: { t: [0, .8, .1], d: 3.8, yaw: 80, pitch: 8 }, pose: (t, B) => {
    const k = sm(1 - t), H = V(0, 1.0, 0), lg = V(0, -Math.cos(45 * DEG), -Math.sin(45 * DEG));
    return { anchor: { hip: H }, pelvis: { pitch: L(45, 105, k) }, torso: { pitch: L(45, 128, k) }, head: L(0, 10, k),
      legs: both((sd, sg) => ({ ankle: H.clone().add(lg.clone().multiplyScalar(B.Lleg * .99)).add(V(sg * .1, 0, 0)), pole: [0, .7, .7], fr: 0 })),
      arms: both((sd, sg) => ({ flex: 30, abd: 30, elbow: 140, pr: 60, hand: "fist" })),
      props: S => { const pn = V(0, .7071, -.7071), pc = S.hipMid.clone().add(lg.clone().multiplyScalar(.16)).add(pn.clone().multiplyScalar(-.13)), fc = S.ank.l.clone().add(S.ank.r).multiplyScalar(.5).add(lg.clone().multiplyScalar(.07)).add(pn.clone().multiplyScalar(.04)); fc.x = 0;
        return [{ id: "pad", type: "cyl", r: .07, l: .42, c: pc, axis: [1, 0, 0] }, { id: "fp", type: "box", m: "frame", s: [.4, .04, .2], c: fc, rx: 45 }, { id: "rl", type: "rod", r: .025, a: [0, .05, fc.z], b: fc }, { id: "rp", type: "rod", r: .025, a: [0, .05, pc.z], b: pc }, { id: "base", type: "box", m: "frame", s: [.12, .06, Math.abs(pc.z - fc.z) + .3], c: [0, .03, (pc.z + fc.z) / 2] }]; } }; } },
  "Unoszenie nóg w zwisie": { mus: ["abs"], ph: ["w górę", "w dół"], dur: [1.4, 1.9], cam: { t: [0, 1.6, 0], d: 4.6, yaw: 70, pitch: 6 }, pose: (t, B) => {
    const k = sm(t), by = 2.45, sy = by - Math.sqrt((B.R * .99) ** 2 - .14 ** 2);
    return { anchor: { shoulder: [0, sy, L(0, -.05, k)] }, pelvis: { pitch: L(0, -16, k) }, torso: { pitch: L(0, -6, k) }, head: 0,
      legs: both((sd, sg) => ({ flex: L(4, 108, k), knee: L(6, 85, k), abd: 3, fr: L(5, 20, k) })),
      arms: S => both((sd, sg) => ({ grip: [sg * .33, by, 0], w: "med", pole: [sg * 1, -.6, .25] })),
      props: () => [{ id: "pu", type: "pullup", y: by, w: 1.4 }] }; } },
  "Rollout z kółkiem": { mus: ["abs", "lats"], ph: ["wyjedź", "wróć"], dur: [1.8, 1.6], cam: { t: [0, .45, .5], d: 3.8, yaw: 78, pitch: 12 }, pose: (t, B) => {
    const k = sm(t), tha = L(14, 55, k) * DEG, H = V(0, .09 + B.Lt * Math.cos(tha), B.Lt * Math.sin(tha));
    return { anchor: { hip: H }, pelvis: { pitch: L(40, 62, k) }, torso: { pitch: L(70, 80, k) }, head: -18,
      legs: both((sd, sg) => ({ ankle: [sg * .12, .08, -B.Ls * .97], pole: [0, -1, .6], fr: 60 })),
      arms: S => { const g = both((sd, sg) => { const s = S.sh[sd], R = B.R * .985, dy = s.y - .1; return { grip: V(sg * .07, .1, s.z + Math.sqrt(Math.max(.0025, R * R - dy * dy - .0016))), u: "auto", w: "med", pole: [sg * .3, 1, 0] }; }); S.wh = g.l.grip.clone().add(g.r.grip).multiplyScalar(.5); return g; },
      props: S => [{ id: "mat", type: "mat", s: [.8, 2.2], c: [0, 0, .4] }, { id: "wh", type: "cyl", m: "dark", r: .09, l: .07, c: S.wh.clone().setY(.09), axis: [1, 0, 0] }, { id: "ax", type: "cyl", m: "steel", r: .014, l: .32, c: S.wh.clone().setY(.09), axis: [1, 0, 0] }] }; } },
  "Brzuszki na wyciągu": { mus: ["abs"], ph: ["zwiń", "wróć"], dur: [1.3, 1.7], cam: { t: [0, .8, .3], d: 3.8, yaw: 78, pitch: 8 }, pose: (t, B) => {
    const k = sm(t), H = V(0, .08 + B.Lt * .985, .02);
    return { anchor: { hip: H }, pelvis: { pitch: L(14, 26, k) }, torso: { pitch: L(28, 92, k) }, head: L(0, 18, k),
      legs: both((sd, sg) => ({ ankle: [sg * .13, .08, -B.Ls * .97], pole: [sg * .1, -1, .5], fr: 60 })),
      arms: S => both((sd, sg) => ({ grip: S.sh[sd].clone().add(S.up.clone().multiplyScalar(.16)).add(S.fwd.clone().multiplyScalar(.1)).add(S.side.clone().multiplyScalar(-sg * .08)), u: S.up.clone().multiplyScalar(-1), w: "fwd", hand: "bar", pole: [sg, -.3, .3] })),
      props: S => [{ id: "mat", type: "mat", s: [.8, 1.4], c: [0, 0, .1] }, { id: "col", type: "column", c: [0, 0, 1.0], h: 2.3, py: 2.1, pz: -.1 }, { id: "c1", type: "line", a: [0, 2.1, .9], b: S.grip.l }, { id: "c2", type: "line", a: [0, 2.1, .9], b: S.grip.r }] }; } },
  "Hollow body": { mus: ["abs"], ph: ["trzymaj", "trzymaj"], dur: [2, 2], cam: { t: [0, .3, -.1], d: 3.4, yaw: 75, pitch: 14 }, pose: (t, B) => {
    const w = .5 - .5 * Math.cos(t * Math.PI);
    return { anchor: { hip: [0, .11, .1] }, pelvis: { pitch: -90 }, torso: { pitch: -72 }, head: 14,
      legs: both((sd, sg) => ({ flex: L(22, 27, w), knee: 2, abd: 2, fr: -30 })),
      arms: both((sd, sg) => ({ flex: L(178, 173, w), abd: 8, elbow: 4, pr: 90, hand: "open" })),
      props: () => [{ id: "mat", type: "mat", s: [.8, 1.9], c: [0, 0, -.1] }] }; } },
  "Wspięcia na palce na prasie": { mus: ["calves"], ph: ["w górę", "w dół"], dur: [1.1, 1.6], fy: 40, cam: { t: [0, .8, .35], d: 4.2, yaw: 80, pitch: 10 }, pose: (t, B) => {
    const k = sm(t), dv = V(0, .62, .78).normalize(), hip = V(0, .5, 0), a = L(-140, -98, k), fv = B.footVec.clone().applyQuaternion(Rx(a)), Lc = B.Lleg * .985, d = dv.dot(fv), s = d + Math.sqrt(Math.max(0, d * d - fv.lengthSq() + Lc * Lc)), ball = hip.clone().add(dv.clone().multiplyScalar(s));
    return { anchor: { hip }, pelvis: { pitch: -55 }, torso: { pitch: -60 }, head: 35,
      legs: both((sd, sg) => ({ ball: ball.clone().add(V(sg * .14, 0, 0)), fp: a, pole: [sg * .2, .78, -.62] })),
      arms: both((sd, sg) => ({ grip: [sg * .3, .5, .08], u: [0, -.2, 1], w: "wup", pole: [sg, -.5, -.3] })),
      props: S => { const pc = ball.clone().add(dv.clone().multiplyScalar(.035)).add(V(0, .78, -.62).multiplyScalar(.26)); return [{ id: "back", type: "box", s: [.5, .85, .1], c: [0, .62, -.38], rx: -60 }, { id: "seat", type: "box", s: [.5, .1, .4], c: [0, .4, -.05], rx: -10 }, { id: "fr", type: "box", m: "frame", s: [.1, .35, .1], c: [0, .18, -.1] },
        { id: "plat", type: "box", m: "frame", s: [.62, .7, .06], c: pc, rx: -38.5 }, { id: "rail1", type: "box", m: "iron", s: [.05, .05, 1.3], c: [.46, .66, .72], rx: -38.5 }, { id: "rail2", type: "box", m: "iron", s: [.05, .05, 1.3], c: [-.46, .66, .72], rx: -38.5 }]; } }; } },
  "Wspięcia jednonóż z hantlem": { mus: ["calves"], ph: ["w górę", "w dół"], dur: [1.1, 1.6], cam: { t: [0, .95, 0], d: 3.9, yaw: 70, pitch: 6 }, pose: (t, B) => {
    const k = sm(t), a = L(-16, 32, k), Ab = V(.1, .12 + B.ballY, .12).sub(B.footVec.clone().applyQuaternion(Rx(a)));
    return { anchor: { hip: [0, Ab.y + B.Lleg - .006, Ab.z - .02] }, pelvis: { roll: 2 }, legs: { l: { ball: [.1, .12 + B.ballY, .12], fp: a, pole: [.1, 0, 1] }, r: { flex: -4, knee: 70, abd: 2, fr: 20 } },
      arms: { l: { flex: 3, abd: 7, elbow: 8, pr: 90, hand: "bar" }, r: { grip: [-.55, 1.3, .14], u: [0, 1, 0], w: "wfwd", hand: "flat", pole: [-.3, -1, -.2] } },
      props: S => [{ id: "step", type: "box", m: "iron", s: [.6, .12, .32], c: [0, .06, .01] }, { id: "wall", type: "box", m: "frame", s: [.04, 1.7, .45], c: [-.6, .85, .14] }, { id: "dbl", type: "db", c: S.grip.l, axis: S.wvec.l }] }; } }

};

/* ---------- przeglądarka ---------- */
const st = { R: null, scene: null, cam: null, models: {}, cur: null, raf: 0 };
let BASE = "models/";
function loadModel(av) {
  if (st.models[av]) return st.models[av];
  st.models[av] = new Promise((res, rej) => new T3.GLTFLoader().load(BASE + av + ".glb", g => { applyLook(g.scene, LOOKS[av]); res({ g, root: g.scene, rig: makeRig(g.scene, g), hl: {} }); }, undefined, rej));
  return st.models[av];
}
function ensureGL() {
  if (st.R) return;
  const R = new T3.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: !!window.__ANIMTEST });
  R.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); R.outputEncoding = T3.sRGBEncoding; R.shadowMap.enabled = true; R.shadowMap.type = T3.PCFSoftShadowMap;
  const sc = new T3.Scene(); sc.add(new T3.HemisphereLight(0xffffff, 0x9a9080, .7));
  const dl = new T3.DirectionalLight(0xffffff, .95); dl.position.set(1.6, 3.4, 2.4); dl.castShadow = true; dl.shadow.mapSize.set(1024, 1024); Object.assign(dl.shadow.camera, { left: -1.8, right: 1.8, top: 2.6, bottom: -1.2 }); sc.add(dl);
  const d2 = new T3.DirectionalLight(0xfff2e6, .3); d2.position.set(-2, 1.5, -2); sc.add(d2);
  const fl = new T3.Mesh(new T3.PlaneGeometry(10, 10), new T3.ShadowMaterial({ opacity: .18 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; sc.add(fl);
  st.R = R; st.scene = sc; st.cam = new T3.PerspectiveCamera(30, 1, .05, 50); st.props = new T3.Group(); sc.add(st.props);
}
function setHL(mo, name, amt) {
  const ex = EX[name], key = name;
  if (!mo.hl[key]) { mo.hl[key] = []; mo.root.traverse(o => { if (o.isSkinnedMesh && ["skin", "shirt", "shorts"].includes(o.userData.part)) { const a = o.geometry.attributes.color; mo.hl[key].push({ a, base: mo.hl.__base && mo.hl.__base.get(o) || Float32Array.from(a.array), f: muscleWeights(o, mo.rig, ex.mus || []) }); } }); if (!mo.hl.__base) { mo.hl.__base = new Map(); let i = 0; mo.root.traverse(o => { if (o.isSkinnedMesh && ["skin", "shirt", "shorts"].includes(o.userData.part)) mo.hl.__base.set(o, mo.hl[key][i++].base); }); } }
  for (const h of mo.hl[key]) { const a = h.a.array, is = h.a.itemSize; for (let i = 0; i < h.f.length; i++) { const t = h.f[i] * amt; for (let c = 0; c < 3; c++) { const b = h.base[i * 3 + c]; a[i * is + c] = t ? b + ([HLCOL.r, HLCOL.g, HLCOL.b][c] - b) * t : b; } } h.a.needsUpdate = true; }
}
function mount(el, name, opts = {}) {
  unmount(); ensureGL();
  const ex = EX[name]; if (!ex) return;
  const LS_ = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let av = opts.avatar || LS_.get("rozpiska.avatar") || "trener";
  el.innerHTML = `<div class="anv"><div class="anv-top"><div class="anv-seg" role="group" aria-label="Postać"><button type="button" data-av="trener">Trener</button><button type="button" data-av="zwykly">Zwykły człowiek</button></div><span class="anv-st">Wczytywanie…</span></div>
  <div class="anv-c" aria-label="Animacja ćwiczenia ${name}. Przeciągnij, żeby obrócić." role="img"><span class="anv-hint">↔ Przeciągnij, żeby obrócić</span></div>
  <div class="anv-bot"><button type="button" class="anv-pp" aria-label="Pauza">❚❚</button><span class="anv-ph"></span><span class="anv-sp"></span><button type="button" class="anv-360" aria-pressed="false" title="Obracaj dookoła">360°</button><button type="button" data-v="side">Bok</button><button type="button" data-v="front">Przód</button></div>
  <div class="anv-m"><i></i>Pracują: ${(ex.mus || []).map(m => MUSPL[m]).join(", ")}</div></div>`;
  const box_ = el.querySelector(".anv-c"), stEl = el.querySelector(".anv-st"), phEl = el.querySelector(".anv-ph"), pp = el.querySelector(".anv-pp");
  box_.appendChild(st.R.domElement); st.R.domElement.style.cssText = "width:100%;height:100%;display:block;touch-action:pan-y";
  const cam0 = Object.assign({ t: [0, .9, 0], d: 3.7, yaw: 55, pitch: 8 }, ex.cam || {}); let yaw = cam0.yaw, pitch = cam0.pitch, spin = false, lastNow = 0, run = true, t0 = performance.now(), pauseAt = 0, mo = null, lastT = -1;
  const cur = st.cur = { el, name, alive: true };
  const setAv = a => { av = a; LS_.set("rozpiska.avatar", a); el.querySelectorAll("[data-av]").forEach(b => b.setAttribute("aria-pressed", b.dataset.av === a)); stEl.textContent = "Wczytywanie…";
    loadModel(a).then(m => { if (!cur.alive || av !== a) return; if (mo) st.scene.remove(mo.root); mo = m; st.scene.add(m.root); setHL(m, name, .42); lastT = -1; stEl.textContent = ""; }).catch(() => { stEl.textContent = "Nie udało się wczytać postaci."; }); };
  el.querySelectorAll("[data-av]").forEach(b => b.onclick = () => setAv(b.dataset.av));
  const b360 = el.querySelector(".anv-360"), hint = el.querySelector(".anv-hint"), setSpin = v => { spin = v; b360.setAttribute("aria-pressed", v); };
  b360.onclick = () => { setSpin(!spin); if (hint) hint.style.opacity = 0; };
  el.querySelectorAll("[data-v]").forEach(b => b.onclick = () => { setSpin(false); pitch = cam0.pitch; yaw = b.dataset.v === "side" ? (cam0.yaw < 0 ? -90 : 90) : (ex.fy || 0); });
  pp.onclick = () => { run = !run; if (run) t0 += performance.now() - pauseAt; else pauseAt = performance.now(); pp.textContent = run ? "❚❚" : "▶"; pp.setAttribute("aria-label", run ? "Pauza" : "Odtwórz"); };
  let drag = null; const cv = st.R.domElement;
  cv.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, y0: yaw, p0: pitch, m: e.pointerType === "mouse" }; setSpin(false); if (hint) hint.style.opacity = 0; cv.setPointerCapture(e.pointerId); };
  cv.onpointermove = e => { if (!drag) return; yaw = drag.y0 - (e.clientX - drag.x) * .5; if (drag.m) pitch = Math.max(-5, Math.min(65, drag.p0 + (e.clientY - drag.y) * .3)); };
  cv.onpointerup = cv.onpointercancel = () => { drag = null; };
  st.props.clear(); const propObjs = {};
  const [d1, d2] = ex.dur || [1.5, 1.5], hold = ex.cycle ? 0 : .35, per = d1 + d2 + 2 * hold, ease = x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
  function phase(s) { if (ex.cycle) return [(s / per) % 1, ex.ph[((s / per) % 1) < .5 ? 0 : 1]]; const c = s % per; if (c < d1) return [ease(c / d1), ex.ph[0]]; if (c < d1 + hold) return [1, ex.ph[0]]; if (c < d1 + hold + d2) return [1 - ease((c - d1 - hold) / d2), ex.ph[1]]; return [0, ex.ph[1]]; }
  function frame(now) {
    if (!cur.alive) return;
    if (!document.body.contains(el)) { cur.stop(); return; }
    const dt = lastNow ? Math.min(.1, (now - lastNow) / 1000) : 0; lastNow = now; if (spin && !drag) yaw += dt * 30;
    const w = box_.clientWidth, h = box_.clientHeight;
    if (w && h && (cv.width !== Math.round(w * st.R.getPixelRatio()) || cv.height !== Math.round(h * st.R.getPixelRatio()))) { st.R.setSize(w, h, false); st.cam.aspect = w / h; st.cam.updateProjectionMatrix(); }
    if (mo) {
      const [t, p] = run ? phase((now - t0) / 1000) : [lastT < 0 ? (ex.cycle ? .25 : 1) : lastT, phEl.textContent];
      if (t !== lastT || window.__ANIMT != null) {
        const tt = window.__ANIMT != null ? window.__ANIMT : t;
        const sp = ex.pose(tt, mo.rig.B), S = mo.rig.pose(sp), props = sp.props ? sp.props(S) : [];
        for (const pr of props) { if (!propObjs[pr.id]) { propObjs[pr.id] = makeProp(pr); st.props.add(propObjs[pr.id]); } updateProp(propObjs[pr.id], pr); }
        lastT = t;
      }
      phEl.textContent = p;
    }
    const c = cam0, ty = toV(c.t), r = c.d, yw = yaw * DEG, pt = pitch * DEG;
    st.cam.position.set(ty.x + r * Math.sin(yw) * Math.cos(pt), ty.y + r * Math.sin(pt), ty.z + r * Math.cos(yw) * Math.cos(pt)); st.cam.lookAt(ty);
    if (w && h) st.R.render(st.scene, st.cam);
    st.raf = requestAnimationFrame(frame);
  }
  setAv(av); st.raf = requestAnimationFrame(frame);
  cur.stop = () => { cur.alive = false; cancelAnimationFrame(st.raf); if (mo) st.scene.remove(mo.root); st.props.clear(); };
}
function unmount(el) { if (!st.cur) return; if (el && st.cur.el !== el) return; if (st.cur.stop) st.cur.stop(); st.cur = null; }
window.RozAnim = { has: n => !!EX[n], list: () => Object.keys(EX), mount, unmount, setBase: b => { BASE = b; }, _EX: EX, _load: loadModel, _st: st, _mp: makeProp, _up: updateProp, _hl: setHL };
})();
