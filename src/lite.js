// The light mode: the same places drawn with a small part of the work, for computers without a strong graphics card.
// The colour of the whole ground is painted once into a picture; haze and light are counted at the corners of the shapes, not at every pixel.
import * as THREE from 'three';
import { N, CELL, HALF } from './world.js';
import { U, LIGHT, TER, TILE, GROUND, mat, f } from './land.js';

const SIZE = 2048, UV = `(p.xz+${f(HALF)})/${f(N * CELL)}+${f(.5 / N)}`;
// haze() of land.js in two parts: colour * e + a
export const HAZE = /* glsl */`void hazes(vec3 p,vec3 cam,out vec3 e,out vec3 a){vec3 v=p-cam;float d=length(v),dy=v.y/900.,k=exp(-max(cam.y,0.)/900.);float t=abs(dy)>.001?k*(1.-exp(-dy))/dy:k;t*=d/15500.;t*=1.+t*.35;e=exp(-t*vec3(.72,1.,1.42));vec3 q=v/d;q.y=max(q.y,0.)*.4+.02;a=sky(normalize(q))*.94*(1.-e);}\n`;
const FLAT = 'in vec3 vC;void main(){O=vec4(vC,1.);}', PRE = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

// the ground as it looks from 300 m, light and shadows included; alpha: how much of a rock it is. The square root keeps the dark colours smooth and leaves room for the bright snow
function bake(r) {
  const to = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.MirroredRepeatWrapping, wrapT: THREE.MirroredRepeatWrapping, anisotropy: 2 }), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const m = mat({ depthTest: false, depthWrite: false, vertexShader: 'out vec2 vU;void main(){vU=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `${TER}${GROUND}in vec2 vU;float hh(vec2 g){vec2 i=clamp(floor(g),vec2(0.),vec2(${f(N - 2)})),k=clamp(g-i,0.,1.);ivec2 j=ivec2(i);return mix(mix(texelFetch(tH,j,0).r,texelFetch(tH,j+ivec2(1,0),0).r,k.x),mix(texelFetch(tH,j+ivec2(0,1),0).r,texelFetch(tH,j+1,0).r,k.x),k.y);}
void main(){vec2 g=vU*${f(N)}-.5;vec3 p=vec3(g.x*${f(CELL)}-${f(HALF)},hh(g),g.y*${f(CELL)}-${f(HALF)});vec2 s=texture(tN,vU).xy*2.-1.;O=vec4(sqrt(max(ground(p,vU,300.,vec3(0.,1.,0.)),0.)*.25),smoothstep(.16,.36,1.-sqrt(max(.02,1.-dot(s,s)))));}` });
  const q = new THREE.Mesh(g, m), s = new THREE.Scene(), was = r.getRenderTarget(), pl = U.uPl.value.clone(); q.frustumCulled = false; s.add(q); U.uPl.value.set(0, -999, 0); r.setRenderTarget(to); r.render(s, new THREE.OrthographicCamera()); r.setRenderTarget(was); U.uPl.value.copy(pl); m.dispose(); g.dispose(); return to.texture;
}

export function lightLand(land, r) {
  const share = (m, k) => ({ [k]: m.uniforms[k] }), O = land.own ? land.own : { trees: land.tm, sky: land.sm, clouds: land.cl.material, puffs: land.puffs };
  return {
    ground: mat({ side: THREE.DoubleSide, uniforms: { tB: { value: bake(r) } }, vertexShader: `${HAZE}${TILE}out vec2 vU,vD,vR;out vec3 vE,vA;out vec2 vF;void main(){vec3 p=tile();float d=distance(p,cameraPosition);vU=${UV};vD=p.xz/96.;vR=vec2(p.x+p.z,p.y*1.5)/310.;vF=vec2(1.4*(1.-smoothstep(120.,1500.,d)),1.25*(1.-smoothstep(900.,6000.,d)));hazes(p,cameraPosition,vE,vA);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: 'uniform sampler2D tB,tZ;in vec2 vU,vD,vR,vF;in vec3 vE,vA;void main(){vec4 b=texture(tB,vU);vec2 g=texture(tZ,vD).ba,r=texture(tZ,vR).ba;float k=mix((g.x*.6+g.y*.4-.5)*vF.x,(r.x*.7+r.y*.3-.5)*vF.y,b.a);O=vec4(b.rgb*b.rgb*4.*(1.+k)*vE+vA,1.);}' }),
    // no mirror picture of the mountains, only their dark tone near the horizon
    water: mat({ vertexShader: 'out vec3 vP;void main(){vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: /* glsl */`uniform sampler2D tN,tL,tZ;uniform float uTime;in vec3 vP;
void main(){vec3 p=vP;vec2 uv=${UV};float dep=texture(tN,uv).a*24.-12.;if(dep>3.)discard;vec3 v=p-cameraPosition;float d=length(v),k=1./(1.+d/900.);v/=d;
vec2 g=(texture(tZ,p.xz/46.+uTime*vec2(.011,.007)).xy-.5)*.46+(texture(tZ,p.xz/210.+uTime*.003).xy-.5)*.24;vec3 n=normalize(vec3(-g.x*k,1.,-g.y*k)),r=reflect(v,n);r.y=abs(r.y)+.01;float F=.025+.975*pow(1.-max(dot(-v,n),0.),5.),sh=texture(tL,uv).r;
vec3 rc=mix(vec3(.19,.24,.26),sky(r),smoothstep(.0,.26,r.y)),c=mix(mix(vec3(.10,.155,.125),vec3(.012,.062,.075),smoothstep(0.,-10.,dep))*(.35+.75*sh),rc,F);c+=SUNC*sh*14.*F*pow(max(dot(n,normalize(SUN-v)),0.),mix(900.,190.,smoothstep(0.,2500.,d)));
c=mix(c,vec3(.75)*(.3+.7*sh),.22*smoothstep(-1.4,.4,dep)*(1.-smoothstep(300.,1800.,d)));O=vec4(haze(c,p,cameraPosition),1.);}` }),
    sky: mat({ depthWrite: false, uniforms: share(O.sky, 'uInv'), vertexShader: O.sky.vertexShader.slice(LIGHT.length), fragmentShader: /* glsl */`uniform sampler2D tZ;uniform float uTime;in vec3 vD;
void main(){vec3 d=normalize(vD),c=sky(d);float m=max(dot(d,SUN),0.);vec2 q=d.xz/(max(d.y,.01)+.12);float w=texture(tZ,q*vec2(.10,.22)+uTime*.0004).b;c=mix(c,vec3(1.05,1.0,.95)*(.85+.9*pow(m,10.)),smoothstep(.45,.80,w)*smoothstep(.02,.28,d.y)*.5);c+=vec3(1.,.86,.66)*(smoothstep(.99985,.99994,m)*26.+pow(m,900.)*1.6);O=vec4(c,1.);}` }),
    trees: mat({ side: THREE.DoubleSide, uniforms: share(O.trees, 'uFar'), vertexShader: /* glsl */`uniform sampler2D tL;uniform float uFar;in vec4 aP,iP;out vec3 vC;
void main(){float d=distance(iP.xyz,cameraPosition),s=iP.w*(1.-smoothstep(uFar*.8,uFar,d)),r=fract(iP.x*.137+iP.z*.071);float a=r*6.28,c=cos(a),q=sin(a);vec3 b=aP.xyz;b.xz=mat2(c,q,-q,c)*b.xz*(.85+.35*r);vec3 n=normalize(vec3(b.x,.09+.1*aP.w,b.z)),p=iP.xyz+b*s;float k=aP.y,sh=textureLod(tL,(iP.xz+${f(HALF)})/${f(N * CELL)},0.).r;
vec3 t=mix(vec3(.030,.062,.024),vec3(.072,.098,.030),r);t=mix(t,vec3(.120,.088,.026),step(.955,r))*(.5+.8*k);vC=haze(t*(SUNC*(max(dot(n,SUN),0.)*.85+.15)*sh*(.45+.55*k)+amb(n)*.8*(.4+.6*k)),p,cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: FLAT }),
    stones: mat({ side: THREE.DoubleSide, vertexShader: `uniform sampler2D tL;in vec3 aC;out vec3 vC;void main(){vec3 n=normalize(normal),p=position;float sh=textureLod(tL,(p.xz+${f(HALF)})/${f(N * CELL)},0.).r;vC=haze(aC*(SUNC*max(dot(n,SUN),0.)*sh+amb(n)*.8),p,cameraPosition);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: FLAT }),
    // half of the puffs, each a little larger
    clouds: mat({ ...PRE, uniforms: share(O.clouds, 'tP'), vertexShader: /* glsl */`${HAZE}in vec4 iA,iB;out vec3 vO,vE,vA;out vec2 vU;out float vK,vM;void main(){float a=iB.w*6.28,c=cos(a),s=sin(a);vec2 q=mat2(c,s,-s,c)*position.xy;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]),p=iA.xyz+(r*q.x+u*q.y*.82)*iA.w;vO=normalize(iB.xyz*1.2+(r*q.x+u*q.y)*.75);
vU=(position.xy*.5+.5+vec2(floor(fract(iB.w*7.)*2.),floor(fract(iB.w*13.)*2.)))*.5;float d=distance(iA.xyz,cameraPosition);vK=smoothstep(iA.w*.25,iA.w*1.25,d)*.92;vM=pow(max(dot(normalize(p-cameraPosition),SUN),0.),8.);hazes(p,cameraPosition,vE,vA);gl_Position=vK<.01?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: /* glsl */`uniform sampler2D tP;in vec3 vO,vE,vA;in vec2 vU;in float vK,vM;
void main(){vec4 t=texture(tP,vU);float a=t.a*vK;vec3 n=vO+(t.r-.5)*.9;vec3 c=mix(vec3(.40,.47,.60),vec3(1.62,1.46,1.26),smoothstep(-.55,.95,dot(n,SUN)))*(.86+.28*t.r)*(.82+.18*smoothstep(-.8,.5,vO.y));c+=vec3(1.17,.855,.56)*vM*(1.-t.a*.75);O=vec4((c*vE+vA)*a,a);}` }),
    puffs: O.puffs.filter((_, i) => i % 2 === 0).map((p) => ({ ...p, s: p.s * 1.22 })),
  };
}
