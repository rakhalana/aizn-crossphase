/**
 * Offline Environment .glb Optimizer for Aizn Zero: Crossphase.
 * Optimizes Blender-built kits in `assets-raw/environments/` into `public/assets/environments/`
 * via @gltf-transform (dedup, weld, prune, quantize) and generates manifest.json.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';

const RAW_DIR = path.resolve('assets-raw/environments');
const OUT_DIR = path.resolve('public/assets/environments');

const KIT_TRI_BUDGETS = {
  env_c0_pylon3: 24000,
  env_c0b_safehouse: 26000,
  env_c1_axiom_yard: 22000,
  env_kit_axiom: 24000,
  env_kit_rite: 24000,
  env_kit_rift: 20000,
};

function countTriangles(doc) {
  let total = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const idx = prim.getIndices();
      if (idx) {
        total += Math.floor(idx.getCount() / 3);
      } else {
        const pos = prim.getAttribute('POSITION');
        if (pos) total += Math.floor(pos.getCount() / 3);
      }
    }
  }
  return total;
}

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true });
  const entries = (await fs.readdir(RAW_DIR)).filter((f) => f.endsWith('.glb')).sort();
  if (entries.length === 0) {
    console.error('[optimize-environments] No .glb files found in assets-raw/environments/');
    process.exit(1);
  }

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const manifest = { version: 1, environments: {} };
  let totalBytes = 0;
  let anyOver = false;

  for (const file of entries) {
    const id = file.replace(/\.glb$/i, '');
    const inPath = path.join(RAW_DIR, file);
    const outPath = path.join(OUT_DIR, file);

    const doc = await io.read(inPath);
    const beforeTris = countTriangles(doc);
    const meshCount = doc.getRoot().listMeshes().length;

    await doc.transform(dedup(), weld({ tolerance: 0.0005 }), prune(), quantize());
    const afterTris = countTriangles(doc);
    await io.write(outPath, doc);

    const stat = await fs.stat(outPath);
    totalBytes += stat.size;
    const budget = KIT_TRI_BUDGETS[id] ?? 25000;
    const over = afterTris > budget;
    if (over) anyOver = true;

    manifest.environments[id] = `/assets/environments/${file}`;
    console.log(
      `[optimize-environments] ${file} | meshes: ${meshCount} | tris: ${beforeTris} -> ${afterTris} (<= ${budget}) | ${(stat.size / 1024).toFixed(1)} KB ${over ? '[OVER BUDGET]' : '[OK]'}`,
    );
  }

  await fs.writeFile(
    path.join(OUT_DIR, 'manifest.json'),
    `${JSON.stringify(manifest, null, 2)}\n`,
    'utf8',
  );
  console.log(
    `[optimize-environments] Total offline bundle: ${(totalBytes / 1024).toFixed(1)} KB (${(totalBytes / (1024 * 1024)).toFixed(2)} MB)`,
  );

  if (anyOver) process.exit(2);
}

main().catch((err) => {
  console.error('[optimize-environments] Failed:', err);
  process.exit(1);
});
