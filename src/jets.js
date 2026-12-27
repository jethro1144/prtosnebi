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

// Two greys of the same colour with hard edges, a dark nose, the sign of the sun on the wing and on the tail, thin lines between the panels.
const jetPaint = ({ nose, wing: w, fin: f, lines, side, tip }) => /* glsl */`
vec3 paint(out float rough,out float metal){vec3 p=vO,n=normalize(vON)*(gl_FrontFacing?1.:-1.);float sm=(vn(p*2.3)+vn(p*6.1)*.5)/1.5,ax=abs(p.x),fus=step(ax,${side.toFixed(2)});
float q=vn(p*vec3(.62,.62,.40)+7.3)*.7+vn(p*vec3(1.3,1.3,.8)+2.1)*.3,wq=fwidth(q)*1.2;vec3 c=mix(uA,mix(uA,uB,.42),smoothstep(.52-wq,.52+wq,q));c=mix(c,uB,smoothstep(-.05,-.22,n.y+.05*(sm-.5)));
float wn=fwidth(p.z);c=mix(c,mix(uA,vec3(.05),.6),1.-smoothstep(${nose.toFixed(2)}-wn,${nose.toFixed(2)}+wn,p.z));c=mix(c,uD,band(p.z,${nose.toFixed(2)},${(nose + .09).toFixed(2)})*fus);c=mix(c,vec3(.035,.04,.045),band(p.z,${(nose + .09).toFixed(2)},-4.6)*step(.22,p.y)*step(ax,.34));
c=mix(c,uC,smoothstep(${tip.toFixed(2)}-.02,${tip.toFixed(2)}+.02,ax));c=mix(c,uD,band(ax,${(tip - .16).toFixed(2)},${tip.toFixed(2)})*step(p.z,5.));
vec2 e=vec2(ax-${w[0].toFixed(2)},p.z-${w[1].toFixed(2)});float R=${w[2].toFixed(2)},d=length(e);if(d<R*1.3&&n.y>.5){float k=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.2-k,R*1.2,d));c=mix(c,uC,borj(e*vec2(sign(p.x),1.),R));}
float fin=step(${f[0].toFixed(2)},p.y)*step(3.,p.z)*step(.6,abs(n.x));c=mix(c,uC,fin*step(${f[1].toFixed(2)},p.y));c=mix(c,uD,fin*band(p.y,${(f[1] - .12).toFixed(2)},${f[1].toFixed(2)}));e=vec2(p.z-${f[2].toFixed(2)},p.y-${f[3].toFixed(2)});R=${f[4].toFixed(2)};d=length(e);if(fin>.5&&d<R*1.3){float k=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.18-k,R*1.18,d));c=mix(c,uC,borj(e*vec2(sign(p.x),1.),R));}
float pl=0.;${lines.z.map((z) => `pl+=ln(p.z,${z.toFixed(2)})*fus;`).join('')}${lines.x.map((x) => `pl+=ln(ax,${x.toFixed(2)})*step(1.05,ax)*step(p.z,4.6);`).join('')}pl+=step(1.2,ax)*step(ax,${(tip - .5).toFixed(2)})*(ln(p.z-ax*.55,${lines.d.toFixed(2)}))*.7;c*=1.-.5*clamp(pl,0.,1.);
c*=.90+.2*sm;c*=1.-.45*smoothstep(5.2,7.4,p.z)*fus*(.5+.7*sm);
float D=0.;D=max(D,uDm.x*smoothstep(-1.,-1.8,p.x)*step(p.z,4.6));D=max(D,uDm.y*smoothstep(1.,1.8,p.x)*step(p.z,4.6));D=max(D,uDm.z*smoothstep(4.4,5.4,p.z)*max(step(.8,ax),step(.8,p.y)));D=max(D,uDm.w*smoothstep(3.2,5.,p.z)*fus);float b=smoothstep(1.0-D*.72,1.32-D*.5,vn(p*3.1)*.62+vn(p*8.3)*.38+.12);c=mix(c,vec3(.020,.018,.017),b*.9);rough=mix(.42+.16*sm,.95,b);metal=.22*(1.-b);return c;}
`;

export const JETS = {
  elva: { geo: elva, noz: [[0, .05, 7.97, .45]], flap: [2.6, .12], stab: [6.6, -.05], mid: { wl: [-3.7, .1, 1.6], wr: [3.7, .1, 1.6], tail: [0, 1.2, 6] }, paint: jetPaint({ nose: -6.2, side: 1.16, tip: 5.0, wing: [3.5, 1.75, .72], fin: [.95, 3.12, 5.75, 2.35, .5], lines: { z: [-3.1, -.9, 1.3, 3.3, 5.1], x: [2.2, 3.4, 4.4], d: 1.35 } }) },
};

// the homing missile: a thin white body, small wings in front, larger ones behind
export const ROCKET = once(() => { const cross = (S) => [wing(S.map(([r, z, c]) => [r, 0, z, c, .05]), 1, { sub: 1 }), wing(S.map(([r, z, c]) => [r, 0, z, c, .05]), -1, { sub: 1 }), wing(S.map(([r, z, c]) => [0, r, z, c, .05]), 1, { vertical: true, sub: 1 }), wing(S.map(([r, z, c]) => [0, -r, z, c, .05]), 1, { vertical: true, sub: 1 })]; return join([loft([[-1.55, .012, .012, 0, 2], [-1.44, .055, .055, 0, 2], [-1.2, .085, .085, 0, 2], [0, .09, .09, 0, 2], [1.45, .09, .09, 0, 2], [1.55, .07, .07, 0, 2]], 14, 2), ...cross([[.07, -1.02, .3], [.27, -.84, .1]]), ...cross([[.07, .95, .56], [.36, 1.28, .24]])]); });

// The fire behind the engine: a glowing disc that follows the throttle, and the long flame of the afterburner with its bright knots.
const FIRE = new THREE.CylinderGeometry(1, .62, 1, 24, 1, true); FIRE.rotateX(Math.PI / 2); FIRE.translate(0, 0, .5);
export function flame([x, y, z, r]) {
  const o = new THREE.Group(), u = { uK: { value: 0 }, uG: { value: 0 }, uT: { value: Math.random() * 9 } }, pre = { glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: u };
  const m = new THREE.ShaderMaterial({ ...pre, vertexShader: 'out vec3 vN,vP;out float vL;void main(){vL=position.z;vN=mat3(modelMatrix)*vec3(position.xy,0.);vec4 p=modelMatrix*vec4(position,1.);vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}', fragmentShader: 'out highp vec4 O;in vec3 vN,vP;in float vL;uniform float uK,uT;void main(){float f=abs(dot(normalize(vN),normalize(cameraPosition-vP))),l=vL;float k=pow(.5+.5*cos(l*26.-.6),5.)*(1.-l)*1.5;float a=pow(f,1.8)*pow(1.-l,1.7)*(.85+.15*sin(uT*61.+l*17.))*uK;vec3 c=mix(vec3(3.2,3.6,8.5),vec3(9.,3.1,.6),smoothstep(.0,.30,l))*.85;c+=vec3(16.,11.,7.)*k*pow(f,3.);O=vec4(c*a,a*.10);}' });
  const d = new THREE.ShaderMaterial({ ...pre, vertexShader: 'out vec2 vU;void main(){vU=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'out highp vec4 O;in vec2 vU;uniform float uK,uG,uT;void main(){float r=length(vU);float e=smoothstep(1.,.86,r);vec3 c=mix(vec3(.02),vec3(3.4,.95,.18)*(.25+.75*r),uG);c=mix(c,vec3(8.,5.,2.6)*(1.15-.6*r),uK);O=vec4(c*e,e);}' });
  const cone = new THREE.Mesh(FIRE, m), disc = new THREE.Mesh(new THREE.CircleGeometry(1, 24), d); for (const q of [cone, disc]) { q.position.set(x, y, z); q.frustumCulled = false; o.add(q); } cone.renderOrder = 7; disc.renderOrder = 6; disc.scale.setScalar(r); disc.position.z += .02;
  return { o, set(p, dt) { const on = !p.dead && p.hp.eng > 0; u.uT.value += dt; u.uG.value += ((on ? .25 + .5 * p.ctl.thr : .05) - u.uG.value) * (1 - Math.exp(-dt * 6)); u.uK.value += ((on && p.boosting ? 1 : 0) - u.uK.value) * (1 - Math.exp(-dt * (p.boosting ? 14 : 7))); const k = u.uK.value; cone.visible = k > .02; cone.scale.set(r * .92, r * .92, (3.4 + 3.4 * k) * r / .45 * (.95 + .05 * Math.sin(u.uT.value * 47))); } };
}
