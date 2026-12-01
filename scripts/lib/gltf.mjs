// Write generated meshes into a single meshopt-compressed GLB.
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';

export async function writeGLB(meshes, file) {
  await MeshoptEncoder.ready;
  const doc = new Document();
  doc.createExtension(EXTMeshoptCompression).setRequired(true);
  const buffer = doc.createBuffer();
  const scene = doc.createScene('anatomy');
  const materials = new Map();
  const getMat = (key) => {
    if (!materials.has(key)) materials.set(key, doc.createMaterial(key));
    return materials.get(key);
  };
  for (const m of meshes) {
    const g = m.geo;
    const nv = g.positions.length / 3;
    const pos = doc.createAccessor().setType('VEC3').setArray(g.positions).setBuffer(buffer);
    const nrm = doc.createAccessor().setType('VEC3').setArray(g.normals).setBuffer(buffer);
    const idxArr = nv < 65536 ? new Uint16Array(g.indices) : g.indices;
    const idx = doc.createAccessor().setType('SCALAR').setArray(idxArr).setBuffer(buffer);
    const prim = doc.createPrimitive().setAttribute('POSITION', pos).setAttribute('NORMAL', nrm).setIndices(idx).setMaterial(getMat(m.mat));
    if (g.attrs) {
      for (const [name, a] of Object.entries(g.attrs)) {
        const type = a.size === 1 ? 'SCALAR' : a.size === 2 ? 'VEC2' : a.size === 3 ? 'VEC3' : 'VEC4';
        const acc = doc.createAccessor().setType(type).setArray(a.array).setBuffer(buffer);
        prim.setAttribute('_' + name.toUpperCase(), acc);
      }
    }
    const mesh = doc.createMesh(m.name).addPrimitive(prim);
    const node = doc.createNode(m.name).setMesh(mesh).setExtras({ part: m.part, mat: m.mat });
    scene.addChild(node);
  }
  await doc.transform(meshopt({ encoder: MeshoptEncoder, level: 'medium', quantizePosition: 14, quantizeNormal: 8, quantizeGeneric: 8 }));
  const io = new NodeIO()
    .registerExtensions([EXTMeshoptCompression, KHRMeshQuantization])
    .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
  await io.write(file, doc);
}
