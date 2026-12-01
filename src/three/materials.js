// Material library: physically based organ materials with procedural surface detail
// (bump + colour variation in object space), muscle striations, rim light, hover glow,
// selection flash and the intro "scan" reveal — all injected via onBeforeCompile.
import * as THREE from 'three';

export const shared = {
  uTime: { value: 0 },
  uReveal: { value: 10 },
};

const NOISE = /* glsl */ `
// 3D simplex noise — Ian McEwan, Ashima Arts (MIT)
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);vec3 l=1.0-g;vec3 i1=min(g.xyz,l.zxy);vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;vec3 x2=x0-i2+C.yyy;vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);vec4 x_=floor(j*ns.z);vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;vec4 y=y_*ns.x+ns.yyyy;vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;vec4 s1=floor(b1)*2.0+1.0;vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);vec3 p1=vec3(a0.zw,h.y);vec3 p2=vec3(a1.xy,h.z);vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
`;

// detail types
export const DETAIL = { none: 0, bone: 1, muscle: 2, organ: 3, lung: 4, brain: 5, lobular: 6, intestine: 7, vessel: 8, tongue: 9, gland: 10 };

// material key -> parameters
export const MATS = {
  bone: { color: '#d9cbb2', roughness: 0.6, clearcoat: 0.12, detail: 'bone', rim: 0.06 },
  teeth: { color: '#f6f1e4', roughness: 0.22, clearcoat: 0.8, detail: 'none', rim: 0.06 },
  cartilage: { color: '#c6dde9', roughness: 0.3, clearcoat: 0.6, detail: 'organ', rim: 0.12 },
  disc: { color: '#8fbbd6', roughness: 0.35, clearcoat: 0.5, detail: 'organ', rim: 0.12 },
  muscle: { color: '#b3302b', roughness: 0.48, clearcoat: 0.32, sheen: 0.6, sheenColor: '#ff9a88', detail: 'muscle', rim: 0.1 },
  tendon: { color: '#ece5d4', roughness: 0.35, clearcoat: 0.5, detail: 'organ', rim: 0.08 },
  diaphragm: { color: '#b4473d', roughness: 0.5, clearcoat: 0.3, sheen: 0.4, sheenColor: '#ff9a88', detail: 'organ', rim: 0.1 },
  artery: { color: '#d4202e', roughness: 0.3, clearcoat: 0.7, detail: 'vessel', rim: 0.18, emissive: '#3a0006' },
  vein: { color: '#2b58d6', roughness: 0.3, clearcoat: 0.7, detail: 'vessel', rim: 0.18, emissive: '#000a33' },
  pulmonary: { color: '#4b53d0', roughness: 0.3, clearcoat: 0.7, detail: 'vessel', rim: 0.16 },
  nerve: { color: '#f2c744', roughness: 0.38, clearcoat: 0.45, detail: 'vessel', rim: 0.2, emissive: '#3d2a00' },
  brain: { color: '#e6aaa4', roughness: 0.5, clearcoat: 0.35, detail: 'brain', rim: 0.12 },
  heart: { color: '#a5232e', roughness: 0.4, clearcoat: 0.6, detail: 'organ', rim: 0.12 },
  lung: { color: '#ef9fab', roughness: 0.72, clearcoat: 0.12, detail: 'lung', rim: 0.18, opacity: 0.9 },
  airway: { color: '#e9d2c6', roughness: 0.4, clearcoat: 0.45, detail: 'organ', rim: 0.1 },
  liver: { color: '#7c2920', roughness: 0.34, clearcoat: 0.7, detail: 'organ', rim: 0.1 },
  stomach: { color: '#e0908a', roughness: 0.4, clearcoat: 0.55, detail: 'intestine', rim: 0.1 },
  esophagus: { color: '#d77c74', roughness: 0.42, clearcoat: 0.5, detail: 'intestine', rim: 0.1 },
  intestine: { color: '#eab2a0', roughness: 0.38, clearcoat: 0.6, detail: 'intestine', rim: 0.1 },
  colon: { color: '#d8977c', roughness: 0.4, clearcoat: 0.55, detail: 'intestine', rim: 0.1 },
  gall: { color: '#3c8a44', roughness: 0.3, clearcoat: 0.8, detail: 'organ', rim: 0.12 },
  bile: { color: '#7fb33c', roughness: 0.35, clearcoat: 0.6, detail: 'vessel', rim: 0.12 },
  pancreas: { color: '#ecc27a', roughness: 0.5, clearcoat: 0.35, detail: 'lobular', rim: 0.1 },
  spleen: { color: '#6d2742', roughness: 0.38, clearcoat: 0.6, detail: 'organ', rim: 0.12 },
  kidney: { color: '#8e3a2f', roughness: 0.36, clearcoat: 0.6, detail: 'organ', rim: 0.12 },
  ureter: { color: '#e7c890', roughness: 0.4, clearcoat: 0.5, detail: 'vessel', rim: 0.12 },
  bladder: { color: '#e8b98c', roughness: 0.4, clearcoat: 0.55, detail: 'organ', rim: 0.1 },
  gland: { color: '#e08c6c', roughness: 0.42, clearcoat: 0.5, detail: 'gland', rim: 0.12 },
  thyroid: { color: '#b84f3a', roughness: 0.4, clearcoat: 0.55, detail: 'gland', rim: 0.12 },
  adrenal: { color: '#e3a23e', roughness: 0.45, clearcoat: 0.45, detail: 'gland', rim: 0.12 },
  thymus: { color: '#e7b3a4', roughness: 0.5, clearcoat: 0.35, detail: 'lobular', rim: 0.12 },
  eye: { color: '#f6f4ef', roughness: 0.12, clearcoat: 1.0, detail: 'none', rim: 0.05 },
  iris: { color: '#3a79c6', roughness: 0.25, clearcoat: 1.0, detail: 'none', rim: 0.0 },
  pupil: { color: '#050505', roughness: 0.1, clearcoat: 1.0, detail: 'none', rim: 0.0 },
  tongue: { color: '#d6707a', roughness: 0.55, clearcoat: 0.45, detail: 'tongue', rim: 0.1 },
  labyrinth: { color: '#efe2c8', roughness: 0.4, clearcoat: 0.5, detail: 'organ', rim: 0.15 },
  eardrum: { color: '#dcb4a4', roughness: 0.4, clearcoat: 0.5, detail: 'none', rim: 0.12, opacity: 0.85 },
};

let programKey = 'anatomy-v1';

export function createPartMaterial(key, center) {
  const def = MATS[key] || { color: '#ff00ff', roughness: 0.5, detail: 'none' };
  const mat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(def.color),
    roughness: def.roughness ?? 0.5,
    metalness: 0,
    clearcoat: def.clearcoat ?? 0,
    clearcoatRoughness: 0.35,
    sheen: def.sheen ?? 0,
    sheenColor: new THREE.Color(def.sheenColor || '#ffffff'),
    sheenRoughness: 0.6,
    emissive: new THREE.Color(def.emissive || '#000000'),
    transparent: true,
    opacity: def.opacity ?? 1,
    side: THREE.FrontSide,
  });
  const u = {
    uCenter: { value: center ? center.clone() : new THREE.Vector3() },
    uHighlight: { value: 0 },
    uHighlightColor: { value: new THREE.Color('#58e6ff') },
    uFlash: { value: 0 },
    uFlashColor: { value: new THREE.Color('#ffffff') },
    uRim: { value: def.rim ?? 0.1 },
    uRimColor: { value: new THREE.Color('#7fd8ff') },
    uDetail: { value: DETAIL[def.detail] ?? 0 },
    uTendonColor: { value: new THREE.Color('#efe7d6') },
  };
  mat.userData.u = u;
  mat.userData.baseOpacity = def.opacity ?? 1;
  mat.userData.key = key;
  const useFiber = def.detail === 'muscle';
  mat.defines = mat.defines || {};
  if (useFiber) mat.defines.USE_FIBER = '';
  mat.customProgramCacheKey = () => programKey + (useFiber ? '-fiber' : '');
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, u, shared);
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uCenter;
        varying vec3 vObjPos;
        varying vec3 vObjNormal;
        varying vec3 vBodyPos;
        #ifdef USE_FIBER
          attribute vec3 fiber;
          attribute float tendon;
          varying vec3 vFiber;
          varying float vTendon;
        #endif`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vObjPos = position;
        vObjNormal = normal;
        vBodyPos = position + uCenter;
        #ifdef USE_FIBER
          vFiber = fiber;
          vTendon = tendon;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform float uReveal;
        uniform float uHighlight;
        uniform vec3 uHighlightColor;
        uniform float uFlash;
        uniform vec3 uFlashColor;
        uniform float uRim;
        uniform vec3 uRimColor;
        uniform int uDetail;
        uniform vec3 uTendonColor;
        varying vec3 vObjPos;
        varying vec3 vObjNormal;
        varying vec3 vBodyPos;
        #ifdef USE_FIBER
          varying vec3 vFiber;
          varying float vTendon;
        #endif
        ${NOISE}
        float detailHeight(vec3 p, out float tint) {
          tint = 0.0;
          if (uDetail == 1) { // bone: porous micro texture
            float n = snoise(p * 420.0) * 0.5 + snoise(p * 1300.0) * 0.25;
            tint = snoise(p * 60.0) * 0.5;
            return n * 0.00012;
          } else if (uDetail == 2) { // muscle: handled separately
            return 0.0;
          } else if (uDetail == 3) { // wet organ
            float n = snoise(p * 110.0) * 0.6 + snoise(p * 520.0) * 0.25;
            tint = snoise(p * 45.0);
            return n * 0.00012;
          } else if (uDetail == 4) { // lung: spongy
            float n = snoise(p * 700.0);
            float c = abs(snoise(p * 260.0));
            tint = snoise(p * 50.0);
            return (n * 0.5 - c) * 0.00016;
          } else if (uDetail == 5) { // brain
            tint = snoise(p * 80.0);
            return snoise(p * 600.0) * 0.00005;
          } else if (uDetail == 6) { // lobular gland
            float c = abs(snoise(p * 330.0));
            tint = snoise(p * 90.0);
            return -c * 0.00022;
          } else if (uDetail == 7) { // intestine
            tint = snoise(p * 70.0);
            return snoise(p * 260.0) * 0.00007;
          } else if (uDetail == 8) { // vessel / nerve
            tint = snoise(p * 120.0) * 0.6;
            return snoise(p * 900.0) * 0.000025;
          } else if (uDetail == 9) { // tongue papillae
            tint = snoise(p * 160.0);
            return abs(snoise(p * 1800.0)) * 0.00008;
          } else if (uDetail == 10) { // gland
            tint = snoise(p * 140.0);
            return snoise(p * 420.0) * 0.0001;
          }
          return 0.0;
        }
        vec3 bumpNormal(vec3 nrm, float h) {
          vec3 dpdx = dFdx(-vViewPosition);
          vec3 dpdy = dFdy(-vViewPosition);
          float dhx = dFdx(h);
          float dhy = dFdy(h);
          vec3 r1 = cross(dpdy, nrm);
          vec3 r2 = cross(nrm, dpdx);
          float det = dot(dpdx, r1);
          if (abs(det) < 1e-12) return nrm;
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          return normalize(abs(det) * nrm - grad);
        }`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float revealEdge = uReveal - vBodyPos.y;
        if (revealEdge < 0.0) discard;
        float detailTint = 0.0;
        float detailH = 0.0;
        #ifdef USE_FIBER
          vec3 fib = normalize(vFiber + 1e-5);
          vec3 across = normalize(cross(fib, normalize(vObjNormal)) + 1e-5);
          float s = dot(vObjPos, across);
          float w = snoise(vObjPos * 90.0) * 1.6;
          float stri = sin(s * 1700.0 + w) * 0.5 + 0.5;
          float fine = sin(s * 5200.0 + w * 2.0) * 0.5 + 0.5;
          detailH = (stri * 0.65 + fine * 0.35) * 0.00013 * (1.0 - vTendon * 0.6);
          detailTint = (stri - 0.5) * 0.9 + snoise(vObjPos * 40.0) * 0.4;
        #else
          detailH = detailHeight(vObjPos, detailTint);
        #endif`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb *= 1.0 + detailTint * 0.09;
        #ifdef USE_FIBER
          diffuseColor.rgb = mix(diffuseColor.rgb, uTendonColor, clamp(vTendon, 0.0, 1.0));
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        if (detailH != 0.0) normal = bumpNormal(normal, detailH);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float fres = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.4);
        totalEmissiveRadiance += uRimColor * fres * uRim;
        totalEmissiveRadiance += uHighlightColor * uHighlight * (0.14 + 0.95 * fres);
        totalEmissiveRadiance += uFlashColor * uFlash * (0.35 + 0.8 * fres);
        totalEmissiveRadiance += vec3(0.35, 0.95, 1.0) * smoothstep(0.05, 0.0, revealEdge) * 2.2;`,
      );
  };
  return mat;
}

// Holographic skin shell
export function createSkinMaterial(center) {
  const u = {
    uCenter: { value: center ? center.clone() : new THREE.Vector3() },
    uIntensity: { value: 1 },
    uHighlight: { value: 0 },
    uColor: { value: new THREE.Color('#1ba8ff') },
    uColor2: { value: new THREE.Color('#7ff4ff') },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...u, ...shared },
    vertexShader: /* glsl */ `
      uniform vec3 uCenter;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vBody;
      void main() {
        vBody = position + uCenter;
        vN = normalize(normalMatrix * normal);
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vV = -mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uIntensity;
      uniform float uHighlight;
      uniform vec3 uColor;
      uniform vec3 uColor2;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vBody;
      void main() {
        float edge = uReveal - vBody.y;
        if (edge < 0.0) discard;
        vec3 n = normalize(vN);
        vec3 v = normalize(vV);
        float fres = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), 2.6);
        float lines = smoothstep(0.6, 1.0, sin(vBody.y * 520.0) * 0.5 + 0.5) * 0.025;
        float sweepY = mod(uTime * 0.32, 2.6) - 0.4;
        float band = exp(-pow((vBody.y - sweepY) * 14.0, 2.0));
        float a = fres * 0.6 + 0.016 + lines + band * (0.06 + fres * 0.3);
        a *= uIntensity * (1.0 + uHighlight * 1.2);
        vec3 col = mix(uColor, uColor2, clamp(fres * 0.8 + band * 0.4, 0.0, 1.0)) * a;
        col += vec3(0.35, 0.95, 1.0) * smoothstep(0.05, 0.0, edge) * 1.2;
        gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.FrontSide,
  });
  mat.userData.u = u;
  mat.userData.baseOpacity = 1;
  mat.userData.key = 'skin';
  mat.userData.isSkin = true;
  return mat;
}
