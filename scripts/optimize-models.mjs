/**
 * Offline 3D Asset Optimizer for Aizn Zero: Crossphase (Tahap 3 / REQ-MDL-003).
 *
 * Processes raw VRoid+Blender (.vrm) or hard-surface (.glb) exports inside
 * `assets-raw/models/` into `public/assets/models/`, enforcing the locked Balanced Tier
 * triangle budgets and preserving VRM humanoid/expression/SpringBone extensions intact.
 *
 * Usage:
 *   npm run assets:optimize -- <input.vrm|glb> <outputId> [--role=hero|enemy_humanoid|construct|boss]
 *   npm run assets:optimize    (batch-processes all files in assets-raw/models/)
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, quantize, weld } from '@gltf-transform/functions';
import { inferRoleFromId, validateGlbBuffer } from './validate-model.mjs';

const TRIANGLE_BUDGETS = {
  hero: 25000,
  humanoid: 25000,
  enemy_humanoid: 13000,
  construct: 4500,
  boss: 25000,
};

function countDocumentTriangles(doc) {
  let triangles = 0;
  for (const mesh of doc.getRoot().listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const indices = prim.getIndices();
      if (indices) {
        triangles += Math.floor(indices.getCount() / 3);
      } else {
        const pos = prim.getAttribute('POSITION');
        if (pos) triangles += Math.floor(pos.getCount() / 3);
      }
    }
  }
  return triangles;
}

export async function optimizeModelFile(inputPath, outputPath, role = 'hero') {
  const isVrm = /\.vrm$/i.test(inputPath);
  const budget = TRIANGLE_BUDGETS[role] ?? TRIANGLE_BUDGETS.hero;

  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  let beforeTris = 0;
  let afterTris = 0;
  let beforeMaterials = 0;
  let afterMaterials = 0;

  const rawBuf = await fs.readFile(inputPath);
  const check = validateGlbBuffer(rawBuf, { modelId: path.basename(outputPath).replace(/\.(glb|vrm)$/i, ''), role });

  if (isVrm || check.metrics.hasSmoothNormal) {
    // Preserve VRM extensions, rigged Skins, and baked _SMOOTH_NORMAL / COLOR_0 attributes verbatim
    beforeTris = check.metrics.triangles;
    afterTris = check.metrics.triangles;
    beforeMaterials = check.metrics.materials;
    afterMaterials = check.metrics.materials;
    await fs.writeFile(outputPath, rawBuf);
  } else {
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    const doc = await io.read(inputPath);
    beforeTris = countDocumentTriangles(doc);
    beforeMaterials = doc.getRoot().listMaterials().length;

    await doc.transform(dedup(), weld({ tolerance: 0.0005 }), prune(), quantize());

    afterTris = countDocumentTriangles(doc);
    afterMaterials = doc.getRoot().listMaterials().length;
    await io.write(outputPath, doc);
  }

  const stat = await fs.stat(outputPath);
  const sizeKb = (stat.size / 1024).toFixed(1);
  const overBudget = afterTris > budget;

  // Register optimized model in public/assets/models/manifest.json so runtime avoids 404 probes
  const manifestPath = path.resolve('public/assets/models/manifest.json');
  const modelId = path.basename(outputPath).replace(/\.(glb|vrm)$/i, '');
  let manifest = { models: {} };
  try {
    const raw = await fs.readFile(manifestPath, 'utf8');
    manifest = JSON.parse(raw);
    if (!manifest.models || typeof manifest.models !== 'object') manifest.models = {};
  } catch {
    manifest = { models: {} };
  }
  manifest.models[modelId] = `/assets/models/${path.basename(outputPath)}`;
  await fs.writeFile(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8');

  console.log(
    `[assets:optimize] ${path.basename(inputPath)} -> ${path.relative(process.cwd(), outputPath)} | ` +
      `tris: ${beforeTris} -> ${afterTris} (budget <= ${budget}) | ` +
      `materials: ${beforeMaterials} -> ${afterMaterials} | size: ${sizeKb} KB` +
      (overBudget ? ' [OVER BUDGET - DECIMATE IN BLENDER]' : ' [OK]'),
  );

  return {
    beforeTris,
    afterTris,
    budget,
    overBudget,
    materials: afterMaterials,
    bytes: stat.size,
  };
}

async function runCli() {
  const args = process.argv.slice(2);
  const roleFlag = args.find((a) => a.startsWith('--role='));
  const role = roleFlag ? roleFlag.split('=')[1] : 'humanoid';
  const positional = args.filter((a) => !a.startsWith('--'));

  if (positional.length >= 2) {
    const inputPath = path.resolve(positional[0]);
    const outputId = positional[1];
    const ext = /\.vrm$/i.test(inputPath) ? '.vrm' : '.glb';
    const resolvedRole = roleFlag ? role : inferRoleFromId(outputId);
    const outputPath = path.resolve('public/assets/models', `${outputId}${ext}`);
    const report = await optimizeModelFile(inputPath, outputPath, resolvedRole);
    if (report.overBudget) {
      process.exitCode = 2;
    }
    return;
  }

  // Batch scan assets-raw/models/ if present
  const rawDir = path.resolve('assets-raw/models');
  try {
    const entries = await fs.readdir(rawDir);
    const modelFiles = entries.filter((f) => /\.(glb|vrm)$/i.test(f));
    if (modelFiles.length === 0) {
      console.log('[assets:optimize] No .glb/.vrm files found in assets-raw/models/. Ready for asset drop.');
      return;
    }

    let anyOverBudget = false;
    for (const file of modelFiles) {
      const id = file.replace(/\.(glb|vrm)$/i, '');
      const ext = /\.vrm$/i.test(file) ? '.vrm' : '.glb';
      const inferredRole = inferRoleFromId(id);
      const report = await optimizeModelFile(
        path.join(rawDir, file),
        path.resolve('public/assets/models', `${id}${ext}`),
        inferredRole,
      );
      if (report.overBudget) anyOverBudget = true;
    }

    if (anyOverBudget) process.exitCode = 2;
  } catch {
    console.log(
      '[assets:optimize] assets-raw/models/ does not exist yet. Pass <input.vrm|glb> <outputId> or drop VRoid exports into assets-raw/models/.',
    );
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  runCli().catch((err) => {
    console.error('[assets:optimize] Error:', err);
    process.exit(1);
  });
}
