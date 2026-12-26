#!/usr/bin/env node
/**
 * Automated 3D Model Validator for Aizn Zero: Crossphase (Tahap 3 / REQ-MDL-001..014).
 *
 * Parses raw GLB / VRM binary chunks (supports both VRM 0.x `VRM` and VRM 1.0 `VRMC_vrm`)
 * so VRM metadata is inspected faithfully without lossy re-serialization.
 *
 * Usage:
 *   npm run validate:models
 *   node scripts/validate-model.mjs <path/to/model.vrm|glb> [--role=hero|enemy_humanoid|construct|boss]
 *   node scripts/validate-model.mjs --self-test
 */

import fs from 'node:fs';
import path from 'node:path';

const GLB_SIGNATURE = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a; // 'JSON'
const CHUNK_BIN = 0x004e4942; // 'BIN\0'

const BUDGETS = {
  hero: {
    targetTris: 22000,
    maxTris: 25000,
    maxMaterials: 8,
    maxPrimitivesWarn: 16,
    maxBytes: 6.0 * 1024 * 1024,
    maxTexturePx: 2048,
    requireVrmHumanoid: true,
    require14Expressions: true,
    requireSpringBone: true,
    requireSmoothNormal: true,
  },
  enemy_humanoid: {
    targetTris: 10000,
    maxTris: 13000,
    maxMaterials: 6,
    maxPrimitivesWarn: 14,
    maxBytes: 3.5 * 1024 * 1024,
    maxTexturePx: 2048,
    requireVrmHumanoid: true,
    require14Expressions: false,
    requireSpringBone: false,
    requireSmoothNormal: true,
  },
  construct: {
    targetTris: 3200,
    maxTris: 4500,
    maxMaterials: 4,
    maxPrimitivesWarn: 8,
    maxBytes: 2.5 * 1024 * 1024,
    maxTexturePx: 2048,
    requireVrmHumanoid: false,
    require14Expressions: false,
    requireSpringBone: false,
    requireSmoothNormal: true,
  },
  boss: {
    targetTris: 22000,
    maxTris: 25000,
    maxMaterials: 8,
    maxPrimitivesWarn: 18,
    maxBytes: 7.0 * 1024 * 1024,
    maxTexturePx: 2048,
    requireVrmHumanoid: false,
    require14Expressions: false,
    requireSpringBone: false,
    requireSmoothNormal: true,
  },
};

const REQUIRED_HUMANOID_BONES = [
  'hips',
  'spine',
  'head',
  'leftUpperArm',
  'leftLowerArm',
  'leftHand',
  'rightUpperArm',
  'rightLowerArm',
  'rightHand',
  'leftUpperLeg',
  'leftLowerLeg',
  'leftFoot',
  'rightUpperLeg',
  'rightLowerLeg',
  'rightFoot',
];

const REQUIRED_VRM_EXPRESSIONS = [
  'neutral',
  'happy',
  'angry',
  'sad',
  'relaxed',
  'surprised',
  'blink',
  'blinkLeft',
  'blinkRight',
  'aa',
  'ih',
  'ou',
  'ee',
  'oh',
];

// Map VRM 0.x blendShape preset names to canonical VRM 1.0 preset names
const VRM0_EXPRESSION_ALIASES = {
  neutral: 'neutral',
  joy: 'happy',
  happy: 'happy',
  angry: 'angry',
  sorrow: 'sad',
  sad: 'sad',
  fun: 'relaxed',
  relaxed: 'relaxed',
  surprised: 'surprised',
  blink: 'blink',
  blink_l: 'blinkLeft',
  blinkleft: 'blinkLeft',
  blink_r: 'blinkRight',
  blinkright: 'blinkRight',
  a: 'aa',
  aa: 'aa',
  i: 'ih',
  ih: 'ih',
  u: 'ou',
  ou: 'ou',
  e: 'ee',
  ee: 'ee',
  o: 'oh',
  oh: 'oh',
};

const VALID_MATERIAL_PREFIXES = [
  'face',
  'eye',
  'brow',
  'hair',
  'body_cloth',
  'acc_metal',
  'glass_',
  'crystal_',
];

const NO_OUTLINE_PREFIXES = ['eye', 'brow', 'glass_', 'crystal_'];

export function inferRoleFromId(id) {
  const lower = id.toLowerCase();
  if (lower.startsWith('boss_')) return 'boss';
  if (lower.startsWith('relay_') || lower.includes('hound') || lower.includes('construct') || lower.includes('effigy_husk')) {
    return 'construct';
  }
  if (lower.startsWith('enemy_') || lower.startsWith('elite_')) return 'enemy_humanoid';
  return 'hero';
}

export function parseGlbBuffer(buffer) {
  if (buffer.length < 20) {
    throw new Error('File too small to be a valid GLB/VRM binary.');
  }
  const signature = buffer.readUInt32LE(0);
  const version = buffer.readUInt32LE(4);
  const totalLength = buffer.readUInt32LE(8);
  if (signature !== GLB_SIGNATURE) {
    throw new Error(`Invalid GLB header signature (expected 0x46546c67, got 0x${signature.toString(16)}).`);
  }
  if (version !== 2) {
    throw new Error(`Unsupported glTF binary version ${version} (expected 2).`);
  }

  let offset = 12;
  let gltfJson = null;
  let binChunk = null;

  while (offset + 8 <= Math.min(totalLength, buffer.length)) {
    const chunkLen = buffer.readUInt32LE(offset);
    const chunkType = buffer.readUInt32LE(offset + 4);
    const chunkStart = offset + 8;
    const chunkEnd = chunkStart + chunkLen;
    if (chunkEnd > buffer.length) {
      throw new Error('Truncated GLB chunk detected.');
    }
    if (chunkType === CHUNK_JSON) {
      const jsonStr = buffer.subarray(chunkStart, chunkEnd).toString('utf8').replace(/\0+$/, '');
      gltfJson = JSON.parse(jsonStr);
    } else if (chunkType === CHUNK_BIN) {
      binChunk = buffer.subarray(chunkStart, chunkEnd);
    }
    offset = chunkEnd;
  }

  if (!gltfJson) {
    throw new Error('Missing JSON chunk inside GLB/VRM.');
  }
  return { gltfJson, binChunk };
}

function readImageDimensions(bytes, mimeType = '') {
  if (!bytes || bytes.length < 24) return null;

  // PNG: signature 89 50 4E 47 0D 0A 1A 0A, IHDR width at 16, height at 20 (big-endian)
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), format: 'PNG' };
  }

  // WebP: RIFF....WEBP
  if (
    bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
    bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    const sub = bytes.subarray(12, 16).toString('ascii');
    if (sub === 'VP8X' && bytes.length >= 30) {
      const w = 1 + (bytes[24] | (bytes[25] << 8) | (bytes[26] << 16));
      const h = 1 + (bytes[27] | (bytes[28] << 8) | (bytes[29] << 16));
      return { width: w, height: h, format: 'WebP' };
    }
    if (sub === 'VP8 ' && bytes.length >= 30) {
      const w = bytes.readUInt16LE(26) & 0x3fff;
      const h = bytes.readUInt16LE(28) & 0x3fff;
      return { width: w, height: h, format: 'WebP' };
    }
    if (sub === 'VP8L' && bytes.length >= 25) {
      const bits = bytes.readUInt32LE(21);
      const w = (bits & 0x3fff) + 1;
      const h = ((bits >> 14) & 0x3fff) + 1;
      return { width: w, height: h, format: 'WebP' };
    }
  }

  // KTX2: AB 4B 54 58 20 32 30 BB 0D 0A 1A 0A, pixelWidth at offset 20, pixelHeight at offset 24 (LE)
  if (bytes[0] === 0xab && bytes.subarray(1, 7).toString('ascii') === 'KTX 20' && bytes.length >= 28) {
    return { width: bytes.readUInt32LE(20), height: bytes.readUInt32LE(24), format: 'KTX2' };
  }

  // JPEG: FF D8
  if (bytes[0] === 0xff && bytes[1] === 0xd8) {
    let i = 2;
    while (i + 9 < bytes.length) {
      if (bytes[i] !== 0xff) {
        i += 1;
        continue;
      }
      const marker = bytes[i + 1];
      if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
        const h = bytes.readUInt16BE(i + 5);
        const w = bytes.readUInt16BE(i + 7);
        return { width: w, height: h, format: 'JPEG' };
      }
      if (marker === 0xd9 || marker === 0xda) break;
      const segLen = bytes.readUInt16BE(i + 2);
      if (segLen < 2) break;
      i += 2 + segLen;
    }
  }

  return { width: 0, height: 0, format: mimeType || 'unknown' };
}

function extractVrmMetadata(gltfJson) {
  const exts = gltfJson.extensions || {};

  // VRM 1.0
  if (exts.VRMC_vrm) {
    const vrm1 = exts.VRMC_vrm;
    const humanBones = Object.keys(vrm1.humanoid?.humanBones || {});
    const exprPresets = Object.keys(vrm1.expressions?.preset || {});
    const customExprs = Object.keys(vrm1.expressions?.custom || {});
    const springs = exts.VRMC_springBone?.springs || [];
    const colliders = exts.VRMC_springBone?.colliders || [];
    return {
      vrmVersion: '1.0',
      humanBones: new Set(humanBones),
      expressions: new Set(exprPresets),
      customExpressions: customExprs,
      springCount: springs.length,
      colliderCount: colliders.length,
    };
  }

  // VRM 0.x
  if (exts.VRM) {
    const vrm0 = exts.VRM;
    const humanBones = new Set(
      (vrm0.humanoid?.humanBones || []).map((b) => b.bone).filter(Boolean),
    );
    const expressions = new Set();
    const customExpressions = [];
    for (const group of vrm0.blendShapeMaster?.blendShapeGroups || []) {
      const preset = String(group.presetName || '').toLowerCase();
      const rawKey = preset && preset !== 'unknown' ? preset : String(group.name || '').toLowerCase();
      if (VRM0_EXPRESSION_ALIASES[rawKey]) {
        expressions.add(VRM0_EXPRESSION_ALIASES[rawKey]);
      } else if (group.name) {
        customExpressions.push(group.name);
      }
    }
    const springCount = (vrm0.secondaryAnimation?.boneGroups || []).length;
    const colliderCount = (vrm0.secondaryAnimation?.colliderGroups || []).length;
    return {
      vrmVersion: '0.x',
      humanBones,
      expressions,
      customExpressions,
      springCount,
      colliderCount,
    };
  }

  return null;
}

export function validateGlbBuffer(buffer, { modelId = 'model', role = 'hero', licensesText = null } = {}) {
  const budget = BUDGETS[role] || BUDGETS.hero;
  const failures = [];
  const warnings = [];
  const metrics = {
    modelId,
    role,
    bytes: buffer.length,
    triangles: 0,
    primitives: 0,
    materials: 0,
    textures: 0,
    vrmVersion: null,
    springCount: 0,
    colliderCount: 0,
    hasSmoothNormal: false,
    hasColor0: false,
  };

  let parsed;
  try {
    parsed = parseGlbBuffer(buffer);
  } catch (err) {
    failures.push(`REQ-MDL-001: ${err.message}`);
    return { pass: false, failures, warnings, metrics };
  }

  const { gltfJson, binChunk } = parsed;
  const accessors = gltfJson.accessors || [];
  const meshes = gltfJson.meshes || [];
  const materials = gltfJson.materials || [];
  const images = gltfJson.images || [];
  const bufferViews = gltfJson.bufferViews || [];

  // 1. File size (REQ-MDL-013)
  if (buffer.length > budget.maxBytes) {
    failures.push(
      `REQ-MDL-013: File size ${(buffer.length / (1024 * 1024)).toFixed(2)} MB exceeds ${(budget.maxBytes / (1024 * 1024)).toFixed(1)} MB cap for role "${role}".`,
    );
  }

  // 2. Triangles, primitives, _SMOOTH_NORMAL, COLOR_0 (REQ-MDL-003, 008, 009)
  let totalTris = 0;
  let totalPrimitives = 0;
  let outlinedPrimCount = 0;
  let smoothNormalPrimCount = 0;
  let color0PrimCount = 0;

  for (const mesh of meshes) {
    for (const prim of mesh.primitives || []) {
      totalPrimitives += 1;
      const mode = prim.mode ?? 4; // 4 = TRIANGLES
      if (mode === 4) {
        if (prim.indices !== undefined && accessors[prim.indices]) {
          totalTris += Math.floor((accessors[prim.indices].count || 0) / 3);
        } else if (prim.attributes?.POSITION !== undefined && accessors[prim.attributes.POSITION]) {
          totalTris += Math.floor((accessors[prim.attributes.POSITION].count || 0) / 3);
        }
      }

      const matName =
        prim.material !== undefined && materials[prim.material]?.name
          ? String(materials[prim.material].name).toLowerCase()
          : '';
      const isNoOutline = NO_OUTLINE_PREFIXES.some((p) => matName.startsWith(p));
      if (!isNoOutline) {
        outlinedPrimCount += 1;
        if (prim.attributes?._SMOOTH_NORMAL !== undefined) smoothNormalPrimCount += 1;
        if (prim.attributes?.COLOR_0 !== undefined) color0PrimCount += 1;
      }
    }
  }

  metrics.triangles = totalTris;
  metrics.primitives = totalPrimitives;
  metrics.hasSmoothNormal = outlinedPrimCount > 0 && smoothNormalPrimCount === outlinedPrimCount;
  metrics.hasColor0 = outlinedPrimCount > 0 && color0PrimCount === outlinedPrimCount;

  if (budget.maxPrimitivesWarn && totalPrimitives > budget.maxPrimitivesWarn) {
    warnings.push(
      `REQ-MDL-007: Model has ${totalPrimitives} mesh primitives (recommend merging per material to <= ${budget.maxPrimitivesWarn} for low draw calls).`,
    );
  }

  if (totalTris === 0) {
    failures.push('REQ-MDL-003: Model contains 0 triangles.');
  } else if (totalTris > budget.maxTris) {
    failures.push(
      `REQ-MDL-003: Triangle count ${totalTris} exceeds hard cap <= ${budget.maxTris} for role "${role}".`,
    );
  } else if (totalTris > budget.targetTris) {
    warnings.push(
      `REQ-MDL-003: Triangle count ${totalTris} exceeds target <= ${budget.targetTris} (still within hard cap <= ${budget.maxTris}; monitor 8-unit GPU profile).`,
    );
  }

  if (budget.requireSmoothNormal && outlinedPrimCount > 0 && !metrics.hasSmoothNormal) {
    failures.push(
      `REQ-MDL-008: Missing _SMOOTH_NORMAL vertex attribute on ${outlinedPrimCount - smoothNormalPrimCount}/${outlinedPrimCount} outlined primitives (bake in Blender before export).`,
    );
  }
  if (budget.requireSmoothNormal && outlinedPrimCount > 0 && !metrics.hasColor0) {
    warnings.push(
      `REQ-MDL-009: Missing COLOR_0 outline thickness mask on ${outlinedPrimCount - color0PrimCount}/${outlinedPrimCount} outlined primitives (defaults to uniform outline weight).`,
    );
  }

  // 3. Materials count & naming convention (REQ-MDL-007, 011)
  metrics.materials = materials.length;
  if (materials.length === 0) {
    failures.push('REQ-MDL-007: Model defines 0 materials.');
  } else if (materials.length > budget.maxMaterials) {
    failures.push(
      `REQ-MDL-007: Material count ${materials.length} exceeds cap <= ${budget.maxMaterials} for role "${role}".`,
    );
  }

  const badMatNames = [];
  for (const mat of materials) {
    const name = String(mat.name || '').trim();
    const lower = name.toLowerCase();
    const ok = VALID_MATERIAL_PREFIXES.some((prefix) => lower.startsWith(prefix));
    if (!ok) badMatNames.push(name || '<unnamed>');
  }
  if (badMatNames.length > 0) {
    failures.push(
      `REQ-MDL-011: Material names must use prefixes (Face, Eye, Brow, Hair, Body_Cloth, Acc_Metal, Glass_*, Crystal_*); invalid: ${badMatNames.join(', ')}.`,
    );
  }

  // 4. Textures max dimension & MIME (REQ-MDL-007)
  metrics.textures = images.length;
  for (let idx = 0; idx < images.length; idx += 1) {
    const img = images[idx];
    let imgBytes = null;
    if (img.bufferView !== undefined && binChunk && bufferViews[img.bufferView]) {
      const bv = bufferViews[img.bufferView];
      const start = bv.byteOffset || 0;
      imgBytes = binChunk.subarray(start, start + bv.byteLength);
    }
    const dims = readImageDimensions(imgBytes, img.mimeType);
    if (dims && (dims.width > budget.maxTexturePx || dims.height > budget.maxTexturePx)) {
      failures.push(
        `REQ-MDL-007: Texture #${idx} (${img.name || dims.format}) is ${dims.width}x${dims.height}px, exceeding <= ${budget.maxTexturePx}px limit.`,
      );
    }
    if (img.mimeType && !['image/webp', 'image/ktx2', 'image/png'].includes(img.mimeType)) {
      warnings.push(`REQ-MDL-007: Texture #${idx} uses ${img.mimeType}; prefer image/webp or image/ktx2.`);
    }
  }

  // 5. VRM humanoid rig, 14 expressions, SpringBone (REQ-MDL-004, 005, 006)
  const vrmMeta = extractVrmMetadata(gltfJson);
  if (vrmMeta) {
    metrics.vrmVersion = vrmMeta.vrmVersion;
    metrics.springCount = vrmMeta.springCount;
    metrics.colliderCount = vrmMeta.colliderCount;
  }

  if (budget.requireVrmHumanoid) {
    if (!vrmMeta) {
      failures.push('REQ-MDL-004: Missing VRM extension (VRM 0.x or VRMC_vrm 1.0) on humanoid model.');
    } else {
      const missingBones = REQUIRED_HUMANOID_BONES.filter((b) => !vrmMeta.humanBones.has(b));
      if (missingBones.length > 0) {
        failures.push(`REQ-MDL-004: Missing required humanoid bones: ${missingBones.join(', ')}.`);
      }
    }
  }

  if (budget.require14Expressions && vrmMeta) {
    const missingExpr = REQUIRED_VRM_EXPRESSIONS.filter((e) => !vrmMeta.expressions.has(e));
    if (missingExpr.length > 0) {
      failures.push(`REQ-MDL-005: Missing required VRM expressions (${missingExpr.length}/14): ${missingExpr.join(', ')}.`);
    }
  }

  if (budget.requireSpringBone && vrmMeta) {
    if (vrmMeta.springCount === 0) {
      failures.push('REQ-MDL-006: Hero model defines 0 SpringBone chains (hair/coat secondary motion required).');
    }
    if (vrmMeta.colliderCount === 0) {
      warnings.push('REQ-MDL-006: Hero model defines 0 SpringBone colliders (add thigh/torso capsules to prevent cloth clipping).');
    }
  }

  // 6. License registry check (REQ-MDL-010)
  if (licensesText !== null) {
    const idRegex = new RegExp(`\\b${modelId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
    if (!idRegex.test(licensesText)) {
      failures.push(`REQ-MDL-010: Model "${modelId}" is missing a provenance entry in public/assets/models/LICENSES.md.`);
    }
  }

  return {
    pass: failures.length === 0,
    failures,
    warnings,
    metrics,
  };
}

function buildSyntheticGlb(gltfJson, binBuffer = Buffer.alloc(0)) {
  const jsonBytes = Buffer.from(JSON.stringify(gltfJson), 'utf8');
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const paddedJson = Buffer.concat([jsonBytes, Buffer.alloc(jsonPad, 0x20)]);

  const binPad = (4 - (binBuffer.length % 4)) % 4;
  const paddedBin = binBuffer.length > 0 ? Buffer.concat([binBuffer, Buffer.alloc(binPad, 0x00)]) : Buffer.alloc(0);

  const hasBin = paddedBin.length > 0;
  const totalLen = 12 + 8 + paddedJson.length + (hasBin ? 8 + paddedBin.length : 0);

  const header = Buffer.alloc(12);
  header.writeUInt32LE(GLB_SIGNATURE, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLen, 8);

  const jsonHead = Buffer.alloc(8);
  jsonHead.writeUInt32LE(paddedJson.length, 0);
  jsonHead.writeUInt32LE(CHUNK_JSON, 4);

  if (!hasBin) return Buffer.concat([header, jsonHead, paddedJson]);

  const binHead = Buffer.alloc(8);
  binHead.writeUInt32LE(paddedBin.length, 0);
  binHead.writeUInt32LE(CHUNK_BIN, 4);
  return Buffer.concat([header, jsonHead, paddedJson, binHead, paddedBin]);
}

function makeTinyPng(width, height) {
  const buf = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function runSelfTest() {
  console.log('=== VALIDATE-MODEL SELF-TEST ===');

  const validBones = Object.fromEntries(REQUIRED_HUMANOID_BONES.map((b, i) => [b, { node: i }]));
  const validExprs = Object.fromEntries(REQUIRED_VRM_EXPRESSIONS.map((e) => [e, { morphTargetBinds: [] }]));
  const pngOk = makeTinyPng(1024, 1024);

  // Fixture 1: Compliant VRM 1.0 hero (should PASS)
  const goodHeroJson = {
    asset: { version: '2.0' },
    accessors: [{ count: 24000, componentType: 5125, type: 'SCALAR' }], // 8,000 tris
    materials: [
      { name: 'Face_Kaelen' },
      { name: 'Eye_Kaelen' },
      { name: 'Hair_Kaelen' },
      { name: 'Body_Cloth_Trench' },
      { name: 'Acc_Metal_Carbine' },
    ],
    meshes: [
      {
        primitives: [
          {
            indices: 0,
            material: 3,
            attributes: { POSITION: 0, _SMOOTH_NORMAL: 0, COLOR_0: 0 },
          },
        ],
      },
    ],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pngOk.length }],
    images: [{ name: 'atlas_kaelen', mimeType: 'image/png', bufferView: 0 }],
    extensions: {
      VRMC_vrm: {
        specVersion: '1.0',
        humanoid: { humanBones: validBones },
        expressions: { preset: validExprs },
      },
      VRMC_springBone: {
        specVersion: '1.0',
        springs: [{ name: 'coat_tail', joints: [] }],
        colliders: [{ node: 0 }],
      },
    },
  };
  const goodRes = validateGlbBuffer(buildSyntheticGlb(goodHeroJson, pngOk), {
    modelId: 'kaelen',
    role: 'hero',
    licensesText: '| kaelen | /assets/models/kaelen.vrm |',
  });

  // Fixture 2: Non-compliant hero (over tris, bad mat name, missing bones/expressions/_SMOOTH_NORMAL/license, 4096px texture)
  const pngTooBig = makeTinyPng(4096, 4096);
  const badHeroJson = {
    asset: { version: '2.0' },
    accessors: [{ count: 84000, componentType: 5125, type: 'SCALAR' }], // 28,000 tris > 25,000
    materials: [{ name: 'Material_001' }],
    meshes: [{ primitives: [{ indices: 0, material: 0, attributes: { POSITION: 0 } }] }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pngTooBig.length }],
    images: [{ name: 'huge_tex', mimeType: 'image/png', bufferView: 0 }],
    extensions: {
      VRMC_vrm: {
        specVersion: '1.0',
        humanoid: { humanBones: { hips: { node: 0 } } },
        expressions: { preset: { neutral: {} } },
      },
    },
  };
  const badRes = validateGlbBuffer(buildSyntheticGlb(badHeroJson, pngTooBig), {
    modelId: 'unlicensed_hero',
    role: 'hero',
    licensesText: '| kaelen | /assets/models/kaelen.vrm |',
  });

  const expectedErrorCodes = [
    'REQ-MDL-003',
    'REQ-MDL-004',
    'REQ-MDL-005',
    'REQ-MDL-006',
    'REQ-MDL-007',
    'REQ-MDL-008',
    'REQ-MDL-010',
    'REQ-MDL-011',
  ];
  const caughtAll = expectedErrorCodes.every((code) => badRes.failures.some((f) => f.includes(code)));

  console.log(`  Fixture 1 (Compliant Hero VRM 1.0): ${goodRes.pass ? 'PASS' : 'FAIL'} (tris=${goodRes.metrics.triangles}, failures=${goodRes.failures.length})`);
  console.log(`  Fixture 2 (Broken Hero catches 8 REQ rules): ${!badRes.pass && caughtAll ? 'PASS' : 'FAIL'} (failures=${badRes.failures.length})`);

  if (!goodRes.pass || badRes.pass || !caughtAll) {
    console.error('Self-test failed!', { goodRes, badRes });
    process.exit(1);
  }
  console.log('SELF-TEST SUMMARY: ALL ASSERTIONS PASSED');
}

function main() {
  const args = process.argv.slice(2);
  if (args.includes('--self-test')) {
    runSelfTest();
    return;
  }

  const licensesPath = path.resolve('public/assets/models/LICENSES.md');
  const licensesText = fs.existsSync(licensesPath) ? fs.readFileSync(licensesPath, 'utf8') : '';

  const roleArg = args.find((a) => a.startsWith('--role='));
  const positional = args.filter((a) => !a.startsWith('--'));

  // Single-file inspection mode
  if (positional.length > 0) {
    const filePath = path.resolve(positional[0]);
    const id = path.basename(filePath).replace(/\.(vrm|glb)$/i, '');
    const role = roleArg ? roleArg.split('=')[1] : inferRoleFromId(id);
    if (!fs.existsSync(filePath)) {
      console.error(`[validate-model] File not found: ${filePath}`);
      process.exit(1);
    }
    const res = validateGlbBuffer(fs.readFileSync(filePath), { modelId: id, role, licensesText });
    printModelResult(id, filePath, res);
    process.exit(res.pass ? 0 : 1);
  }

  // Manifest mode (default: npm run validate:models)
  const manifestPath = path.resolve('public/assets/models/manifest.json');
  if (!fs.existsSync(manifestPath)) {
    console.error(`[validate-model] Manifest missing: ${manifestPath}`);
    process.exit(1);
  }

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const entries = Object.entries(manifest.models || {});

  console.log('=== AIZN ZERO: CROSSPHASE - 3D MODEL VALIDATION (REQ-MDL-001..014) ===');
  if (entries.length === 0) {
    console.log('Manifest contains 0 production models.');
    console.log('GATE A STATUS: BLOCKED (requires >= 2 validated starter hero .vrm models per R2/R3).');
    process.exit(2);
  }

  let passingHeroes = 0;
  let anyFailure = false;

  for (const [id, relUrl] of entries) {
    const cleanRel = String(relUrl).replace(/^\/+/, '');
    const absPath = path.resolve('public', cleanRel);
    const role = inferRoleFromId(id);
    if (!fs.existsSync(absPath)) {
      console.log(`  FAIL ${id} (${role}): File missing at ${absPath}`);
      anyFailure = true;
      continue;
    }
    const res = validateGlbBuffer(fs.readFileSync(absPath), { modelId: id, role, licensesText });
    printModelResult(id, absPath, res);
    if (!res.pass) {
      anyFailure = true;
    } else if (role === 'hero') {
      passingHeroes += 1;
    }
  }

  console.log(`\nValidated ${entries.length} manifest model(s) | Passing heroes: ${passingHeroes} (GATE A min: 2)`);
  if (anyFailure) {
    console.log('RESULT: FAILED (fix model violations above before GATE A).');
    process.exit(1);
  }
  if (passingHeroes < 2) {
    console.log('GATE A STATUS: BLOCKED (fewer than 2 passing hero .vrm models).');
    process.exit(2);
  }
  console.log('RESULT: ALL VALIDATED MODELS PASSED & GATE A MINIMUM (>= 2 HEROES) MET');
}

function printModelResult(id, absPath, res) {
  const m = res.metrics;
  const sizeMb = (m.bytes / (1024 * 1024)).toFixed(2);
  console.log(
    `  ${res.pass ? 'PASS' : 'FAIL'} ${id} [${m.role}] | tris=${m.triangles} | prims=${m.primitives} | mats=${m.materials} | tex=${m.textures} | size=${sizeMb}MB | vrm=${m.vrmVersion || 'none'} | springs=${m.springCount}`,
  );
  for (const w of res.warnings) console.log(`       WARN: ${w}`);
  for (const f of res.failures) console.log(`       FAIL: ${f}`);
  if (!res.pass) console.log(`       File: ${absPath}`);
}

const isDirectRun =
  process.argv[1] &&
  path.resolve(process.argv[1]) ===
    path.resolve(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'));

if (isDirectRun) {
  main();
}
