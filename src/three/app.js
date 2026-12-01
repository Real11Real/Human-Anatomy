// AnatomyApp — the WebGL engine: loads the procedural anatomy model, renders it with
// physically based materials + bloom, handles picking, system focus, and the GSAP
// "detach" animation that lifts a clicked part out of the body onto a holographic stage.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';
import { gsap } from 'gsap';
import { createPartMaterial, createSkinMaterial, shared } from './materials.js';
import { createBackdrop, createPlatform, createParticles, createStageRing, setStageRingOpacity } from './environment.js';
import { PARTS } from '../data/parts.js';

THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

export const DEFAULT_VIEW = { pos: new THREE.Vector3(0.0, 1.02, 3.75), target: new THREE.Vector3(0, 0.89, 0) };
const GHOST = 0.07;
const CONTEXT_SKELETON = 0.13;
const STAGE_RADIUS = 0.17;

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();

export class AnatomyApp extends EventTarget {
  constructor(container, { lowPower = false, reducedMotion = false } = {}) {
    super();
    this.container = container;
    this.lowPower = lowPower;
    this.reducedMotion = reducedMotion;
    this.parts = new Map();
    this.mode = 'overview';
    this.selected = null;
    this.hovered = null;
    this.skinVisible = true;
    this.autoRotate = false;
    this.quiz = false;
    this.explode = { t: 0 };
    this.viewShift = { x: 0, y: 0 };
    this.frameInsets = { x: 0, y: 0 }; // screen pixels covered by UI panels (for framing)
    this.timer = new THREE.Timer();
    this.onFrame = null;
    this.ready = false;
    this._pointer = null;
    this._pointerDirty = false;
    this._interactUntil = 0;
    this._initRenderer();
    this._initScene();
    this._initInput();
    this._onResize = () => this.resize();
    window.addEventListener('resize', this._onResize);
  }

  // ------------------------------------------------------------------ setup
  _initRenderer() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const r = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, this.lowPower ? 1.25 : 2);
    r.setPixelRatio(this.pixelRatio);
    r.setSize(w, h);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 0.95;
    r.domElement.setAttribute('aria-hidden', 'true');
    this.container.appendChild(r.domElement);
    this.renderer = r;
    this.canvas = r.domElement;

    this.camera = new THREE.PerspectiveCamera(32, w / h, 0.01, 80);
    this.camera.position.copy(DEFAULT_VIEW.pos);

    const c = new OrbitControls(this.camera, this.canvas);
    c.target.copy(DEFAULT_VIEW.target);
    c.enableDamping = true;
    c.dampingFactor = 0.085;
    c.minDistance = 0.22;
    c.maxDistance = 7.5;
    c.rotateSpeed = 0.75;
    c.zoomSpeed = 0.9;
    c.panSpeed = 0.8;
    c.screenSpacePanning = true;
    c.minPolarAngle = 0.08;
    c.maxPolarAngle = Math.PI - 0.08;
    c.autoRotateSpeed = 0.9;
    c.addEventListener('start', () => {
      this._interactUntil = performance.now() + 3500;
      this._userDragging = true;
    });
    c.addEventListener('end', () => {
      this._interactUntil = performance.now() + 3500;
      this._userDragging = false;
    });
    this.controls = c;

    const rt = new THREE.WebGLRenderTarget(w * this.pixelRatio, h * this.pixelRatio, {
      type: THREE.HalfFloatType,
      samples: this.lowPower ? 0 : 4,
    });
    this.composer = new EffectComposer(r, rt);
    this.composer.setPixelRatio(this.pixelRatio);
    this.composer.setSize(w, h);
  }

  _initScene() {
    const scene = new THREE.Scene();
    this.scene = scene;
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.4;
    pmrem.dispose();
    scene.add(createBackdrop());

    scene.add(new THREE.HemisphereLight('#c4e6ff', '#1b1020', 0.45));
    this.keyLight = new THREE.DirectionalLight('#fff1e2', 1.45);
    this.rimLight = new THREE.DirectionalLight('#5cc8ff', 1.2);
    this.fillLight = new THREE.DirectionalLight('#a9bcff', 0.45);
    scene.add(this.keyLight, this.rimLight, this.fillLight, this.keyLight.target, this.rimLight.target, this.fillLight.target);

    this.platform = createPlatform();
    scene.add(this.platform);
    this.particles = createParticles(this.lowPower ? 180 : 420);
    scene.add(this.particles);
    this.body = new THREE.Group();
    this.body.name = 'body';
    scene.add(this.body);
    this.stageRing = createStageRing();
    scene.add(this.stageRing);
    this.stageRingState = { k: 0 };

    this.composer.addPass(new RenderPass(scene, this.camera));
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), this.lowPower ? 0.25 : 0.32, 0.45, 0.93);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());

    this.raycaster = new THREE.Raycaster();
    this.raycaster.firstHitOnly = true;
    this.ndc = new THREE.Vector2();
    this._skeletal = null;
  }

  _initInput() {
    const el = this.canvas;
    el.style.touchAction = 'none';
    el.addEventListener('pointerdown', (e) => {
      this._down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    });
    el.addEventListener('pointermove', (e) => {
      this._pointer = { x: e.clientX, y: e.clientY, type: e.pointerType };
      this._pointerDirty = true;
      if (this._down && Math.hypot(e.clientX - this._down.x, e.clientY - this._down.y) > 6) this._down.moved = true;
    });
    el.addEventListener('pointerup', (e) => {
      const d = this._down;
      this._down = null;
      if (!d || d.moved || performance.now() - d.t > 650) return;
      this._handleClick(e.clientX, e.clientY);
    });
    el.addEventListener('pointerleave', () => {
      this._pointer = null;
      this._setHover(null);
    });
  }

  resize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this._applyViewOffset();
  }

  // ------------------------------------------------------------------ loading
  async load(url, onProgress = () => {}) {
    const loader = new GLTFLoader();
    loader.setMeshoptDecoder(MeshoptDecoder);
    const gltf = await new Promise((resolve, reject) => {
      loader.load(
        url,
        resolve,
        (e) => {
          const total = e.total || 4.7e6;
          onProgress(Math.min(0.85, (e.loaded / total) * 0.85));
        },
        reject,
      );
    });
    onProgress(0.86);
    await nextFrame();
    gltf.scene.updateMatrixWorld(true);
    const byPart = new Map();
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const partId = o.userData.part;
      const matKey = o.userData.mat;
      if (!partId) return;
      const geo = toBodySpace(o);
      if (!byPart.has(partId)) byPart.set(partId, []);
      byPart.get(partId).push({ name: o.name, matKey, geo });
    });
    let done = 0;
    const total = byPart.size;
    for (const [id, list] of byPart) {
      this._buildPart(id, list);
      done++;
      if (done % 8 === 0) {
        onProgress(0.86 + (done / total) * 0.13);
        await nextFrame();
      }
    }
    onProgress(1);
    this.ready = true;
    // initial states
    for (const p of this.parts.values()) {
      p.state.opacity = this._targetOpacity(p);
      p.pivot.updateMatrixWorld(true);
    }
    return this;
  }

  _buildPart(id, list) {
    const box = new THREE.Box3();
    for (const m of list) {
      m.geo.computeBoundingBox();
      box.union(m.geo.boundingBox);
    }
    const center = box.getCenter(new THREE.Vector3());
    let radius = 0;
    for (const m of list) {
      const pos = m.geo.attributes.position;
      for (let i = 0; i < pos.count; i += 3) {
        _v.fromBufferAttribute(pos, i);
        radius = Math.max(radius, _v.distanceTo(center));
      }
    }
    const pivot = new THREE.Group();
    pivot.name = 'part:' + id;
    pivot.position.copy(center);
    const spin = new THREE.Group();
    const anim = new THREE.Group();
    pivot.add(spin);
    spin.add(anim);
    this.body.add(pivot);
    const data = PARTS[id] || { name: id, systems: [] };
    const part = {
      id,
      data,
      systems: data.systems || [],
      pivot,
      spin,
      anim,
      meshes: [],
      materials: [],
      home: center.clone(),
      center: center.clone(),
      radius: Math.max(radius, 0.004),
      state: { opacity: 1, highlight: 0, flash: 0 },
      target: 1,
      anchor: new THREE.Vector3(),
      explodeWeight: 1,
      baseOrder: 0,
    };
    const matByKey = new Map();
    let anchorSet = false;
    for (const m of list) {
      m.geo.translate(-center.x, -center.y, -center.z);
      m.geo.computeBoundingSphere();
      m.geo.computeBoundsTree();
      let mat = matByKey.get(m.matKey);
      if (!mat) {
        mat = m.matKey === 'skin' ? createSkinMaterial(center) : createPartMaterial(m.matKey, center);
        matByKey.set(m.matKey, mat);
        part.materials.push(mat);
      }
      const mesh = new THREE.Mesh(m.geo, mat);
      mesh.name = m.name;
      mesh.userData.partId = id;
      if (m.matKey === 'skin') mesh.renderOrder = 20;
      else if ((mat.userData.baseOpacity ?? 1) < 1) part.baseOrder = 5;
      // explode direction (body space)
      m.geo.computeBoundingBox();
      const mc = m.geo.boundingBox.getCenter(new THREE.Vector3()).add(center);
      const radial = new THREE.Vector3(mc.x, 0, mc.z + 0.01);
      const rl = radial.length();
      if (rl < 0.015) radial.set(0, 0, 1);
      else radial.divideScalar(rl);
      mesh.userData.explodeDir = radial.multiplyScalar(0.07 + Math.min(rl, 0.4) * 0.9).add(new THREE.Vector3(0, (mc.y - 1.0) * 0.18, 0));
      anim.add(mesh);
      part.meshes.push(mesh);
      if (!anchorSet && (/-L$/.test(m.name) || list.length === 1)) {
        part.anchor.copy(m.geo.boundingSphere.center);
        anchorSet = true;
      }
    }
    if (!anchorSet) part.anchor.set(0, 0, 0);
    if (id === 'skin') {
      part.anchor.set(0.12, 0.25, 0.08);
      part.explodeWeight = 0;
    }
    // left/right halves that are far apart (limbs, inner ears) slide together when shown on the stage
    const sided = part.meshes.length > 1 && part.meshes.every((m) => /-[LR]$/.test(m.name));
    part.pairRadius = part.radius;
    if (sided) {
      const sideMin = { L: Infinity, R: Infinity };
      for (const m of part.meshes) {
        const bb = m.geometry.boundingBox;
        const minX = bb.min.x + center.x, maxX = bb.max.x + center.x;
        const side = m.name.endsWith('-L') ? 'L' : 'R';
        const minAbs = side === 'L' ? minX : -maxX;
        sideMin[side] = Math.min(sideMin[side], minAbs);
      }
      if (sideMin.L > 0.03 && sideMin.R > 0.03) {
        let pairR = 0;
        const gap = Math.min(0.016, Math.max(0.005, part.radius * 0.06));
        for (const m of part.meshes) {
          const side = m.name.endsWith('-L') ? 'L' : 'R';
          const sgn = side === 'L' ? 1 : -1;
          m.userData.pairShift = new THREE.Vector3(-sgn * (sideMin[side] - gap), 0, 0);
          const bs = m.geometry.boundingSphere;
          const c = bs.center.clone().add(m.userData.pairShift);
          pairR = Math.max(pairR, c.length() + bs.radius);
        }
        part.pairable = true;
        part.pairRadius = Math.max(0.004, pairR * 0.92);
      }
    }
    part.state.pair = 0;
    this.parts.set(id, part);
  }

  // ------------------------------------------------------------------ visibility logic
  _targetOpacity(p) {
    if (this.selected) {
      if (p.id === this.selected) return p.id === 'skin' ? 2.2 : 1;
      return Math.min(this._modeOpacity(p), GHOST);
    }
    return this._modeOpacity(p);
  }

  _modeOpacity(p) {
    const S = this.mode;
    if (p.id === 'skin') {
      if (!this.skinVisible && S !== 'sensory') return 0;
      if (S === 'overview') return 1;
      if (S === 'sensory') return 1.7;
      return 0.32;
    }
    if (S === 'overview') {
      if (p.systems.includes('muscular')) return 0;
      if (p.id === 'skull') return 0.42; // see-through skull shows the brain
      return 1;
    }
    if (p.systems.includes(S)) return 1;
    if (S !== 'skeletal' && p.data.system === 'skeletal') return CONTEXT_SKELETON;
    return 0;
  }

  _isPickable(p) {
    if (this.selected) return false;
    if (p.id === 'skin') return this.mode === 'sensory';
    return p.target >= 0.4 && p.state.opacity >= 0.4;
  }

  _refreshTargets(duration = 0.9) {
    for (const p of this.parts.values()) {
      const t = this._targetOpacity(p);
      p.target = t;
      if (p.id === this.selected) continue;
      gsap.to(p.state, { opacity: t, duration: this.reducedMotion ? 0.01 : duration, ease: 'power2.inOut', overwrite: 'auto' });
    }
  }

  // ------------------------------------------------------------------ public API
  setMode(mode, { fly = true } = {}) {
    if (this.selected) this.clearSelection({ silent: true, keepPanel: true });
    this.mode = mode;
    this._refreshTargets();
    if (fly) this.frameMode();
    this.dispatchEvent(new CustomEvent('modechange', { detail: { mode } }));
  }

  frameMode() {
    if (this.mode === 'overview') return this.resetView();
    const box = new THREE.Box3();
    let any = false;
    for (const p of this.parts.values()) {
      if (p.id === 'skin' && this.mode !== 'sensory') continue;
      if (!p.systems.includes(this.mode)) continue;
      box.expandByPoint(_v.copy(p.home).addScalar(-p.radius * 0.6));
      box.expandByPoint(_v.copy(p.home).addScalar(p.radius * 0.6));
      any = true;
    }
    if (!any) return this.resetView();
    const c = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const aspect = this.camera.aspect;
    const W = this.container.clientWidth || window.innerWidth;
    const H = this.container.clientHeight || window.innerHeight;
    const freeH = Math.max(0.35, 1 - this.frameInsets.y / H);
    const freeW = Math.max(0.35, 1 - this.frameInsets.x / W);
    const fitH = size.y / (2 * Math.tan(fov / 2) * freeH);
    const fitW = Math.max(size.x, size.z * 0.6) / (2 * Math.tan(fov / 2) * aspect * freeW);
    const dist = Math.min(Math.max(Math.max(fitH, fitW) * 1.2 + size.z * 0.5, 0.45), 4.6);
    const dir = new THREE.Vector3(0, 0.12, 1).normalize();
    this._flyTo(c.clone().addScaledVector(dir, dist), c, 1.5);
  }

  resetView() {
    this._flyTo(DEFAULT_VIEW.pos.clone(), DEFAULT_VIEW.target.clone(), 1.5);
  }

  setSkinVisible(on) {
    this.skinVisible = on;
    this._refreshTargets(0.7);
  }

  setAutoRotate(on) {
    this.autoRotate = on;
  }

  setExploded(on) {
    gsap.to(this.explode, { t: on ? 1 : 0, duration: this.reducedMotion ? 0.01 : 1.4, ease: on ? 'power3.out' : 'power3.inOut', overwrite: true });
    this.exploded = on;
  }

  setQuizMode(on) {
    this.quiz = on;
    if (on && this.selected) this.clearSelection();
  }

  setViewShift(x, y = 0, duration = 0.9) {
    gsap.to(this.viewShift, { x, y, duration: this.reducedMotion ? 0.01 : duration, ease: 'power3.inOut', overwrite: true, onUpdate: () => this._applyViewOffset() });
  }

  _applyViewOffset() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    const { x, y } = this.viewShift;
    if (Math.abs(x) < 0.5 && Math.abs(y) < 0.5) this.camera.clearViewOffset();
    else this.camera.setViewOffset(w, h, x, y, w, h);
  }

  highlightPart(id, on = true) {
    const p = this.parts.get(id);
    if (!p) return;
    gsap.to(p.state, { highlight: on ? 1 : 0, duration: 0.25, overwrite: 'auto' });
  }

  flashPart(id, color = '#38ff9c') {
    const p = this.parts.get(id);
    if (!p) return;
    for (const m of p.materials) if (m.userData.u?.uFlashColor) m.userData.u.uFlashColor.value.set(color);
    gsap.fromTo(p.state, { flash: 1.4 }, { flash: 0, duration: 1.6, ease: 'power2.out', overwrite: 'auto' });
  }

  selectPart(id) {
    const part = this.parts.get(id);
    if (!part || this.selected === id) return;
    const prev = this.selected;
    if (prev) this._returnPart(this.parts.get(prev), 0.8);
    else this.savedView = { pos: this.camera.position.clone(), target: this.controls.target.clone() };
    if (this.explode.t > 0) this.setExploded(false);
    this.selected = id;
    this._setHover(null);
    this._refreshTargets(0.9);

    // stage position: in front of the part, towards the camera
    const cam = this.camera.position;
    const toCam = _v.copy(cam).sub(part.home);
    const camDist = toCam.length();
    toCam.normalize();
    const pull = Math.min(0.6, camDist * 0.42) + Math.min(part.radius, 0.3) * 0.4;
    const stage = part.home.clone().addScaledVector(toCam, pull);
    stage.y += 0.02;
    const scale = THREE.MathUtils.clamp(STAGE_RADIUS / part.pairRadius, 0.28, 16);
    const vHalf = THREE.MathUtils.degToRad(this.camera.fov) / 2;
    const hHalf = Math.atan(Math.tan(vHalf) * this.camera.aspect);
    const viewDist = (STAGE_RADIUS * 1.75) / Math.sin(Math.min(vHalf, hHalf * 0.95));
    const camPos = stage.clone().addScaledVector(toCam, viewDist);
    camPos.y += 0.03;

    const start = part.pivot.position.clone();
    const ctrl = start.clone().lerp(stage, 0.5).addScaledVector(toCam, 0.15);
    ctrl.y += 0.18 + part.radius * 0.3;
    const startScale = part.pivot.scale.x;
    const flight = { t: 0 };
    const D = this.reducedMotion ? 0.01 : 1.35;
    part.flight?.kill();
    part.flight = gsap.to(flight, {
      t: 1,
      duration: D,
      ease: 'power3.inOut',
      onUpdate: () => {
        const t = flight.t;
        bezier(start, ctrl, stage, t, part.pivot.position);
        const s = startScale + (scale - startScale) * easeOutBack(t);
        part.pivot.scale.setScalar(s);
      },
    });
    gsap.fromTo(part.spin.rotation, { y: part.spin.rotation.y % (Math.PI * 2) }, { y: '+=' + Math.PI * 2, duration: D * 1.15, ease: 'power2.inOut', overwrite: true });
    gsap.to(part.state, { opacity: id === 'skin' ? 2.2 : 1, highlight: 0, duration: this.reducedMotion ? 0.01 : 0.4, overwrite: 'auto' });
    gsap.fromTo(part.state, { flash: 0.9 }, { flash: 0, duration: 1.4, ease: 'power2.out' });
    if (part.pairable) gsap.to(part.state, { pair: 1, duration: D * 1.1, ease: 'power3.inOut' });
    // stage ring
    this.stageRing.position.copy(stage).add(new THREE.Vector3(0, -STAGE_RADIUS * 1.15, 0));
    this.stageRing.scale.setScalar(STAGE_RADIUS * 0.95);
    gsap.fromTo(this.stageRingState, { k: 0 }, { k: 1, duration: 0.9, delay: D * 0.55, ease: 'power2.out', overwrite: true });
    this._flyTo(camPos, stage, D * 1.05, 'power3.inOut');
    this.dispatchEvent(new CustomEvent('select', { detail: { id } }));
  }

  clearSelection({ silent = false, keepPanel = false } = {}) {
    if (!this.selected) return;
    const part = this.parts.get(this.selected);
    this.selected = null;
    this._returnPart(part, 1.1);
    gsap.to(this.stageRingState, { k: 0, duration: 0.4, overwrite: true });
    this._refreshTargets(1.0);
    if (this.savedView && !silent) this._flyTo(this.savedView.pos, this.savedView.target, 1.25);
    this.savedView = null;
    this.dispatchEvent(new CustomEvent('deselect', { detail: { id: part.id, keepPanel } }));
  }

  _returnPart(part, duration = 1) {
    const D = this.reducedMotion ? 0.01 : duration;
    part.flight?.kill();
    const from = part.pivot.position.clone();
    const to = part.home.clone();
    const ctrl = from.clone().lerp(to, 0.5);
    ctrl.y += 0.12;
    const s0 = part.pivot.scale.x;
    const k = { t: 0 };
    part.flight = gsap.to(k, {
      t: 1,
      duration: D,
      ease: 'power3.inOut',
      onUpdate: () => {
        bezier(from, ctrl, to, k.t, part.pivot.position);
        part.pivot.scale.setScalar(s0 + (1 - s0) * k.t);
      },
    });
    if (part.pairable) gsap.to(part.state, { pair: 0, duration: D, ease: 'power3.inOut' });
    const twoPi = Math.PI * 2;
    const r = part.spin.rotation.y % twoPi;
    gsap.fromTo(part.spin.rotation, { y: r }, { y: r > Math.PI ? twoPi : 0, duration: D, ease: 'power3.inOut', overwrite: true });
  }

  _flyTo(pos, target, duration = 1.4, ease = 'power3.inOut') {
    const D = this.reducedMotion ? 0.01 : duration;
    gsap.to(this.camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: D, ease, overwrite: true });
    gsap.to(this.controls.target, { x: target.x, y: target.y, z: target.z, duration: D, ease, overwrite: true });
  }

  playIntro() {
    if (this.reducedMotion) {
      shared.uReveal.value = 10;
      return;
    }
    this.camera.position.set(0.9, 1.45, 5.6);
    this.controls.target.set(0, 0.95, 0);
    shared.uReveal.value = -0.05;
    gsap.to(shared.uReveal, { value: 1.9, duration: 2.9, ease: 'power2.inOut', delay: 0.15, onComplete: () => (shared.uReveal.value = 10) });
    this._flyTo(DEFAULT_VIEW.pos.clone(), DEFAULT_VIEW.target.clone(), 3.2, 'power3.inOut');
    gsap.fromTo(this.platform.scale, { x: 0.2, y: 0.2, z: 0.2 }, { x: 1, y: 1, z: 1, duration: 2.2, ease: 'expo.out' });
    gsap.fromTo(this.particles.material.uniforms.uOpacity, { value: 0 }, { value: 1, duration: 3 });
  }

  // ------------------------------------------------------------------ picking
  _pickAt(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const meshes = [];
    let skin = null;
    for (const p of this.parts.values()) {
      if (!this._isPickable(p)) continue;
      if (p.id === 'skin') {
        skin = p;
        continue;
      }
      for (const m of p.meshes) meshes.push(m);
    }
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length) {
      // in the overview, organs/vessels/nerves just behind a bone win (bones are clickable in the skeletal view)
      const first = hits[0];
      const fp = this.parts.get(first.object.userData.partId);
      if (this.mode === 'overview' && fp.data.system === 'skeletal') {
        const behind = hits.find((h) => {
          const hp = this.parts.get(h.object.userData.partId);
          return hp.data.system !== 'skeletal' && h.distance - first.distance < 0.06;
        });
        if (behind) return behind.object.userData.partId;
      }
      return first.object.userData.partId;
    }
    if (skin) {
      const h2 = this.raycaster.intersectObjects(skin.meshes, false);
      if (h2.length) return 'skin';
    }
    return null;
  }

  _handleClick(x, y) {
    if (!this.ready) return;
    const id = this._pickAt(x, y);
    if (this.quiz) {
      this.dispatchEvent(new CustomEvent('pick', { detail: { id } }));
      return;
    }
    if (id && !this.selected) this.selectPart(id);
  }

  _setHover(id) {
    if (this.hovered === id) return;
    if (this.hovered) this.highlightPart(this.hovered, false);
    this.hovered = id;
    if (id) this.highlightPart(id, true);
    this.canvas.style.cursor = id ? 'pointer' : '';
    this.dispatchEvent(new CustomEvent('hover', { detail: { id, x: this._pointer?.x ?? 0, y: this._pointer?.y ?? 0 } }));
  }

  // screen position of a part's anchor (for labels)
  projectPart(id, out = {}) {
    const p = this.parts.get(id);
    if (!p) return null;
    _v2.copy(p.anchor);
    p.anim.localToWorld(_v2);
    _v2.project(this.camera);
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    out.x = (_v2.x * 0.5 + 0.5) * w;
    out.y = (-_v2.y * 0.5 + 0.5) * h;
    out.visible = _v2.z < 1 && _v2.z > -1;
    return out;
  }

  // ------------------------------------------------------------------ loop
  start() {
    this.renderer.setAnimationLoop(() => this._tick());
  }

  _tick() {
    this.timer.update();
    const dt = Math.min(this.timer.getDelta(), 0.05);
    const t = this.timer.getElapsed();
    shared.uTime.value = t;
    const now = performance.now();
    const interacting = this._userDragging || now < this._interactUntil;

    this.controls.autoRotate = this.autoRotate && !this.selected && !interacting;
    this.controls.update(dt);

    // headlight follows the camera so organs are always lit from the viewer's side
    const cam = this.camera.position;
    const tgt = this.controls.target;
    _v.copy(cam).sub(tgt).normalize();
    const right = _v2.crossVectors(_v, this.camera.up).normalize();
    this.keyLight.position.copy(tgt).addScaledVector(_v, 3).addScaledVector(right, -1.4).add(new THREE.Vector3(0, 2.2, 0));
    this.keyLight.target.position.copy(tgt);
    this.rimLight.position.copy(tgt).addScaledVector(_v, -3).addScaledVector(right, 1.8).add(new THREE.Vector3(0, 1.2, 0));
    this.rimLight.target.position.copy(tgt);
    this.fillLight.position.copy(tgt).addScaledVector(_v, 2).addScaledVector(right, 2.2);
    this.fillLight.target.position.copy(tgt);

    // living motion: heartbeat, breathing
    if (this.ready && !this.reducedMotion) {
      const heart = this.parts.get('heart');
      if (heart) {
        const ph = (t * 1.2) % 1;
        const beat = Math.exp(-Math.pow((ph - 0.08) / 0.05, 2)) + 0.55 * Math.exp(-Math.pow((ph - 0.27) / 0.05, 2));
        heart.anim.scale.setScalar(1 + 0.035 * beat);
      }
      const br = 0.5 - 0.5 * Math.cos((t * Math.PI * 2) / 4.6);
      const lungs = this.parts.get('lungs');
      if (lungs) lungs.anim.scale.set(1 + 0.018 * br, 1 + 0.024 * br, 1 + 0.022 * br);
      const tr = this.parts.get('trachea');
      if (tr) tr.anim.scale.set(1 + 0.01 * br, 1 + 0.012 * br, 1 + 0.01 * br);
      const dia = this.parts.get('diaphragm');
      if (dia) dia.anim.position.y = -0.006 * br;
    }

    // idle spin of the detached part
    if (this.selected && !interacting && !this.reducedMotion) {
      const p = this.parts.get(this.selected);
      if (p && !(p.flight && p.flight.isActive())) p.spin.rotation.y += dt * 0.32;
    }

    // explode + material states
    const ex = this.explode.t;
    for (const p of this.parts.values()) {
      const w = ex * p.explodeWeight * (p.id === this.selected ? 0 : 1);
      const pr = p.state.pair;
      for (const m of p.meshes) {
        if (w > 0 || pr > 0) {
          m.position.copy(m.userData.explodeDir).multiplyScalar(w);
          if (pr > 0 && m.userData.pairShift) m.position.addScaledVector(m.userData.pairShift, pr);
        } else if (m.position.x !== 0 || m.position.y !== 0 || m.position.z !== 0) m.position.set(0, 0, 0);
      }
      const o = p.state.opacity;
      p.pivot.visible = o > 0.004;
      if (p.id !== 'skin') {
        const ro = o < 0.97 ? 6 : p.baseOrder;
        if (p.meshes[0].renderOrder !== ro) for (const m of p.meshes) m.renderOrder = ro;
      }
      for (const mat of p.materials) {
        const u = mat.userData.u;
        if (mat.userData.isSkin) {
          u.uIntensity.value = o;
          u.uHighlight.value = p.state.highlight;
          continue;
        }
        const eff = (mat.userData.baseOpacity ?? 1) * o;
        mat.opacity = eff;
        mat.depthWrite = o > 0.97;
        u.uHighlight.value = p.state.highlight;
        u.uFlash.value = p.state.flash;
      }
    }

    // stage ring
    setStageRingOpacity(this.stageRing, this.stageRingState.k);
    if (this.stageRing.visible) this.stageRing.userData.spinner.rotation.y = t * 0.6;

    // platform animation
    const pd = this.platform.userData;
    pd.ticks.rotation.y = t * 0.05;
    pd.arcs.rotation.y = -t * 0.18;
    const platK = this.selected ? 0.35 : 1;
    for (const m of pd.mats) m.opacity += ((m.userData.base ?? (m.userData.base = m.opacity)) * platK - m.opacity) * 0.06;

    // hover picking (mouse only)
    if (this._pointerDirty && this._pointer && this._pointer.type !== 'touch' && !this._down && this.ready && !this.quiz) {
      this._pointerDirty = false;
      const id = this._pickAt(this._pointer.x, this._pointer.y);
      this._setHover(id);
      if (id) this.dispatchEvent(new CustomEvent('hovermove', { detail: { id, x: this._pointer.x, y: this._pointer.y } }));
    } else if (this._pointerDirty && this.quiz && this._pointer) {
      this._pointerDirty = false;
      const id = this._pickAt(this._pointer.x, this._pointer.y);
      this.canvas.style.cursor = id ? 'pointer' : '';
    }

    if (this.onFrame) this.onFrame(t);
    this.composer.render(dt);
  }
}

// ---------------------------------------------------------------- helpers
function toBodySpace(o) {
  const g = o.geometry;
  const m = o.matrixWorld;
  const nm = new THREE.Matrix3().getNormalMatrix(m);
  const pos = g.attributes.position;
  const nrm = g.attributes.normal;
  const n = pos.count;
  const P = new Float32Array(n * 3);
  const N = new Float32Array(n * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(m);
    P[i * 3] = v.x;
    P[i * 3 + 1] = v.y;
    P[i * 3 + 2] = v.z;
    v.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize();
    N[i * 3] = v.x;
    N[i * 3 + 1] = v.y;
    N[i * 3 + 2] = v.z;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setIndex(g.index);
  const fib = g.attributes._fiber;
  if (fib) {
    const F = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(fib, i).normalize();
      F[i * 3] = v.x;
      F[i * 3 + 1] = v.y;
      F[i * 3 + 2] = v.z;
    }
    out.setAttribute('fiber', new THREE.BufferAttribute(F, 3));
  }
  const ten = g.attributes._tendon;
  if (ten) {
    const T = new Float32Array(n);
    for (let i = 0; i < n; i++) T[i] = Math.min(1, Math.max(0, ten.getX(i)));
    out.setAttribute('tendon', new THREE.BufferAttribute(T, 1));
  }
  return out;
}

function bezier(a, b, c, t, out) {
  const u = 1 - t;
  out.set(
    u * u * a.x + 2 * u * t * b.x + t * t * c.x,
    u * u * a.y + 2 * u * t * b.y + t * t * c.y,
    u * u * a.z + 2 * u * t * b.z + t * t * c.z,
  );
  return out;
}

function easeOutBack(t) {
  const c1 = 1.2, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function nextFrame() {
  return new Promise((r) => requestAnimationFrame(() => r()));
}
