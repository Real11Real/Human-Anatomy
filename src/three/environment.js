// Scene dressing: gradient backdrop, holographic floor platform, floating particles, stage ring.
import * as THREE from 'three';
import { shared } from './materials.js';

export function createBackdrop() {
  const geo = new THREE.SphereGeometry(30, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { uTop: { value: new THREE.Color('#0a1a33') }, uBottom: { value: new THREE.Color('#02050b') }, uGlow: { value: new THREE.Color('#0b3a5e') } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uGlow; varying vec3 vP;
      void main(){
        float t = smoothstep(-0.6, 0.7, vP.y);
        vec3 c = mix(uBottom, uTop, t);
        float g = pow(max(0.0, dot(vP, normalize(vec3(0.0, 0.05, -1.0)))), 6.0);
        c += uGlow * g * 0.55;
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(geo, mat);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

export function createPlatform() {
  const g = new THREE.Group();
  const ringMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const mats = [];
  const rings = [
    [0.36, 0.372, '#39c6ff', 0.55],
    [0.43, 0.434, '#39c6ff', 0.35],
    [0.5, 0.503, '#1e88ff', 0.25],
    [0.62, 0.622, '#1e88ff', 0.14],
  ];
  for (const [a, b, c, o] of rings) {
    const m = ringMat(c, o);
    mats.push(m);
    const mesh = new THREE.Mesh(new THREE.RingGeometry(a, b, 128), m);
    mesh.rotation.x = -Math.PI / 2;
    g.add(mesh);
  }
  // tick marks ring (rotating)
  const ticks = new THREE.Group();
  const tickMat = ringMat('#5fe0ff', 0.5);
  mats.push(tickMat);
  for (let i = 0; i < 72; i++) {
    const len = i % 6 === 0 ? 0.035 : 0.015;
    const t = new THREE.Mesh(new THREE.PlaneGeometry(0.003, len), tickMat);
    const a = (i / 72) * Math.PI * 2;
    t.position.set(Math.cos(a) * 0.395, 0, Math.sin(a) * 0.395);
    t.rotation.x = -Math.PI / 2;
    t.rotation.z = -a + Math.PI / 2;
    ticks.add(t);
  }
  g.add(ticks);
  // arcs
  const arcs = new THREE.Group();
  const arcMat = ringMat('#7ff4ff', 0.7);
  mats.push(arcMat);
  for (let i = 0; i < 3; i++) {
    const arc = new THREE.Mesh(new THREE.RingGeometry(0.455, 0.463, 64, 1, (i / 3) * Math.PI * 2, Math.PI / 3.2), arcMat);
    arc.rotation.x = -Math.PI / 2;
    arcs.add(arc);
  }
  g.add(arcs);
  // glow disc
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.62, 64),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uColor: { value: new THREE.Color('#0d6fb3') }, uOpacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main(){ float d = length(vUv-0.5)*2.0; float a = smoothstep(1.0, 0.0, d) * 0.55; float grid = step(0.96, fract(vUv.x*30.0)) + step(0.96, fract(vUv.y*30.0)); a += grid * 0.08 * smoothstep(1.0, 0.2, d); gl_FragColor = vec4(uColor * a * uOpacity, a * uOpacity); }`,
    }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -0.001;
  g.add(disc);
  g.position.y = 0.002;
  g.userData = { ticks, arcs, mats, disc };
  return g;
}

export function createParticles(count = 420) {
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const r = 0.25 + Math.random() * 1.2;
    const a = Math.random() * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = Math.random() * 2.2;
    pos[i * 3 + 2] = Math.sin(a) * r - 0.2;
    seed[i] = Math.random();
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { ...shared, uPixel: { value: 1 }, uOpacity: { value: 1 } },
    vertexShader: `uniform float uTime; uniform float uPixel; attribute float seed; varying float vA;
      void main(){
        vec3 p = position;
        p.y = mod(p.y + uTime * (0.03 + seed * 0.05), 2.4) - 0.1;
        p.x += sin(uTime * 0.3 + seed * 20.0) * 0.03;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + seed * 3.0) * uPixel * (3.0 / -mv.z);
        vA = 0.25 + 0.75 * sin(uTime * (0.5 + seed) + seed * 30.0) * 0.5 + 0.375;
        vA *= smoothstep(-0.1, 0.3, p.y) * smoothstep(2.3, 1.6, p.y);
      }`,
    fragmentShader: `uniform float uOpacity; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); float a = smoothstep(0.5, 0.0, d) * vA * uOpacity; gl_FragColor = vec4(vec3(0.35, 0.85, 1.0) * a, a); }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  return pts;
}

// Holographic presentation ring that appears under a detached organ
export function createStageRing() {
  const g = new THREE.Group();
  const mk = (r0, r1, color, op, segs = 96, theta = Math.PI * 2) => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(r0, r1, segs, 1, 0, theta),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
    );
    m.rotation.x = -Math.PI / 2;
    m.userData.baseOpacity = op;
    return m;
  };
  const r1 = mk(0.92, 0.95, '#5fe6ff', 0.75);
  const r2 = mk(1.04, 1.05, '#2b9dff', 0.45);
  const r3 = mk(0.98, 1.0, '#9ff8ff', 0.9, 48, Math.PI * 0.6);
  const r4 = mk(0.98, 1.0, '#9ff8ff', 0.9, 48, Math.PI * 0.6);
  r4.rotation.z = Math.PI;
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(1.1, 64),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 1 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: `uniform float uOpacity; varying vec2 vUv; void main(){ float d = length(vUv-0.5)*2.0; float a = smoothstep(1.0, 0.0, d); a = a*a*0.45*uOpacity; gl_FragColor = vec4(vec3(0.1,0.55,1.0)*a, a);} `,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.userData.isGlow = true;
  const spinner = new THREE.Group();
  spinner.add(r3, r4);
  g.add(glow, r1, r2, spinner);
  g.userData = { spinner, items: [r1, r2, r3, r4], glow };
  g.visible = false;
  return g;
}

export function setStageRingOpacity(ring, k) {
  for (const m of ring.userData.items) m.material.opacity = m.userData.baseOpacity * k;
  ring.userData.glow.material.uniforms.uOpacity.value = k;
  ring.visible = k > 0.001;
}
