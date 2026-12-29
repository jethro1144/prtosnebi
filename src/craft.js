// The bodies of the planes. The P-51 is drawn here (the jets in jets.js): a single-engine fighter with straight wings, square tips and a scoop under the belly. Nose is -z, right is +x. The outer wings and the tail are separate, so they can come off.
import * as THREE from 'three';
import { LIGHT } from './land.js';

import { join, loft, wing, rod, once } from './shape.js';
import { JETS, ROCKET, flame } from './jets.js';
import { JETPAINT } from './paint.js';
import { KINDS } from './planes.js';

const BODY = [[-5.62, .47, .49, -.02, 2], [-5.2, .60, .68, -.05, 2.2], [-4.3, .73, .88, -.08, 2.5], [-3, .79, .97, -.07, 2.6], [-1.6, .82, 1.02, -.03, 2.6], [0, .81, 1.02, .02, 2.5], [1.6, .72, .93, .09, 2.3], [3.4, .52, .70, .17, 2.1], [5.2, .30, .44, .27, 2], [6.4, .14, .25, .34, 2], [6.9, .03, .07, .38, 2]];
const PW = (x, t = .15 - .008 * x) => [x, -.54 + .088 * x, -2.36 + .16 * x, 3.55 - .26 * x, t], WINGS = [[.5, -.50, -2.85, 4.0, .14], [1.5, -.41, -2.16, 3.2, .14], PW(3.3)], OUT = [PW(3.3), PW(4.8), PW(6.4), PW(7.85), [8.15, .175, -.92, 1.2, .07]];
const STAB = [[.1, .44, 4.7, 1.8, .1], [1.6, .47, 4.9, 1.5, .09], [2.8, .49, 5.08, 1.2, .08], [3.0, .5, 5.25, .9, .07]], FIN = [[0, .45, 3.7, 3.1, .08], [0, .95, 4.75, 2.05, .09], [0, 1.95, 5.2, 1.55, .08], [0, 2.38, 5.42, 1.2, .07]];

export const geo = once(() => {
  const guns = [-1, 1].flatMap((s) => [2.5, 2.8, 3.1].map((x) => rod(s * x, PW(x)[1] + .02, PW(x)[2] - .55, PW(x)[2] + .3, .045))), stacks = [-1, 1].flatMap((s) => [0, 1, 2, 3, 4, 5].map((k) => { const g = new THREE.BoxGeometry(.17, .13, .2); g.rotateY(s * .5); g.translate(s * .80, .33, -4.55 + k * .33); return g; }));
  const scoop = loft([[-.3, .32, .22, -1.02, 3.4], [.1, .40, .32, -1.05, 3], [1.4, .38, .33, -.96, 3], [2.8, .24, .20, -.70, 2.5], [3.8, .06, .06, -.46, 2]], 20, 3);
  const ail = (s) => { const g = wing([PW(4.6, .124), PW(7.2, .104)], s, { from: .74, to: 1, sub: 2 }); return g; };
  const ring = new THREE.RingGeometry(.35, 1.95, 48, 1); return {
    body: join([loft(BODY), wing(WINGS, 1), wing(WINGS, -1), scoop, ...guns]), hot: join(stacks), wl: wing(OUT, -1), wr: wing(OUT, 1), al: ail(-1), ar: ail(1), tail: join([wing(STAB, 1), wing(STAB, -1), wing(FIN, 1, { vertical: true })]),
    glass: loft([[-1.55, .06, .05, .92, 2], [-1.25, .30, .30, .92, 2], [-.6, .46, .62, .90, 2.2], [.2, .48, .70, .90, 2.2], [1.0, .42, .56, .90, 2.1], [2.0, .24, .26, .90, 2], [2.7, .04, .05, .82, 2]], 28, 4), spin: loft([[-6.55, .03, .03, -.02, 2], [-6.42, .20, .20, -.02, 2], [-6.1, .36, .37, -.02, 2], [-5.75, .45, .47, -.02, 2], [-5.6, .47, .49, -.02, 2]], 28, 3), prop: ring,
  };
});

export const COMMON = /* glsl */`
uniform vec3 uA,uB,uC,uD;uniform vec4 uDm;uniform float uEmb,uPat;varying vec3 vO,vON,vW;
float h31(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
float band(float x,float a,float b){float w=fwidth(x);return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
float ln(float x,float at){float w=fwidth(x);return (1.-smoothstep(.012,.012+w*1.5,abs(x-at)))*clamp(1.-w*14.,0.,1.);}
float borj(vec2 p,float R){float r=length(p)/R,a=atan(p.y,p.x);float s=abs(fract(a*7./6.28318+r*1.15)-.5)*2.,w=fwidth(r)*3.;float arm=smoothstep(.42-w,.42+w,s)*step(r,1.);float hub=1.-smoothstep(.20,.20+w,r),rim=1.-smoothstep(1.-w,1.,r);return max(arm*step(.27,r),hub)*rim;}
float crs(vec2 p,float s){p=abs(p);if(p.y>p.x)p=p.yx;float k=p.x/s;return max(p.x-s,p.y-s*(.13+.2*k*k));}
// the emblem on the wing and on the fin; up: which way of e.y is up
float mark(vec2 e,float R,float up){float sg=sign(vO.x);vec2 q=vec2(e.x*sg,e.y*up)/R;float r=length(q),a=atan(q.x,q.y),d=1.,w=fwidth(r)*1.5;
if(uEmb<.5)d=0.;else if(uEmb<1.5)d=min(crs(q,.94),crs(abs(q)-.5,.25));
else if(uEmb<2.5){float s=.4488,t=abs(mod(a+s,2.*s)-s);d=r-.98*.46*sin(s)/(.46*sin(s-t)+.98*sin(t));}
else if(uEmb<3.5){float x=q.x-q.y*.42,k=clamp((q.y+.95)/1.07,0.,1.);d=min(max(abs(x+.14)-.27,abs(q.y-.43)-.51),max(abs(x-.14*k)-.30*k,abs(q.y+.415)-.535));}
else if(uEmb<4.5){float y=q.y+abs(q.x)*.75;d=max(max((abs(fract(y*1.55+.25)-.5)*2.-.52)*.32,abs(q.x)-.74),max(abs(y-.1)-.95,r-.97));}
else if(uEmb<5.5)d=min(abs(r-.85)-.13,r-.38);
else{float s=q.y-.22-.13*abs(fract(q.x*4.2+.3)-.5)*2.;d=max(min((q.y-.80+abs(q.x+.02)*1.75)*.5,(q.y-.12+abs(q.x-.50)*1.5)*.55),-.56-q.y);d=max(d,.05-abs(s));d=max(min(d,length(q-vec2(-.58,.30))-.17),r-.98);}
float o=1.-smoothstep(0.,w,d);if(uEmb<.5)o=borj(e*vec2(sg,1.),R);return o;}
// the paints that levels open; bel: 1 under the plane
vec3 camo(vec3 c,vec3 p,vec3 n,float bel){float ax=abs(p.x);vec3 dk=mix(uA,vec3(.03),.72),o=c;
if(uPat<1.5){float t=vn(p*vec3(.5,.8,.5)+3.1),q=sin(p.z*2.3+ax*1.3+t*5.)-.15+.5*(vn(p*1.7)-.5),w=fwidth(q)*1.1;o=mix(mix(uA,uB,bel),dk,smoothstep(-w,w,q)*(1.-.75*bel));}
else if(uPat<2.5){vec3 g=(floor(p/.46)+.5)*.46;float q=vn(g*vec3(.62,.62,.44)+7.3)*.72+vn(g*1.6+2.)*.28;o=mix(q>.56?mix(uA,uB,.6):q>.43?uA:mix(uA,dk,.75),uB,bel*step(.35,q));}
else if(uPat<3.5){float q=p.z-.4+ax*.55,w=fwidth(q);o=mix(mix(uA,uB,smoothstep(-w,w,q)),uC,band(q,-.6,0.));}
else if(uPat<4.5){vec2 q=(abs(n.y)>.55?p.xz:p.yz)*.95,i=floor(q),f=fract(q),id=i;float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),o=vec2(h31(vec3(i+g,1.7)),h31(vec3(i+g,5.1)))*.8+.1;float d=length(g+o-f);if(d<a){b=a;a=d;id=i+g;}else if(d<b)b=d;}float k=h31(vec3(id,9.3)),w=fwidth(b-a)+1e-4;o=mix(vec3(.83,.60,.20),k<.42?uA:k<.68?uB:k<.86?uC:dk,smoothstep(.05,.05+w*1.5,b-a));}
else if(uPat<5.5){float f=p.z+2.6*vn(vec3(p.xy*1.7,p.z*.55))+1.3*vn(vec3(p.xy*4.,p.z*1.1))+ax*.5,w=fwidth(f);vec3 d=mix(vec3(.62,.05,.02),dk,smoothstep(1.4-w,1.4+w,f));d=mix(vec3(.93,.28,.02),d,smoothstep(-.2-w,-.2+w,f));o=mix(vec3(1.,.70,.08),d,smoothstep(-2.2-w,-2.2+w,f));}
else if(uPat<6.5)o=mix(vec3(.80,.82,.85),vec3(.50,.55,.62),bel);else o=mix(vec3(.95,.62,.20),vec3(.74,.44,.13),bel);return o;}
void gloss(float sm,inout float r,inout float m){if(uPat>5.5){r=.15+.10*sm;m=.96;}else if(uPat>3.5&&uPat<4.5)r*=.55;}
`; export const PAINT = { merani: /* glsl */`vec3 paint(out float rough,out float metal){vec3 p=vO,n=normalize(vON);float sm=(vn(p*2.3)+vn(p*6.1)*.5)/1.5;float belly=abs(p.x)<1.02&&p.z<4.4?smoothstep(-.20,-.30,p.y-.035*max(p.z,0.)+.10*(sm-.5)):smoothstep(.02,-.10,n.y+.1*(sm-.5));vec3 c=mix(uA,uB,belly);if(uPat>.5)c=camo(c,p,n,belly);
float ax=abs(p.x),fus=step(ax,1.0);c=mix(c,uC,band(p.z,-5.0,-4.72)*fus);c=mix(c,uA*.55,band(p.z,-5.8,-5.0)*fus);c=mix(c,uD,band(p.z,3.55,4.05)*step(ax,.75));c=mix(c,uC,band(p.z,4.05,4.2)*step(ax,.75));
c=mix(c,uC,band(ax,7.15,9.));c=mix(c,uD,band(ax,6.95,7.15));float fin=step(ax,.3)*step(1.15,p.y)*step(4.4,p.z);c=mix(c,uC,fin*band(p.y,1.95,3.));c=mix(c,uD,fin*band(p.y,1.82,1.95));
vec2 e=vec2(ax-5.35,p.z+.72);float R=.86,d=length(e);if(d<R*1.3&&abs(n.y)>.5){float w=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.2-w,R*1.2,d));c=mix(c,uC,mark(e,R,-1.));}
float pl=ln(p.z,-2.95)*fus+ln(p.z,2.55)*fus+ln(p.z,.2)*fus*step(p.y,.6)+(ln(ax,1.95)+ln(ax,3.3)+ln(ax,4.68)+ln(ax,6.1))*step(1.,ax)*step(p.z,3.);pl+=step(3.4,ax)*step(p.z,3.)*step(abs(ax-5.85),1.16)*ln(p.z,.02+(ax-5.)*.05)*.8;c*=1.-.55*clamp(pl,0.,1.);
c*=.90+.2*sm;float soot=smoothstep(-4.6,-2.6,p.z)*smoothstep(2.6,-1.2,p.z)*smoothstep(.30,.0,abs(p.y-.28-.03*(p.z+4.)))*step(.45,ax)*fus;c*=1.-.62*soot*(.6+.6*sm);c*=1.-.35*smoothstep(-2.0,-2.6,p.z)*band(ax,2.6,3.2);
float D=0.;D=max(D,uDm.x*smoothstep(-1.4,-2.4,p.x));D=max(D,uDm.y*smoothstep(1.4,2.4,p.x));D=max(D,uDm.z*smoothstep(2.6,4.,p.z)*step(ax,3.2));D=max(D,uDm.w*smoothstep(-1.4,-2.6,p.z)*fus);float b=smoothstep(1.0-D*.72,1.32-D*.5,vn(p*3.1)*.62+vn(p*8.3)*.38+.12);c=mix(c,vec3(.020,.018,.017),b*.9);rough=.36+.18*sm;metal=.12;gloss(sm,rough,metal);rough=mix(rough,.95,b);metal*=1.-b;return c;}
`, jet: JETPAINT };
export const lin = (h) => new THREE.Color(h);
export const LOOKS = [['#0f7f86', '#d9d6c6', '#a3152c', '#f0e6cc'], ['#3a3f45', '#8d9396', '#e08a1e', '#f1ead6'], ['#5c6a34', '#b3b89a', '#d5b02a', '#efe9d2'], ['#6d2434', '#b9a99c', '#e3b55c', '#22303a'], ['#3d3f78', '#a9aebf', '#d8d3c4', '#d0483a'], ['#e9e4d6', '#93a4ae', '#1f5fa8', '#e2ad4b'], ['#c2571d', '#dccfb6', '#f3e7cf', '#20262b'], ['#1b1e23', '#626a72', '#e2ad4b', '#c9303f']];

export class Craft {
  constructor(look, env, kind = 'merani', gear = [0, 0]) {
    const J = this.J = JETS[kind], [a, b, c, d] = LOOKS[look % LOOKS.length].map(lin), u = this.u = { uA: { value: a }, uB: { value: b }, uC: { value: c }, uD: { value: d }, uDm: { value: new THREE.Vector4() }, uEmb: { value: gear[0] }, uPat: { value: gear[1] }, ...J?.paint }; this.mid = J?.mid || { wl: [-5.4, -.05, -.4], wr: [5.4, -.05, -.4], tail: [0, .8, 5.6] }; this.ph = Math.random() * 6; this.o = new THREE.Group(); this.build(J, u, env, kind, c);
  }
  build(J, u, env, kind, c) {
    const G = J ? J.geo() : geo(), art = J ? 'jet' : kind;
    const skin = (o, painted) => { const m = new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: 1, side: THREE.DoubleSide, ...o }); m.onBeforeCompile = (s) => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO,vON,vW;').replace('#include <project_vertex>', '#include <project_vertex>\nvO=position;vON=normal;vW=(modelMatrix*vec4(position,1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIGHT + (painted ? COMMON + PAINT[art] : 'varying vec3 vO,vON,vW;')).replace('#include <map_fragment>', painted ? 'float pR,pM;diffuseColor.rgb=paint(pR,pM);' : '').replace('#include <roughnessmap_fragment>', painted ? 'float roughnessFactor=pR;' : '#include <roughnessmap_fragment>').replace('#include <metalnessmap_fragment>', painted ? 'float metalnessFactor=pM;' : '#include <metalnessmap_fragment>').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb=haze(gl_FragColor.rgb,vW,cameraPosition);'); }; m.customProgramCacheKey = () => painted ? 'paint-' + art : 'plain'; return m; };
    const P = this.P = skin({}, true), glass = skin({ color: '#0c1a20', roughness: .07, metalness: .55 }), metal = this.metal = skin({ color: '#2b2724', roughness: .6, metalness: .7 }), sp = skin({ color: c, roughness: .3, metalness: .2 });
    const add = (g, m, par = this.o) => { const x = new THREE.Mesh(g, m); x.castShadow = x.receiveShadow = true; x.frustumCulled = false; par.add(x); return x; };
    add(G.body, P); this.pane = add(G.glass, glass); add(G.hot, metal); this.wl = new THREE.Group(); this.wr = new THREE.Group(); this.tail = new THREE.Group(); this.o.add(this.wl, this.wr, this.tail); add(G.wl, P, this.wl); add(G.wr, P, this.wr); this.al = add(G.al, P, this.wl); this.ar = add(G.ar, P, this.wr);
    if (J) { add(G.fin, P, this.tail); const S = J.fore ? this.o : this.tail; this.sl = add(G.sl, P, S); this.sr = add(G.sr, P, S); this.ab = J.noz.map((at) => { const f = flame(at); this.o.add(f.o); return f; }); const white = skin({ color: '#dfe0db', roughness: .45, metalness: .25 }); this.rk = (KINDS[kind].at.rails || []).map(([x, y, z]) => add(ROCKET().clone().translate(x, y, z), white, Math.abs(x) > 2.2 ? x < 0 ? this.wl : this.wr : this.o)); return; }
    add(G.spin, sp); add(G.tail, P, this.tail);
    this.screw(G.prop);
  }
  // the turning propeller
  screw(g) {
    this.prop = new THREE.Mesh(g, this.pm = new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { uS: { value: 0 }, uV: { value: 1 } }, vertexShader: 'out vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `out highp vec4 O;in vec2 vU;uniform float uS,uV;void main(){float r=length(vU)/1.95,a=atan(vU.y,vU.x);float b=pow(.5+.5*cos(a*3.+uS),mix(26.,2.2,uV));float al=(.10+.34*b)*smoothstep(1.,.97,r)*smoothstep(.18,.26,r);vec3 c=mix(vec3(.05,.05,.055),vec3(.75,.52,.10),smoothstep(.90,.92,r));O=vec4(c*al,al);}` })); this.prop.position.set(0, -.02, -5.95); this.prop.renderOrder = 6; this.o.add(this.prop);
  }
  // wings that fold back with speed and open in a hard turn
  fold(p, dt) { const S = this.J.swing, to = THREE.MathUtils.clamp((p.speed - S.from) / (S.to - S.from), 0, 1) * (1 - .6 * THREE.MathUtils.clamp((Math.abs(p.g) - 4) / 5, 0, 1)) * S.back; this.sw = (this.sw ?? to) + (to - (this.sw ?? to)) * (1 - Math.exp(-dt * 2.6)); for (const [m, s] of [[this.wl, -1], [this.wr, 1]]) { const a = -s * this.sw, c = Math.cos(a), n = Math.sin(a), x = s * S.x; m.rotation.y = a; m.position.set(x - x * c - S.z * n, 0, S.z - S.z * c + x * n); } }
  inside(v) { this.pane.visible = !v; } // seen from the seat the canopy is clear
  set(p, dt, pos, q) { // pose and state from the rules
    this.o.position.copy(pos); this.o.quaternion.copy(q); const r = p.w, k = 1 - Math.exp(-dt * 14); this.rl = (this.rl || 0) + (THREE.MathUtils.clamp(-r.z * .16, -.42, .42) - (this.rl || 0)) * k; this.pt = (this.pt || 0) + (THREE.MathUtils.clamp(r.x * .10, -.12, .12) - (this.pt || 0)) * k; const pivot = (m, a, z, y) => { m.rotation.x = a; m.position.set(0, y - y * Math.cos(a) + z * Math.sin(a), z - z * Math.cos(a) - y * Math.sin(a)); }; const J = this.J; if (J) { pivot(this.al, this.rl, ...J.flap); pivot(this.ar, -this.rl, ...J.flap); const f = J.fore ? -.8 : 1; pivot(this.sl, (-this.pt * 1.7 + this.rl * .35) * f, ...J.stab); pivot(this.sr, (-this.pt * 1.7 - this.rl * .35) * f, ...J.stab); if (J.swing) this.fold(p, dt); } else { pivot(this.al, this.rl, .15, -.02); pivot(this.ar, -this.rl, .15, -.02); pivot(this.tail, -this.pt * .5, 5.4, .45); }
    this.u.uDm.value.set(p.loss('wl'), p.loss('wr'), p.loss('tail'), p.loss('eng')); this.wl.visible = p.torn !== 'wl'; this.wr.visible = p.torn !== 'wr'; this.tail.visible = p.torn !== 'tail'; this.o.visible = !p.gone; if (J) { for (const f of this.ab) f.set(p, dt); const n = this.rk.length; this.rk.forEach((m, i) => { m.visible = (i - p.hand - 1 + n) % n < p.mis; }); return; } this.ph += dt * (p.dead || p.hp.eng <= 0 ? 5 : 21); this.pm.uniforms.uS.value = this.ph; this.pm.uniforms.uV.value = p.dead || p.hp.eng <= 0 ? 0 : 1; this.metal.emissive.setRGB(1, .32, .06); this.metal.emissiveIntensity = p.boosting ? 2.2 : .12;
  }
}
// the part that was shot off keeps flying on its own
export function debris(craft, part) { if (craft.piece) return craft.piece(part); const g = new THREE.Group(), s = craft[part]; if (!s) return null; for (const m of s.children) { if (!m.visible) continue; const x = new THREE.Mesh(m.geometry, m.material); x.frustumCulled = false; g.add(x); } const c = craft.mid[part]; for (const x of g.children) x.position.set(-c[0], -c[1], -c[2]); return { g, c: new THREE.Vector3(...c) }; }
