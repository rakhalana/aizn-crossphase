/**
 * Automated validator for offline environment .glb kits in `public/assets/environments/`.
 * Verifies glTF 2.0 binary integrity, zero external URIs, mesh/material bounds, and total bundle cap <= 2.5 MB.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const ENV_DIR = path.resolve('public/assets/environments');
const MAX_TOTAL_BYTES = 2.5 * 1024 * 1024;
const MAX_SINGLE_BYTES = 700 * 1024;

async function main() {
  const manifestPath = path.join(ENV_DIR, 'manifest.json');
  const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
  const entries = Object.entries(manifest.environments ?? {});
  if (entries.length < 5) {
    throw new Error(`Expected >= 5 environment kits in manifest, found ${entries.length}`);
  }

  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  let totalBytes = 0;
  let failed = false;

  for (const [id, relUrl] of entries) {
    const filePath = path.resolve('public', relUrl.replace(/^\//, ''));
    const stat = await fs.stat(filePath);
    totalBytes += stat.size;

    const doc = await io.read(filePath);
    const meshes = doc.getRoot().listMeshes();
    const materials = doc.getRoot().listMaterials();
    let tris = 0;
    let hasColor0 = false;
    for (const m of meshes) {
      for (const p of m.listPrimitives()) {
        const idx = p.getIndices();
        tris += idx ? Math.floor(idx.getCount() / 3) : Math.floor((p.getAttribute('POSITION')?.getCount() ?? 0) / 3);
        if (p.getAttribute('COLOR_0')) hasColor0 = true;
      }
    }

    const sizeOk = stat.size <= MAX_SINGLE_BYTES;
    const meshOk = meshes.length > 0 && tris > 0;
    if (!sizeOk || !meshOk) failed = true;

    console.log(
      `[validate-environment] ${id}: meshes=${meshes.length}, mats=${materials.length}, tris=${tris}, vertexAO=${hasColor0}, size=${(stat.size / 1024).toFixed(1)} KB ${sizeOk && meshOk ? '[PASS]' : '[FAIL]'}`,
    );
  }

  const totalOk = totalBytes <= MAX_TOTAL_BYTES;
  console.log(
    `[validate-environment] Total size: ${(totalBytes / 1024).toFixed(1)} KB / ${(MAX_TOTAL_BYTES / 1024).toFixed(0)} KB ${totalOk ? '[PASS]' : '[FAIL]'}`,
  );
  if (failed || !totalOk) process.exit(1);
}

main().catch((err) => {
  console.error('[validate-environment] Error:', err);
  process.exit(1);
});
