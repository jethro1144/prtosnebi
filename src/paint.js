// The paint of the jets, as shader code. One program for all of them: what differs from jet to jet are only the numbers in jetPaint,
// because every program of its own takes the graphics card half a second and more when the first fight begins.
// Two greys of the same colour with hard edges, a dark nose, the sign of the sun on the wing and on the tail, thin lines between the panels.
const LINES = 8, row = (L) => Array.from({ length: LINES }, (_, i) => L[i] ?? 1e3);
export const jetPaint = ({ nose, glare = -4.6, wing, fin, lines, side, tip, blot = 1 }) => {
  if (lines.z.length > LINES || lines.x.length > LINES) throw new Error('too many lines on the paint'); const o = { jNose: nose, jGlare: glare, jWing: wing, jFin: fin, jLz: row(lines.z), jLx: row(lines.x), jLd: lines.d, jSide: side, jTip: tip, jBlot: blot }; return Object.fromEntries(Object.entries(o).map(([k, value]) => [k, { value }]));
};
export const JETPAINT = /* glsl */`
uniform float jNose,jGlare,jSide,jTip,jBlot,jLd,jWing[3],jFin[5],jLz[${LINES}],jLx[${LINES}];
vec3 paint(out float rough,out float metal){vec3 p=vO,n=normalize(vON)*(gl_FrontFacing?1.:-1.);float sm=(vn(p*2.3)+vn(p*6.1)*.5)/1.5,ax=abs(p.x),fus=step(ax,jSide);
float q=vn(p*vec3(.62,.62,.40)*jBlot+7.3)*.7+vn(p*vec3(1.3,1.3,.8)*jBlot+2.1)*.3,wq=fwidth(q)*1.2;vec3 c=mix(uA,mix(uA,uB,.42),smoothstep(.52-wq,.52+wq,q));c=mix(c,uB,smoothstep(-.05,-.22,n.y+.05*(sm-.5)));if(uPat>.5)c=camo(c,p,n,smoothstep(-.05,-.22,n.y));
float wn=fwidth(p.z);c=mix(c,mix(uA,vec3(.05),.6),1.-smoothstep(jNose-wn,jNose+wn,p.z));c=mix(c,uD,band(p.z,jNose,jNose+.09)*fus);c=mix(c,vec3(.035,.04,.045),band(p.z,jNose+.09,jGlare)*step(.22,p.y)*step(ax,.34));
c=mix(c,uC,smoothstep(jTip-.02,jTip+.02,ax));c=mix(c,uD,band(ax,jTip-.16,jTip)*step(p.z,5.));
vec2 e=vec2(ax-jWing[0],p.z-jWing[1]);float R=jWing[2],d=length(e);if(d<R*1.3&&n.y>.5){float k=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.2-k,R*1.2,d));c=mix(c,uC,mark(e,R,-1.));}
float fin=step(jFin[0],p.y)*step(3.,p.z)*step(.6,abs(n.x));c=mix(c,uC,fin*step(jFin[1],p.y));c=mix(c,uD,fin*band(p.y,jFin[1]-.12,jFin[1]));e=vec2(p.z-jFin[2],p.y-jFin[3]);R=jFin[4];d=length(e);if(fin>.5&&d<R*1.3){float k=fwidth(d);c=mix(c,uD,1.-smoothstep(R*1.18-k,R*1.18,d));c=mix(c,uC,mark(e,R,1.));}
float pl=0.,out1=step(1.05,ax)*step(p.z,4.6);for(int i=0;i<${LINES};i++){pl+=ln(p.z,jLz[i])*fus;pl+=ln(ax,jLx[i])*out1;}pl+=step(1.2,ax)*step(ax,jTip-.5)*(ln(p.z-ax*.55,jLd))*.7;c*=1.-.5*clamp(pl,0.,1.);
c*=.90+.2*sm;c*=1.-.45*smoothstep(5.2,7.4,p.z)*fus*(.5+.7*sm);
float D=0.;D=max(D,uDm.x*smoothstep(.16-jSide,-.64-jSide,p.x)*step(p.z,4.6));D=max(D,uDm.y*smoothstep(jSide-.16,jSide+.64,p.x)*step(p.z,4.6));D=max(D,uDm.z*smoothstep(4.4,5.4,p.z)*max(step(.8,ax),step(.8,p.y)));D=max(D,uDm.w*smoothstep(3.2,5.,p.z)*fus);float b=smoothstep(1.0-D*.72,1.32-D*.5,vn(p*3.1)*.62+vn(p*8.3)*.38+.12);c=mix(c,vec3(.020,.018,.017),b*.9);rough=.42+.16*sm;metal=.22;gloss(sm,rough,metal);rough=mix(rough,.95,b);metal*=1.-b;return c;}
`;
