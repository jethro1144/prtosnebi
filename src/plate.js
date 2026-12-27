// The name of the plane stands in the landscape behind the plane, taller than the plane itself. Only in the menu.
import * as THREE from 'three';

const W = 1440, H = 600, FONT = '"Noto Sans Georgian",sans-serif', dir = new THREE.Vector3(), fwd = new THREE.Vector3();
export class Plate {
  constructor(scene) {
    this.cv = document.createElement('canvas'); this.cv.width = W; this.cv.height = H; this.tx = new THREE.CanvasTexture(this.cv); this.tx.anisotropy = 4; this.u = { uT: { value: this.tx }, uK: { value: 0 } };
    this.o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ glslVersion: THREE.GLSL3, uniforms: this.u, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, vertexShader: 'out vec2 vU;void main(){vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'out highp vec4 O;in vec2 vU;uniform sampler2D uT;uniform float uK;void main(){float a=texture(uT,vU).a*uK;O=vec4(vec3(1.95,1.72,1.34)*a,a);}' }));
    this.o.frustumCulled = false; this.o.renderOrder = 5; this.o.visible = false; scene.add(this.o);
  }
  write(text) {
    if (text === this.text) return; this.text = text; this.k = 0; const f = `900 100px ${FONT}`, draw = () => { const g = this.cv.getContext('2d'); g.clearRect(0, 0, W, H); g.fontStretch = 'extra-condensed'; g.textAlign = 'center'; g.font = f; const px = Math.min(600, 100 * (W - 30) / g.measureText(text).width); g.font = `900 ${px}px ${FONT}`; g.fillStyle = '#fff'; g.fillText(text, W / 2, H / 2 + px * .357); this.tx.needsUpdate = true; };
    draw(); if (document.fonts && !document.fonts.check(f, text)) document.fonts.load(f, text).then(() => this.text === text && draw(), () => {});
  }
  // x, y: where on the screen (-1..1), z: how far away, w: its width as a part of the screen's width
  show(cam, x, y, z, w, dt) {
    this.k = Math.min(1, (this.k || 0) + dt * 3.2); const e = 1 - (1 - this.k) ** 3; this.o.visible = true; this.u.uK.value = e; dir.set(x, y - (1 - e) * .05, .5).unproject(cam).sub(cam.position).normalize(); cam.getWorldDirection(fwd); this.o.position.copy(cam.position).addScaledVector(dir, z / dir.dot(fwd)); this.o.quaternion.copy(cam.quaternion);
    const width = 2 * z * Math.tan(cam.fov * Math.PI / 360) * cam.aspect * w; this.o.scale.set(width, width * H / W, 1);
  }
  hide() { this.o.visible = false; }
}
