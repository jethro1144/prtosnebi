// The bodies of the jets, drawn in code. Nose is -z, right is +x. Outer wings and tail are separate, so they can come off.
import * as THREE from 'three';
import { join, loft, wing, rod } from './shape.js';

const both = (S, o) => [wing(S, 1, o), wing(S, -1, o)], once = (f) => { let v; return () => v ||= f(); };
const moved = (g, x, y, z, rz = 0) => { if (rz) g.rotateZ(rz); g.translate(x, y, z); return g; };

// „ელვა“: a light jet with one engine, the air intake under the nose, a big clear canopy and a cropped delta wing
const EL = { w: (x, t = .05) => { const l = -1.55 + .844 * (x - 1.35); return [x, .13 - (x - 1.35) * .006, l, 3.35 - .065 * (x - 1.35) - l, t]; } };
const elva = once(() => {
  const body = loft([[-8.25, .02, .02, -.1, 2], [-7.7, .17, .16, -.1, 2], [-6.7, .40, .38, -.07, 2], [-5.5, .60, .57, -.02, 2.1], [-4.3, .76, .72, .03, 2.3], [-3, .92, .80, .03, 2.6], [-1.4, 1.06, .82, 0, 2.9], [.6, 1.12, .82, -.02, 3], [2.4, 1.08, .80, -.02, 2.8], [4.2, .94, .76, 0, 2.5], [5.8, .80, .72, .03, 2.2], [7.05, .70, .68, .05, 2]]);
  const intake = loft([[-3.5, .60, .38, -1.02, 3], [-2.6, .70, .46, -1.02, 3.2], [-1, .74, .48, -.98, 3], [1, .70, .42, -.86, 2.8], [3, .50, .30, -.66, 2.4], [4.4, .20, .12, -.5, 2]], 28, 3), spine = loft([[-2.6, .30, .26, .72, 2.2], [-1.4, .36, .34, .72, 2.2], [.5, .32, .32, .72, 2.2], [2.6, .24, .26, .70, 2], [4.6, .14, .16, .62, 2], [5.6, .05, .06, .55, 2]], 24, 3);
  const strake = [[.5, .16, -4.7, 6, .018], [.95, .15, -3.5, 6.2, .026], [1.35, .13, -1.9, 5.25, .04]], keel = [-1, 1].map((s) => moved(wing([[0, -.45, 4.3, 1.7, .05], [0, -1.3, 4.9, 1, .045]], 1, { vertical: true, sub: 2 }), s * .5, 0, 0, s * .32));
  const out = [2.2, 3.4, 4.5, 5.2].map((x) => EL.w(x)), flap = [EL.w(2.35, .058), EL.w(4.6, .062)], stab = [[.7, -.02, 5.1, 2.5, .05], [2, -.06, 5.85, 1.9, .045], [3.1, -.1, 6.5, 1.15, .04]];
  const wingOf = (s) => join([wing(out, s), rod(s * 5.22, .11, 1.0, 3.4, .05)]);
  return {
    body: join([body, intake, spine, ...both(strake), ...both([EL.w(1.35), EL.w(2.2)]), ...keel]), wl: wingOf(-1), wr: wingOf(1), al: wing(flap, -1, { from: .77, to: 1, sub: 2 }), ar: wing(flap, 1, { from: .77, to: 1, sub: 2 }), sl: wing(stab, -1), sr: wing(stab, 1), fin: wing([[0, .6, 3.2, 4, .06], [0, 1, 3.95, 3.25, .055], [0, 2.4, 5, 2.3, .05], [0, 3.7, 5.95, 1.45, .045]], 1, { vertical: true }),
    hot: join([loft([[7, .69, .67, .05, 2], [7.4, .66, .64, .05, 2], [7.95, .50, .48, .05, 2]], 32, 3), loft([[-3.56, .50, .29, -1.02, 3], [-3.45, .52, .31, -1.02, 3]], 28, 1), rod(-1, .45, -3, -2.5, .075), rod(0, -.1, -8.95, -8.2, .018)]),
    glass: loft([[-5.35, .05, .04, .50, 2], [-4.95, .30, .24, .54, 2], [-4.3, .44, .50, .58, 2.1], [-3.5, .47, .60, .62, 2.2], [-2.7, .40, .50, .66, 2.1], [-1.9, .22, .26, .72, 2], [-1.3, .05, .06, .80, 2]], 32, 4),
  };
});

// „ქარიშხალი“: a wide, flat jet with an edge along the nose, intakes at the sides, two leaning fins and two flat nozzles
const mirror = (f) => [f(1), f(-1)];
const QA = (x, t = .045) => { const l = -2.6 + .9 * (x - 1.9); return [x, .1 - (x - 1.9) * .012, l, 4.9 - .3 * (x - 1.9) - l, t]; };
const qarishkhali = once(() => {
  const body = loft([[-9, .02, .02, -.1, 1.7], [-8.4, .22, .18, -.1, 1.7], [-7.3, .50, .40, -.06, 1.65], [-6, .74, .60, -.02, 1.7], [-4.8, .88, .74, .03, 1.85], [-3.6, .98, .80, .06, 2.2], [-2, 1.15, .82, .06, 2.6], [0, 1.30, .80, .04, 3], [2, 1.40, .76, .03, 3.2], [4, 1.42, .68, .03, 3.2], [5.6, 1.38, .56, .04, 3.2], [6.7, 1.30, .40, .05, 3.4]]);
  const intake = mirror((s) => moved(loft([[-4.35, .36, .48, -.14, 4], [-3.4, .50, .58, -.13, 4], [-1.5, .62, .62, -.08, 3.6], [1, .62, .60, -.04, 3.2], [3.2, .50, .50, 0, 2.6], [5.6, .26, .34, .03, 2.4]], 28, 3), s * 1.34, 0, 0)), spine = loft([[-3.2, .34, .22, .72, 2.2], [-1.6, .48, .28, .72, 2.4], [1.5, .56, .22, .68, 2.6], [4.2, .44, .10, .58, 2.4]], 24, 3);
  const edge = [[1.55, .12, -4.25, 8, .016], [1.95, .11, -3.3, 8, .024], QA(2.2)], fins = mirror((s) => moved(wing([[0, 0, 2.6, 3.7, .055], [0, 1.2, 3.7, 2.85, .05], [0, 2.75, 5.15, 1.55, .045]], 1, { vertical: true }), s * 1.42, .38, 0, -s * .44));
  const out = [2.6, 3.8, 5, 6.2].map((x) => QA(x)), flap = [QA(2.9, .052), QA(5.5, .056)], stab = [[1.3, .02, 4.8, 3.3, .045], [2.7, 0, 6.0, 2.35, .042], [4.1, -.03, 7.25, .95, .038]], pylon = (s) => moved(wing([[0, 0, .3, 1.7, .07], [0, -.30, .55, 1.4, .06]], 1, { vertical: true, sub: 1 }), s * 3.7, .06, 0);
  const wingOf = (s) => join([wing(out, s), pylon(s)]);
  return {
    body: join([body, spine, ...intake, ...both(edge), ...both([QA(1.3), QA(2.6)])]), wl: wingOf(-1), wr: wingOf(1), al: wing(flap, -1, { from: .8, to: 1, sub: 2 }), ar: wing(flap, 1, { from: .8, to: 1, sub: 2 }), sl: wing(stab, -1), sr: wing(stab, 1), fin: join(fins),
    hot: join([...mirror((s) => moved(loft([[6.55, .62, .39, .05, 6], [7.1, .59, .31, .05, 7], [7.75, .55, .20, .05, 8]], 32, 3), s * .68, 0, 0)), ...mirror((s) => moved(loft([[-4.42, .27, .39, -.14, 4], [-4.30, .29, .41, -.14, 4]], 28, 1), s * 1.34, 0, 0))]),
    glass: loft([[-6.65, .05, .04, .44, 2], [-6.2, .31, .22, .48, 2], [-5.4, .46, .48, .54, 2.1], [-4.5, .49, .60, .58, 2.2], [-3.6, .42, .50, .62, 2.1], [-2.8, .24, .26, .70, 2], [-2.2, .05, .06, .78, 2]], 32, 4),
  };
});

// „ფასკუნჯი“: a heavy jet with long straight wings, an engine on each side, a hump behind the cockpit, one tall fin, and tanks under the wings
const PA = (x, t = .115) => { const l = -1.9 + .36 * (x - 1.2); return [x, .52 - (x - 1.2) * .045, l, 3.5 - .373 * (x - 1.2), t]; };
const paskunji = once(() => {
  const body = loft([[-7.45, .12, .12, -.24, 2.2], [-7.15, .33, .34, -.21, 2.3], [-6.2, .53, .58, -.12, 2.5], [-5, .65, .78, .01, 2.7], [-3.6, .73, .92, .05, 2.9], [-1.8, .77, .96, .05, 3], [.6, .77, .92, .06, 3], [2.8, .69, .82, .12, 2.8], [4.6, .53, .66, .22, 2.4], [6.2, .35, .46, .36, 2.1], [7.3, .13, .22, .46, 2]]);
  const pods = mirror((s) => moved(loft([[-3.05, .47, .53, .02, 2.4], [-2.4, .56, .62, 0, 2.4], [-.5, .60, .66, -.02, 2.4], [2, .56, .60, 0, 2.2], [3.6, .47, .49, .04, 2], [4.65, .39, .39, .06, 2]], 32, 3), s * 1.16, 0, 0)), hump = loft([[-3.2, .40, .30, .74, 2.2], [-2, .43, .38, .76, 2.3], [0, .38, .34, .76, 2.2], [2.6, .28, .26, .74, 2], [5.4, .12, .16, .62, 2]], 24, 3);
  const out = [2.2, 3.6, 5.2, 6.7].map((x) => PA(x)), flap = [PA(4.3, .125), PA(6.35, .13)], stab = [[.2, .74, 5.25, 1.75, .07], [1.6, .82, 5.6, 1.4, .065], [2.95, .90, 5.95, .95, .06]], under = (x, h) => (s) => moved(wing([[0, 0, -.7, 1.6, .07], [0, -h, -.55, 1.3, .06]], 1, { vertical: true, sub: 1 }), s * x, PA(x)[1] - .04, 0);
  const tank = (s) => moved(loft([[-2.6, .03, .03, 0, 2], [-2.1, .2, .2, 0, 2], [-1.1, .31, .31, 0, 2], [.8, .31, .31, 0, 2], [1.9, .19, .19, 0, 2], [2.5, .04, .04, 0, 2]], 20, 3), s * 2.75, -.12, 0), tip = (s) => moved(loft([[-1.15, .03, .03, 0, 2], [-.8, .13, .16, 0, 2], [.3, .16, .2, 0, 2.4], [1.7, .14, .18, 0, 2.6], [1.95, .08, .1, 0, 2]], 18, 3), s * 6.74, .27, 0);
  const wingOf = (s) => join([wing(out, s), under(2.75, .32)(s), under(4.35, .30)(s), tank(s), tip(s)]);
  return {
    body: join([body, ...pods, hump, ...both([PA(.5), PA(2.2)]), moved(wing([[0, 0, -.9, 1.7, .07], [0, -.34, -.7, 1.3, .06]], 1, { vertical: true, sub: 1 }), 0, -.8, 0)]), wl: wingOf(-1), wr: wingOf(1), al: wing(flap, -1, { from: .74, to: 1, sub: 2 }), ar: wing(flap, 1, { from: .74, to: 1, sub: 2 }), sl: wing(stab, -1), sr: wing(stab, 1), fin: wing([[0, .5, 3.1, 4, .08], [0, 1.1, 4.3, 2.85, .075], [0, 2.4, 5.15, 2.1, .07], [0, 3.55, 5.9, 1.4, .06]], 1, { vertical: true }),
    hot: join([...mirror((s) => moved(loft([[4.6, .38, .38, .06, 2], [4.95, .36, .36, .06, 2], [5.3, .30, .30, .06, 2]], 28, 2), s * 1.16, 0, 0)), ...mirror((s) => moved(loft([[-3.12, .37, .43, .02, 2.4], [-3, .39, .45, .02, 2.4]], 28, 1), s * 1.16, 0, 0)), rod(-.2, -.62, -7.3, -6.2, .07), rod(-.36, -.62, -7.2, -6.2, .07), rod(.42, .08, -8.6, -7, .02)]),
    glass: loft([[-5.95, .05, .04, .46, 2], [-5.5, .29, .26, .52, 2], [-4.8, .41, .50, .60, 2.1], [-4, .43, .56, .66, 2.2], [-3.2, .37, .44, .74, 2.1], [-2.7, .22, .24, .82, 2], [-2.3, .05, .06, .90, 2]], 32, 4),
  };
});

// Two greys of the same colour with hard edges, a dark nose, the sign of the sun on the wing and on the tail, thin lines between the panels.
const jetPaint = ({ nose, glare = -4.6, wing: w, fin: f, lines, side, tip, blot = 1 }) => /* glsl */`
vec3 paint(out float rough,out float metal){vec3 p=vO,n=normalize(vON)*(gl_FrontFacing?1.:-1.);float sm=(vn(p*2.3)+vn(p*6.1)*.5)/1.5,ax=abs(p.x),fus=step(ax,${side.toFixed(2)});
float q=vn(p*vec3(.62,.62,.40)*${blot.toFixed(2)}+7.3)*.7+vn(p*vec3(1.3,1.3,.8)*${blot.toFixed(2)}+2.1)*.3,wq=fwidth(q)*1.2;vec3 c=mix(uA,mix(uA,uB,.42),smoothstep(.52-wq,.52+wq,q));c=mix(c,uB,smoothstep(-.05,-.22,n.y+.05*(sm-.5)));if(uPat>.5)c=camo(c,p,n,smoothstep(-.05,-.22,n.y));
float wn=fwidth(p.z);c=mix(c,mix(uA,vec3(.05),.6),1.-smoothstep(${nose.toFixed(2)}-wn,${nose.toFixed(2)}+wn,p.z));c=mix(c,uD,band(p.z,${nose.toFixed(2)},${(nose + .09).toFixed(2)})*fus);c=mix(c,vec3(.035,.04,.045),band(p.z,${(nose + .09).toFixed(2)},${glare.toFixed(2)})*step(.22,p.y)*step(ax,.34));
c=mix(c,uC,smoothstep(${tip.toFixed(2)}-.02,${tip.toFixed(2)}+.02,ax));c=mix(c,uD,band(ax,${(tip - .16).toFixed(2)},${tip.toFixed(2)})*step(p.z,5.));
vec2 e=vec2(ax-${w[0].toFixed(2)},p.z-${w[1].toFixed(2)});float R=${w[2].toFixed(2)},d=length(e);if(d<R*1.3&&n.y>.5){float k=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.2-k,R*1.2,d));c=mix(c,uC,mark(e,R,-1.));}
float fin=step(${f[0].toFixed(2)},p.y)*step(3.,p.z)*step(.6,abs(n.x));c=mix(c,uC,fin*step(${f[1].toFixed(2)},p.y));c=mix(c,uD,fin*band(p.y,${(f[1] - .12).toFixed(2)},${f[1].toFixed(2)}));e=vec2(p.z-${f[2].toFixed(2)},p.y-${f[3].toFixed(2)});R=${f[4].toFixed(2)};d=length(e);if(fin>.5&&d<R*1.3){float k=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.18-k,R*1.18,d));c=mix(c,uC,mark(e,R,1.));}
float pl=0.;${lines.z.map((z) => `pl+=ln(p.z,${z.toFixed(2)})*fus;`).join('')}${lines.x.map((x) => `pl+=ln(ax,${x.toFixed(2)})*step(1.05,ax)*step(p.z,4.6);`).join('')}pl+=step(1.2,ax)*step(ax,${(tip - .5).toFixed(2)})*(ln(p.z-ax*.55,${lines.d.toFixed(2)}))*.7;c*=1.-.5*clamp(pl,0.,1.);
c*=.90+.2*sm;c*=1.-.45*smoothstep(5.2,7.4,p.z)*fus*(.5+.7*sm);
float D=0.;D=max(D,uDm.x*smoothstep(${(.16 - side).toFixed(2)},${(-.64 - side).toFixed(2)},p.x)*step(p.z,4.6));D=max(D,uDm.y*smoothstep(${(side - .16).toFixed(2)},${(side + .64).toFixed(2)},p.x)*step(p.z,4.6));D=max(D,uDm.z*smoothstep(4.4,5.4,p.z)*max(step(.8,ax),step(.8,p.y)));D=max(D,uDm.w*smoothstep(3.2,5.,p.z)*fus);float b=smoothstep(1.0-D*.72,1.32-D*.5,vn(p*3.1)*.62+vn(p*8.3)*.38+.12);c=mix(c,vec3(.020,.018,.017),b*.9);rough=.42+.16*sm;metal=.22;gloss(sm,rough,metal);rough=mix(rough,.95,b);metal*=1.-b;return c;}
`;

export const JETS = {
  elva: { geo: elva, noz: [[0, .05, 7.97, .45]], flap: [2.6, .12], stab: [6.6, -.05], mid: { wl: [-3.7, .1, 1.6], wr: [3.7, .1, 1.6], tail: [0, 1.2, 6] }, paint: jetPaint({ nose: -6.2, side: 1.16, tip: 5.0, wing: [3.5, 1.75, .72], fin: [.95, 3.12, 5.75, 2.35, .5], lines: { z: [-3.1, -.9, 1.3, 3.3, 5.1], x: [2.2, 3.4, 4.4], d: 1.35 } }) },
  qarishkhali: { geo: qarishkhali, noz: [[-.68, .05, 7.77, .52, .36], [.68, .05, 7.77, .52, .36]], flap: [3.25, .1], stab: [7, 0], mid: { wl: [-4.2, .1, 1.8], wr: [4.2, .1, 1.8], tail: [0, 1, 6] }, paint: jetPaint({ nose: -7.5, glare: -6.1, side: 2.0, tip: 5.75, blot: .8, wing: [4.05, 2.2, .85], fin: [1.1, 2.55, 5.55, 1.85, .42], lines: { z: [-5.6, -3.6, -1.2, 1.4, 3.6, 5.6], x: [2.6, 3.8, 5], d: .9 } }) },
  paskunji: { geo: paskunji, noz: [[-1.16, .06, 5.32, .27], [1.16, .06, 5.32, .27]], flap: [1.05, .34], stab: [6.2, .82], mid: { wl: [-4.4, .3, 0], wr: [4.4, .3, 0], tail: [0, 1.4, 6] }, paint: jetPaint({ nose: -6.7, glare: -5.5, side: 1.8, tip: 6.0, blot: 1.35, wing: [3.55, .1, .72], fin: [1.2, 3.0, 6.05, 2.25, .5], lines: { z: [-4.9, -2.7, -.4, 1.8, 3.4], x: [2.2, 3.6, 5.2], d: -1 } }) },
};

// the homing missile: a thin white body, small wings in front, larger ones behind
export const ROCKET = once(() => { const cross = (S) => [wing(S.map(([r, z, c]) => [r, 0, z, c, .05]), 1, { sub: 1 }), wing(S.map(([r, z, c]) => [r, 0, z, c, .05]), -1, { sub: 1 }), wing(S.map(([r, z, c]) => [0, r, z, c, .05]), 1, { vertical: true, sub: 1 }), wing(S.map(([r, z, c]) => [0, -r, z, c, .05]), 1, { vertical: true, sub: 1 })]; return join([loft([[-1.55, .012, .012, 0, 2], [-1.44, .055, .055, 0, 2], [-1.2, .085, .085, 0, 2], [0, .09, .09, 0, 2], [1.45, .09, .09, 0, 2], [1.55, .07, .07, 0, 2]], 14, 2), ...cross([[.07, -1.02, .3], [.27, -.84, .1]]), ...cross([[.07, .95, .56], [.36, 1.28, .24]])]); });

// The fire behind the engine: a glowing disc that follows the throttle, and the long flame of the afterburner with its bright knots.
const FIRE = new THREE.CylinderGeometry(1, .62, 1, 24, 1, true); FIRE.rotateX(Math.PI / 2); FIRE.translate(0, 0, .5);
export function flame([x, y, z, r, flat = 1]) {
  const o = new THREE.Group(), u = { uK: { value: 0 }, uG: { value: 0 }, uT: { value: Math.random() * 9 } }, pre = { glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u };
  const m = new THREE.ShaderMaterial({ ...pre, vertexShader: 'out vec3 vN,vP;out float vL;void main(){vL=position.z;vN=mat3(modelMatrix)*vec3(position.xy,0.);vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'out highp vec4 O;in vec3 vN,vP;in float vL;uniform float uK,uT;void main(){float f=abs(dot(normalize(vN),normalize(cameraPosition-vP))),l=clamp(vL,0.,1.);float k=pow(.5+.5*cos(l*26.-.6),5.)*(1.-l)*1.5;float a=pow(f,1.8)*pow(max(1.-l,0.),1.7)*(.85+.15*sin(uT*61.+l*17.))*uK;vec3 c=mix(vec3(3.2,3.6,8.5),vec3(9.,3.1,.6),smoothstep(.0,.30,l))*.85;c+=vec3(16.,11.,7.)*k*pow(f,3.);O=vec4(c*a,a*.10);}' });
  const d = new THREE.ShaderMaterial({ ...pre, vertexShader: 'out vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'out highp vec4 O;in vec2 vU;uniform float uK,uG,uT;void main(){float r=length(vU);float e=smoothstep(1.,.86,r);vec3 c=mix(vec3(.02),vec3(3.4,.95,.18)*(.25+.75*r),uG);c=mix(c,vec3(8.,5.,2.6)*(1.15-.6*r),uK);O=vec4(c*e,e);}' });
  const cone = new THREE.Mesh(FIRE, m), disc = new THREE.Mesh(new THREE.CircleGeometry(1, 24), d); for (const q of [cone, disc]) { q.position.set(x, y, z); q.frustumCulled = false; o.add(q); } cone.renderOrder = 7; disc.renderOrder = 6; disc.scale.set(r, r * flat, 1); disc.position.z += .02;
  return { o, set(p, dt) { const on = !p.dead && p.hp.eng > 0; u.uT.value += dt; u.uG.value += ((on ? .25 + .5 * p.ctl.thr : .05) - u.uG.value) * (1 - Math.exp(-dt * 6)); u.uK.value += ((on && p.boosting ? 1 : 0) - u.uK.value) * (1 - Math.exp(-dt * (p.boosting ? 14 : 7))); const k = u.uK.value; cone.visible = k > .02; cone.scale.set(r * .92, r * .92 * flat, (3.4 + 3.4 * k) * Math.max(r, .38) / .45 * (.95 + .05 * Math.sin(u.uT.value * 47))); } };
}
