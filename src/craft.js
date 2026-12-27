// „მერანი“: a single-engine fighter with raised gull wings. Nose is -z, right is +x. The outer wings and the tail are separate, so they can come off.
import * as THREE from 'three';
import { LIGHT } from './land.js';

const lerp = (a, b, t) => a + (b - a) * t;
function mesh(P, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; }
function join(list) { const P = [], NN = [], I = []; let o = 0; for (const g of list) { const p = g.getAttribute('position'), n = g.getAttribute('normal'), ix = g.index ? g.index.array : [...Array(p.count).keys()]; P.push(...p.array); NN.push(...n.array); for (const i of ix) I.push(i + o); o += p.count; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setIndex(I); return g; }
// smooth body through sections [z, half width, half height, centre y, squareness]
function loft(S, R = 40, sub = 4) {
  const F = []; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < sub; j++) { const p0 = S[Math.max(0, i - 1)], p1 = S[i], p2 = S[i + 1], p3 = S[Math.min(S.length - 1, i + 2)], t = j / sub; F.push(p1.map((v, k) => k === 0 ? lerp(v, p2[0], t) : .5 * (2 * v + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * v + 4 * p2[k] - p3[k]) * t * t + (3 * v - p0[k] - 3 * p2[k] + p3[k]) * t ** 3))); } F.push(S.at(-1));
  const P = [], I = []; F.forEach(([z, w, h, y, n]) => { for (let k = 0; k < R; k++) { const a = k / R * 6.28318, c = Math.cos(a), s = Math.sin(a); P.push(Math.sign(c) * Math.abs(c) ** (2 / n) * w, y + Math.sign(s) * Math.abs(s) ** (2 / n) * h, z); } });
  for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < R; k++) { const a = i * R + k, b = i * R + (k + 1) % R; I.push(a, a + R, b, b, a + R, b + R); } const e = P.length / 3; P.push(0, S[0][3], S[0][0], 0, S.at(-1)[3], S.at(-1)[0]); const l = (F.length - 1) * R; for (let k = 0; k < R; k++) { I.push(e, k, (k + 1) % R); I.push(e + 1, l + (k + 1) % R, l + k); } return mesh(P, I);
}
// wing through stations [x, y, leading z, chord, thickness]; vertical = a fin (x and y swap)
function wing(S, side, { vertical = false, from = 0, to = 1, sub = 5 } = {}) {
  const F = []; for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < sub; j++) F.push(S[i].map((v, k) => lerp(v, S[i + 1][k], j / sub))); F.push(S.at(-1)); const M = 12, P = [], I = [], th = (u) => 5 * (.2969 * Math.sqrt(u) - .126 * u - .3516 * u * u + .2843 * u ** 3 - .1036 * u ** 4), us = [...Array(M + 1).keys()].map((k) => from + (to - from) * (1 - Math.cos(k / M * Math.PI)) / 2), ring = [...us.map((u) => [u, 1]), ...us.slice(1, -1).reverse().map((u) => [u, -1])], R = ring.length;
  for (const [x, y, z, c, t] of F) for (const [u, s] of ring) { const h = s * th(u) * c * t + (vertical ? 0 : .018 * c * Math.sin(u * 3.1416)); vertical ? P.push(h, y, z + u * c) : P.push(x * side, y + h, z + u * c); }
  const flip = vertical ? true : side < 0; for (let i = 0; i < F.length - 1; i++) for (let k = 0; k < R; k++) { const a = i * R + k, b = i * R + (k + 1) % R; flip ? I.push(a, a + R, b, b, a + R, b + R) : I.push(a, b, a + R, b, b + R, a + R); }
  for (const [o, d] of [[0, !flip], [(F.length - 1) * R, flip]]) for (let k = 1; k < R - 1; k++) d ? I.push(o, o + k + 1, o + k) : I.push(o, o + k, o + k + 1); const g = mesh(P, I); return g;
}
const rod = (x, y, z0, z1, r) => { const g = new THREE.CylinderGeometry(r, r, z1 - z0, 8); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g; };

const BODY = [[-5.62, .47, .49, -.02, 2], [-5.2, .60, .68, -.05, 2.2], [-4.3, .73, .88, -.08, 2.5], [-3, .79, .97, -.07, 2.6], [-1.6, .82, 1.02, -.03, 2.6], [0, .81, 1.02, .02, 2.5], [1.6, .72, .93, .09, 2.3], [3.4, .52, .70, .17, 2.1], [5.2, .30, .44, .27, 2], [6.4, .14, .25, .34, 2], [6.9, .03, .07, .38, 2]];
const WINGS = [[.5, -.52, -2.35, 3.5, .15], [1.5, -.30, -2.25, 3.25, .145], [2.6, .16, -2.12, 2.95, .135], [3.3, .36, -2.02, 2.78, .13]], OUT = [[3.3, .36, -2.02, 2.78, .13], [4.8, .47, -1.80, 2.36, .12], [6.2, .57, -1.52, 1.88, .11], [7.3, .65, -1.22, 1.36, .1], [7.95, .69, -.94, .88, .09], [8.25, .71, -.68, .42, .08]];
const STAB = [[.1, .44, 4.75, 1.75, .1], [1.6, .47, 5.0, 1.4, .09], [2.6, .49, 5.3, .98, .08], [3.02, .5, 5.62, .46, .07]], FIN = [[0, .45, 4.55, 2.25, .1], [0, 1.2, 4.95, 1.85, .09], [0, 1.95, 5.42, 1.3, .08], [0, 2.42, 5.86, .66, .07]];

let GEO; const geo = () => GEO ||= (() => {
  const guns = [-1, 1].flatMap((s) => [rod(s * 2.9, .24, -3.25, -1.9, .075), rod(s * 2.9, .24, -2.75, -1.9, .12)]), stacks = [-1, 1].flatMap((s) => [0, 1, 2, 3, 4, 5].map((k) => { const g = new THREE.BoxGeometry(.17, .13, .2); g.rotateY(s * .5); g.translate(s * .80, .33, -4.55 + k * .33); return g; }));
  const scoop = loft([[-.9, .30, .20, -1.02, 3], [-.5, .40, .30, -1.06, 3], [.6, .40, .32, -1.02, 3], [1.9, .22, .16, -.86, 2.5], [2.6, .05, .05, -.7, 2]], 20, 3);
  const ail = (s) => { const g = wing([[4.7, .468, -1.81, 2.39, .128], [7.0, .628, -1.31, 1.52, .11]], s, { from: .74, to: 1, sub: 2 }); return g; };
  const ring = new THREE.RingGeometry(.35, 1.95, 48, 1); return {
    body: join([loft(BODY), wing(WINGS, 1), wing(WINGS, -1), scoop, ...guns]), hot: join(stacks), wl: wing(OUT, -1), wr: wing(OUT, 1), al: ail(-1), ar: ail(1), tail: join([wing(STAB, 1), wing(STAB, -1), wing(FIN, 1, { vertical: true })]),
    glass: loft([[-1.55, .06, .05, .92, 2], [-1.25, .30, .30, .92, 2], [-.6, .46, .62, .90, 2.2], [.2, .48, .70, .90, 2.2], [1.0, .42, .56, .90, 2.1], [2.0, .24, .26, .90, 2], [2.7, .04, .05, .82, 2]], 28, 4), spin: loft([[-6.55, .03, .03, -.02, 2], [-6.42, .20, .20, -.02, 2], [-6.1, .36, .37, -.02, 2], [-5.75, .45, .47, -.02, 2], [-5.6, .47, .49, -.02, 2]], 28, 3), prop: ring,
  };
})();

const PAINT = /* glsl */`
uniform vec3 uA,uB,uC,uD;uniform vec4 uDm;varying vec3 vO,vON,vW;
float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float band(float x,float a,float b){float w=fwidth(x);return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
float ln(float x,float at){float w=fwidth(x);return (1.-smoothstep(.012,.012+w*1.5,abs(x-at)))*clamp(1.-w*14.,0.,1.);}
float borj(vec2 p,float R){float r=length(p)/R,a=atan(p.y,p.x);float s=abs(fract(a*7./6.28318+r*1.15)-.5)*2.,w=fwidth(r)*3.;float arm=smoothstep(.42-w,.42+w,s)*step(r,1.);float hub=1.-smoothstep(.20,.20+w,r),rim=1.-smoothstep(1.-w,1.,r);return max(arm*step(.27,r),hub)*rim;}
vec3 paint(out float rough,out float metal){vec3 p=vO,n=normalize(vON);float sm=(vn(p*2.3)+vn(p*6.1)*.5)/1.5;float belly=abs(p.x)<1.02&&p.z<4.4?smoothstep(-.20,-.30,p.y-.035*max(p.z,0.)+.10*(sm-.5)):smoothstep(.02,-.10,n.y+.1*(sm-.5));vec3 c=mix(uA,uB,belly);
float ax=abs(p.x),fus=step(ax,1.0);c=mix(c,uC,band(p.z,-5.0,-4.72)*fus);c=mix(c,uA*.55,band(p.z,-5.8,-5.0)*fus);c=mix(c,uD,band(p.z,3.55,4.05)*step(ax,.75));c=mix(c,uC,band(p.z,4.05,4.2)*step(ax,.75));
c=mix(c,uC,band(ax,7.15,9.));c=mix(c,uD,band(ax,6.95,7.15));float fin=step(ax,.3)*step(1.15,p.y)*step(4.4,p.z);c=mix(c,uC,fin*band(p.y,1.95,3.));c=mix(c,uD,fin*band(p.y,1.82,1.95));
vec2 e=vec2(ax-5.35,p.z+.72);float R=.86,d=length(e);if(d<R*1.3&&abs(n.y)>.5){float w=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.2-w,R*1.2,d));c=mix(c,uC,borj(e*vec2(sign(p.x),1.),R));}
float pl=ln(p.z,-2.95)*fus+ln(p.z,2.55)*fus+ln(p.z,.2)*fus*step(p.y,.6)+(ln(ax,1.95)+ln(ax,3.3)+ln(ax,4.68)+ln(ax,6.1))*step(1.,ax)*step(p.z,3.);pl+=step(3.4,ax)*step(p.z,3.)*step(abs(ax-5.85),1.16)*ln(p.z,.02+(ax-5.)*.05)*.8;c*=1.-.55*clamp(pl,0.,1.);
c*=.90+.2*sm;float soot=smoothstep(-4.6,-2.6,p.z)*smoothstep(2.6,-1.2,p.z)*smoothstep(.30,.0,abs(p.y-.28-.03*(p.z+4.)))*step(.45,ax)*fus;c*=1.-.62*soot*(.6+.6*sm);c*=1.-.35*smoothstep(-2.0,-2.6,p.z)*band(ax,2.6,3.2);
float D=0.;D=max(D,uDm.x*smoothstep(-1.4,-2.4,p.x));D=max(D,uDm.y*smoothstep(1.4,2.4,p.x));D=max(D,uDm.z*smoothstep(2.6,4.,p.z)*step(ax,3.2));D=max(D,uDm.w*smoothstep(-1.4,-2.6,p.z)*fus);float b=smoothstep(1.0-D*.72,1.32-D*.5,vn(p*3.1)*.62+vn(p*8.3)*.38+.12);c=mix(c,vec3(.020,.018,.017),b*.9);rough=mix(.36+.18*sm,.95,b);metal=.12*(1.-b);return c;}
`;
const lin = (h) => new THREE.Color(h);
export const LOOKS = [['#0f7f86', '#d9d6c6', '#a3152c', '#f0e6cc'], ['#3a3f45', '#8d9396', '#e08a1e', '#f1ead6'], ['#5c6a34', '#b3b89a', '#d5b02a', '#efe9d2'], ['#6d2434', '#b9a99c', '#1c1c20', '#e9dcc0'], ['#3d3f78', '#a9aebf', '#d8d3c4', '#d0483a'], ['#e9e4d6', '#93a4ae', '#1f5fa8', '#e2ad4b'], ['#c2571d', '#dccfb6', '#20262b', '#f3e7cf'], ['#1b1e23', '#626a72', '#e2ad4b', '#c9303f']];

export class Craft {
  constructor(look, env) {
    const G = geo(), [a, b, c, d] = LOOKS[look % LOOKS.length].map(lin), u = this.u = { uA: { value: a }, uB: { value: b }, uC: { value: c }, uD: { value: d }, uDm: { value: new THREE.Vector4() } };
    const skin = (o, painted) => { const m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON,vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvO=position;vON=normal;vW=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIGHT + (painted ? PAINT : 'varying vec3 vO,vON,vW;')).replace('#include <map_fragment>', painted ? 'float pR,pM;diffuseColor.rgb=paint(pR,pM);' : '').replace('#include <roughnessmap_fragment>', painted ? 'float roughnessFactor=pR;' : '#include <roughnessmap_fragment>').replace('#include <metalnessmap_fragment>', painted ? 'float metalnessFactor=pM;' : '#include <metalnessmap_fragment>').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=haze(gl_FragColor.rgb,vW,cameraPosition);'); }; m.customProgramCacheKey = () => painted ? 'paint' : 'plain'; return m; };
    const P = this.P = skin({}, true), glass = skin({ color: '#0c1a20', roughness: .07, metalness: .55 }), metal = this.metal = skin({ color: '#2b2724', roughness: .6, metalness: .7 }), sp = skin({ color: c, roughness: .3, metalness: .2 });
    this.o = new THREE.Group(); const add = (g, m, par = this.o) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; par.add(x); return x; };
    add(G.body, P); add(G.glass, glass); add(G.hot, metal); add(G.spin, sp); this.wl = new THREE.Group(); this.wr = new THREE.Group(); this.tail = new THREE.Group(); this.o.add(this.wl, this.wr, this.tail); add(G.wl, P, this.wl); add(G.wr, P, this.wr); this.al = add(G.al, P, this.wl); this.ar = add(G.ar, P, this.wr); add(G.tail, P, this.tail);
    this.prop = new THREE.Mesh(G.prop, this.pm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uS: { value: 0 }, uV: { value: 1 } }, vertexShader: 'out vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `out highp vec4 O;in vec2 vU;uniform float uS,uV;void main(){float r=length(vU)/1.95,a=atan(vU.y,vU.x);float b=pow(.5+.5*cos(a*3.+uS),mix(26.,2.2,uV));float al=(.10+.34*b)*smoothstep(1.,.97,r)*smoothstep(.18,.26,r);vec3 c=mix(vec3(.05,.05,.055),vec3(.75,.52,.10),smoothstep(.90,.92,r));O=vec4(c*al,al);}` })); this.prop.position.set(0, -.02, -5.95); this.prop.renderOrder = 6; this.o.add(this.prop); this.ph = Math.random() * 6;
  }
  set(p, dt, pos, q) { // pose and state from the rules
    this.o.position.copy(pos); this.o.quaternion.copy(q); const r = p.w, k = 1 - Math.exp(-dt * 14); this.rl = (this.rl || 0) + (THREE.MathUtils.clamp(-r.z * .16, -.42, .42) - (this.rl || 0)) * k; this.pt = (this.pt || 0) + (THREE.MathUtils.clamp(r.x * .10, -.12, .12) - (this.pt || 0)) * k; const pivot = (m, a, z, y) => { m.rotation.x = a; m.position.set(0, y - y * Math.cos(a) + z * Math.sin(a), z - z * Math.cos(a) - y * Math.sin(a)); }; pivot(this.al, this.rl, .02, .55); pivot(this.ar, -this.rl, .02, .55); pivot(this.tail, -this.pt * .5, 5.4, .45);
    this.u.uDm.value.set(p.loss('wl'), p.loss('wr'), p.loss('tail'), p.loss('eng')); this.wl.visible = p.torn !== 'wl'; this.wr.visible = p.torn !== 'wr'; this.tail.visible = p.torn !== 'tail'; this.ph += dt * (p.dead || p.hp.eng <= 0 ? 5 : 21); this.pm.uniforms.uS.value = this.ph; this.pm.uniforms.uV.value = p.dead || p.hp.eng <= 0 ? 0 : 1; this.metal.emissive.setRGB(1, .32, .06); this.metal.emissiveIntensity = p.boosting ? 2.2 : .12; this.o.visible = !p.gone;
  }
}
// the part that was shot off keeps flying on its own
export function debris(craft, part) { const g = new THREE.Group(), s = craft[part]; if (!s) return null; for (const m of s.children) { const x = new THREE.Mesh(m.geometry, m.material); x.frustumCulled = false; g.add(x); } const c = part === 'tail' ? [0, .8, 5.6] : [part === 'wl' ? -5.4 : 5.4, .5, -.7]; for (const x of g.children) x.position.set(-c[0], -c[1], -c[2]); return { g, c: new THREE.Vector3(...c) }; }
