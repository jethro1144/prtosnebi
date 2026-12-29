// The planes of the light mode: the whole plane is one shape and one order to the graphics card instead of fifteen. Its moving parts are turned in the
// vertex shader. Near planes wear their full paint, far ones only its main colours; both are lit without mirror pictures and shadows.
import * as THREE from 'three';
import { LIGHT } from './land.js';
import { HAZE } from './lite.js';
import { join, fine } from './shape.js';
import { Craft, COMMON, PAINT, geo } from './craft.js';
import { JETS, ROCKET, flame } from './jets.js';
import { JETPAINT, jetPaint } from './paint.js';
import { KINDS } from './planes.js';

// parts of the shape: 0 body, 1 2 outer wings, 3 tail, 4 5 the flaps on the wings, 6 7 the moving tail (or front) wings, 8.. missiles
const PARTS = 14, NEAR = .5, FAR = .25, OLD = jetPaint({ nose: -5, wing: [5.35, -.72, .86], fin: [1.15, 1.95, 5.6, 1.5, .4], lines: { z: [], x: [], d: 0 }, side: 1, tip: 7.15 });
const shapes = new Map(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), m0 = new THREE.Matrix4();
// what: 0 painted, 1 glass, 2 dark metal, 3 white missile, 4 the coloured nose of the P-51
function shape(kind, q) {
  const key = kind + q; if (shapes.has(key)) return shapes.get(key); const g = fine(q, () => {
    const J = JETS[kind], G = J ? J.geo() : geo(), L = [[G.body, 0, 0], [G.glass, 0, 1], [G.hot, 0, 2], [G.wl, 1, 0], [G.wr, 2, 0], [G.al, 4, 0], [G.ar, 5, 0], ...J ? [[G.fin, 3, 0], [G.sl, 6, 0], [G.sr, 7, 0], ...(KINDS[kind].at.rails || []).map(([x, y, z], i) => [ROCKET().clone().translate(x, y, z), 8 + i, 3])] : [[G.tail, 3, 0], [G.spin, 0, 4]]];
    const out = join(L.map((x) => x[0])), A = []; for (const [x, part, what] of L) for (let i = x.getAttribute('position').count; i--;) A.push(part, what); out.setAttribute('aM', new THREE.Float32BufferAttribute(A, 2)); return out;
  }); shapes.set(key, g); return g;
}

const VERT = /* glsl */`${LIGHT}${HAZE}attribute vec2 aM;uniform mat4 uP[${PARTS}];uniform float uIn;varying vec3 vO,vON,vW,vN,vE,vA;varying float vM;
void main(){mat4 b=uP[int(aM.x+.5)];vO=position;vON=normal;vM=aM.y;vec4 w=modelMatrix*vec4((b*vec4(position,1.)).xyz,1.);vW=w.xyz;vN=mat3(modelMatrix)*(mat3(b)*normal);hazes(vW,cameraPosition,vE,vA);gl_Position=projectionMatrix*viewMatrix*w;if(uIn>.5&&aM.y>.5&&aM.y<1.5)gl_Position=vec4(3.,3.,3.,1.);}`;
// sun, sky and a mirror of the sky; ro: how rough, me: how much of a metal
const SHINE = /* glsl */`uniform float uHot;vec3 shine(vec3 c,float ro,float me){vec3 v=normalize(cameraPosition-vW),n=normalize(vN);if(dot(n,v)<0.)n=-n;float nl=max(dot(n,SUN),0.),nv=max(dot(n,v),0.),k=2./(ro*ro*ro*ro+.0004)-2.;vec3 f0=mix(vec3(.04),c,me),F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.),r=reflect(-v,n);
vec3 m=mix(mix(vec3(.13,.16,.12),sky(r),smoothstep(-.12,.03,r.y)),amb(n),ro);float s=pow(max(dot(n,normalize(SUN+v)),0.),min(k,900.))*(min(k,900.)+2.)*.125;return c*(1.-me)*(SUNC*nl+amb(n)*.92)+F*m+SUNC*f0*min(s,40.)*nl;}
void what(inout vec3 c,inout float ro,inout float me){if(vM>3.5){c=uC;ro=.3;me=.2;}else if(vM>2.5){c=vec3(.74,.75,.71);ro=.45;me=.25;}else if(vM>1.5){c=vec3(.024,.020,.018);ro=.6;me=.7;}else if(vM>.5){c=vec3(.0037,.0103,.0144);ro=.07;me=.55;}}
`, END = 'gl_FragColor=vec4((shine(c,ro,me)+(vM>1.5&&vM<2.5?vec3(1.,.32,.06)*uHot:vec3(0.)))*vE+vA,1.);}';
const near = (art) => `${LIGHT}varying vec3 vN,vE,vA;varying float vM;${COMMON}${art === 'jet' ? JETPAINT : PAINT.merani}${SHINE}void main(){float ro,me;vec3 c=paint(ro,me);what(c,ro,me);${END}`;
const FARP = `${LIGHT}varying vec3 vO,vON,vW,vN,vE,vA;varying float vM;uniform vec3 uA,uB2,uC;uniform vec4 uDm;uniform float jNose,jTip,jSide,jFin[5],uMet;${SHINE}void main(){float ax=abs(vO.x),ro=mix(.45,.2,uMet),me=mix(.2,.95,uMet);vec3 c=mix(uA,uB2,smoothstep(-.05,-.22,vON.y));c=mix(c,uA*.4,step(vO.z,jNose));c=mix(c,uC,max(step(jTip,ax),step(jFin[1],vO.y)*step(3.,vO.z)));
float D=max(max(uDm.x*step(vO.x,-jSide),uDm.y*step(jSide,vO.x)),max(uDm.z*step(4.6,vO.z),uDm.w*step(ax,jSide)));c=mix(c,vec3(.02),D*.7);what(c,ro,me);${END}`;
// what a paint of the hangar looks like from afar: two colours, and is it metal
const TWO = { 4: ['#c99a42', null, 0], 5: ['#e0560c', '#a8200a', 0], 6: ['#e6e8ec', '#bcc4cf', 1], 7: ['#fbce7c', '#ddb163', 1] };

// the full paint takes the driver a second to build, so it is built in the background; until then every plane wears the simple one
const ready = { jet: false, merani: false }, asked = {};
export function warm(r, cam, scene, old) {
  const art = old ? 'merani' : 'jet'; if (asked[art]) return asked[art]; const c = new LiteCraft(0, null, old ? 'merani' : 'elva'); c.body.material = c.full; return asked[art] = r.compileAsync(c.body, cam, scene).then(() => { ready[art] = true; }, () => {});
}

export class LiteCraft extends Craft {
  // the parts are only points that turn; what is drawn is the one shape
  build(J, u, env, kind) {
    this.kind = kind; this.art = J ? 'jet' : 'merani'; const T = TWO[u.uPat.value], P = this.o, nod = (par) => { const n = new THREE.Object3D(); n.par = par; return n; };
    this.wl = nod(); this.wr = nod(); this.tail = nod(); this.al = nod(this.wl); this.ar = nod(this.wr); const S = J?.fore ? null : this.tail; this.sl = nod(S); this.sr = nod(S); this.metal = { emissive: { setRGB() {} }, emissiveIntensity: 0 };
    this.rk = J ? (KINDS[kind].at.rails || []).map(([x]) => nod(Math.abs(x) > 2.2 ? x < 0 ? this.wl : this.wr : null)) : []; this.nodes = [null, this.wl, this.wr, this.tail, this.al, this.ar, this.sl, this.sr, ...this.rk]; if (this.nodes.length > PARTS) throw new Error('too many parts');
    Object.assign(u, J ? null : OLD, { uHot: { value: .12 }, uIn: { value: 0 }, uMet: { value: T ? T[2] : 0 } });
    this.far = { ...u, uA: { value: T ? new THREE.Color(T[0]) : u.uA.value }, uB2: { value: T?.[1] ? new THREE.Color(T[1]) : u.uB.value } }; this.B = { value: Array.from({ length: PARTS }, () => new THREE.Matrix4()) };
    this.simple = this.paint(false, this.B); this.full = this.paint(true, this.B); this.body = new THREE.Mesh(shape(kind, FAR), this.simple); this.body.frustumCulled = false; P.add(this.body);
    if (J) this.ab = J.noz.map((at) => { const f = flame(at); P.add(f.o); return f; }); else this.screw(fine(NEAR, geo).prop);
  }
  paint(full, B) { return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { ...full ? this.u : this.far, uP: B }, vertexShader: VERT, fragmentShader: full ? near(this.art) : FARP }); }
  // big: how large it stands on the screen, 1 = a hundred metres away without the zoom; menu: it is looked at from all sides
  inside(v) { this.u.uIn.value = v ? 1 : 0; }
  look(big, menu) { const n = menu || big > .8, f = n && ready[this.art]; this.body.geometry = shape(this.kind, menu ? 1 : n ? NEAR : FAR); this.body.material = f ? this.full : this.simple; }
  place(B, only) { const L = this.nodes; for (let i = 0; i < L.length; i++) { const n = L[i], p = n?.par, on = !n || n.visible && (!p || p.visible); if (only ? !(n && (n === only || p === only) && n.visible) : !on) { B[i].copy(ZERO); continue; } if (!n) { B[i].identity(); continue; } n.updateMatrix(); B[i].copy(n.matrix); if (p) { p.updateMatrix(); if (!only) B[i].premultiply(p.matrix); } if (only === n) B[i].identity(); } }
  set(p, dt, pos, q) { super.set(p, dt, pos, q); this.u.uHot.value = this.J ? 0 : p.boosting ? 2.2 : .12; this.place(this.B.value); }
  // a wing or the tail that was shot off
  piece(part) { const B = { value: Array.from({ length: PARTS }, () => new THREE.Matrix4()) }, was = this[part].visible, c = this.mid[part]; this[part].visible = true; this.place(B.value, this[part]); this[part].visible = was; const m = this.paint(this.body.material === this.full, B), x = new THREE.Mesh(this.body.geometry, m), g = new THREE.Group(); m.uniforms.uDm = { value: this.u.uDm.value.clone() }; x.frustumCulled = false; x.position.set(-c[0], -c[1], -c[2]); g.add(x); return { g, c: new THREE.Vector3(...c) }; }
}
// one body in one colour (the flying missiles)
export const plain = (color, ro, me) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { uCol: { value: new THREE.Color(color) }, uHot: { value: 0 }, uC: { value: new THREE.Color() } }, vertexShader: `${LIGHT}${HAZE}varying vec3 vW,vN,vE,vA;varying float vM;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vM=0.;vN=mat3(modelMatrix)*normal;hazes(vW,cameraPosition,vE,vA);gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${LIGHT}varying vec3 vW,vN,vE,vA;varying float vM;uniform vec3 uCol,uC;${SHINE}void main(){gl_FragColor=vec4(shine(uCol,${ro.toFixed(2)},${me.toFixed(2)})*vE+vA,1.);}` });
