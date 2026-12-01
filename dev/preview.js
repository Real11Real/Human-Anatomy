import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const q = new URLSearchParams(location.search);
const W = +(q.get('w') || 900), H = +(q.get('h') || 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(W, H);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0b1220);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1, 2, 3); scene.add(key);
const fill = new THREE.DirectionalLight(0x88aaff, 0.6); fill.position.set(-2, 1, -1); scene.add(fill);
scene.add(new THREE.AmbientLight(0xffffff, 0.25));
const COLORS = { skin: 0xd9a58a, bone: 0xe8dcc0, cartilage: 0xb9d3e0, muscle: 0xb3362f, tendon: 0xe9e2d0, artery: 0xd0242c, vein: 0x2d5bd0, nerve: 0xf0c94a, brain: 0xe6a7a0, heart: 0x9e2530, lung: 0xe58f9c, liver: 0x7a2b22, stomach: 0xd98a7f, intestine: 0xe0a090, colon: 0xc98a73, kidney: 0x8c3a32, bladder: 0xe2b38e, gland: 0xd9a14a, gall: 0x3f7d3a, spleen: 0x6b2a3e, pancreas: 0xe8c27a, eye: 0xf2f2f2, iris: 0x3b6fb5, pupil: 0x050505, tongue: 0xd9707a, teeth: 0xf5f1e6, diaphragm: 0xa8423a, fat: 0xe8cf7a, disc: 0x9fc2d6 };
const camera = new THREE.PerspectiveCamera(+(q.get('fov') || 30), W / H, 0.01, 50);
const parts = q.get('parts') ? q.get('parts').split(',') : null;
const hide = q.get('hide') ? q.get('hide').split(',') : [];
const xray = q.get('xray');
new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load('/models/anatomy.glb', (gltf) => {
  const box = new THREE.Box3();
  gltf.scene.traverse((o) => {
    if (!o.isMesh) return;
    const ex = o.userData || {};
    const part = ex.part, mat = ex.mat;
    if ((parts && !parts.includes(part) && !parts.includes(mat)) || hide.includes(part) || hide.includes(mat)) { o.visible = false; return; }
    const isSkin = mat === 'skin';
    o.material = new THREE.MeshPhysicalMaterial({ color: COLORS[mat] ?? 0xff00ff, roughness: 0.55, clearcoat: 0.3, side: THREE.FrontSide,
      transparent: (isSkin && xray) ? true : false, opacity: (isSkin && xray) ? 0.18 : 1, depthWrite: !(isSkin && xray) });
    if (isSkin && xray) o.renderOrder = 10;
    o.updateWorldMatrix(true, false);
    box.expandByObject(o);
  });
  scene.add(gltf.scene);
  const c = q.get('focus') ? q.get('focus').split(',').map(Number) : box.getCenter(new THREE.Vector3()).toArray();
  const size = box.getSize(new THREE.Vector3());
  const dist = +(q.get('dist') || Math.max(size.y, size.x) * 2.1);
  const view = q.get('view') || 'front';
  const dirs = { front: [0, 0, 1], back: [0, 0, -1], left: [1, 0, 0], right: [-1, 0, 0], top: [0, 1, 0.001], bottom: [0, -1, 0.001], fl: [0.7, 0.15, 0.7], fr: [-0.7, 0.15, 0.7], bl: [0.7, 0.15, -0.7], br: [-0.7, 0.15, -0.7] };
  const d = new THREE.Vector3(...dirs[view]).normalize();
  camera.position.set(c[0] + d.x * dist, c[1] + d.y * dist, c[2] + d.z * dist);
  camera.lookAt(c[0], c[1], c[2]);
  renderer.render(scene, camera);
  document.title = 'ready';
  window.__ready = true;
}, undefined, (e) => { document.title = 'error'; console.error(e); });
