import * as THREE from 'three';
import { PALETTE } from '../../data/palette';
import type { LocationRecipe, StageLocationId } from './EnvironmentLighting';

export interface AnimatedShaderHandle {
  material: THREE.ShaderMaterial;
  update: (elapsed: number) => void;
}

/**
 * Stylized painterly atmospheric sky dome with directional sun scatter,
 * layered drifting FBM clouds, and optional Crossphase horizon veil (C7/C8).
 */
export function createStylizedSkyDome(
  recipe: LocationRecipe,
  keyLightDir: THREE.Vector3,
): { mesh: THREE.Mesh; update: (elapsed: number) => void; disposables: Array<{ dispose: () => void }> } {
  const skyMode =
    recipe.skyStyle === 'eclipse'
      ? 2.0
      : recipe.skyStyle === 'rift_twin'
        ? 1.0
        : recipe.skyStyle === 'vault'
          ? 3.0
          : 0.0;

  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(recipe.palette.skyTop) },
      uHorizonColor: { value: new THREE.Color(recipe.palette.skyHorizon) },
      uWarmGlow: { value: new THREE.Color(recipe.skyWarmGlow) },
      uGroundColor: { value: new THREE.Color(recipe.palette.hemiGround) },
      uCloudTint: { value: new THREE.Color(recipe.cloudTint) },
      uCloudShadow: { value: new THREE.Color(recipe.cloudShadowTint) },
      uCloudOpacity: { value: recipe.cloudOpacity },
      uSunDir: { value: keyLightDir.clone().normalize() },
      uSkyMode: { value: skyMode },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uTopColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uWarmGlow;
      uniform vec3 uGroundColor;
      uniform vec3 uCloudTint;
      uniform vec3 uCloudShadow;
      uniform float uCloudOpacity;
      uniform vec3 uSunDir;
      uniform float uSkyMode;
      varying vec3 vDir;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash(i);
        float b = hash(i + vec2(1.0, 0.0));
        float c = hash(i + vec2(0.0, 1.0));
        float d = hash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbm(vec2 p) {
        float v = 0.0;
        float amp = 0.5;
        for (int i = 0; i < 4; i++) {
          v += amp * noise(p);
          p = p * 2.06 + vec2(13.7, 7.3);
          amp *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -1.0, 1.0);
        float up = clamp(h, 0.0, 1.0);

        // Base atmospheric gradient
        vec3 col = mix(uHorizonColor, uTopColor, pow(up, 0.58));
        col = mix(col, uGroundColor, smoothstep(0.02, -0.26, h));

        // Directional horizon sun/dusk scatter
        float sunDot = clamp(dot(d, normalize(uSunDir)), 0.0, 1.0);
        float horizonBand = exp(-abs(h - 0.04) * 5.2);
        col = mix(col, uWarmGlow, horizonBand * (0.34 + 0.42 * pow(sunDot, 2.0)));
        col += uWarmGlow * pow(sunDot, 16.0) * 0.42 * smoothstep(-0.05, 0.2, h);

        // Painterly drifting cloud bands above horizon
        if (h > 0.01 && uCloudOpacity > 0.01) {
          vec2 cloudUv = d.xz / (h + 0.24) * 1.45;
          cloudUv.x += uTime * 0.009;
          cloudUv.y += uTime * 0.003;
          float n1 = fbm(cloudUv);
          float n2 = fbm(cloudUv * 2.1 - vec2(uTime * 0.012, 2.4));
          float cloudMask = smoothstep(0.44, 0.76, n1 * 0.72 + n2 * 0.28);
          float horizonFade = smoothstep(0.01, 0.16, h) * smoothstep(0.95, 0.42, h);
          float cloudLit = smoothstep(0.32, 0.78, n2 + sunDot * 0.35);
          vec3 cloudCol = mix(uCloudShadow, uCloudTint, cloudLit);
          // Warm backlit cloud rim near sun
          cloudCol += uWarmGlow * pow(sunDot, 4.0) * (1.0 - cloudMask * 0.5) * 0.35;
          col = mix(col, cloudCol, cloudMask * horizonFade * uCloudOpacity);
        }

        // Mode 1: Twin Theorem Rift dual-dialect sky split (C7)
        if (uSkyMode > 0.5 && uSkyMode < 1.5) {
          float split = smoothstep(-0.45, 0.45, d.x);
          vec3 axiomWash = vec3(0.18, 0.42, 0.44);
          vec3 riteWash = vec3(0.46, 0.18, 0.24);
          col = mix(col, col + mix(axiomWash, riteWash, split) * 0.28, smoothstep(-0.05, 0.35, h));
        }

        // Mode 2: Crossphase Eclipse & subtle standing fracture veil (C8 / draft_rift)
        if (uSkyMode > 1.5 && uSkyMode < 2.5) {
          vec3 eclipseDir = normalize(vec3(0.18, 0.32, -0.92));
          float eDot = dot(d, eclipseDir);
          float ang = acos(clamp(eDot, -1.0, 1.0));
          float corona = exp(-pow((ang - 0.14) / 0.032, 2.0));
          float coreDark = 1.0 - smoothstep(0.115, 0.132, ang);
          col = mix(col, vec3(0.09, 0.08, 0.15), coreDark * 0.92);
          col += vec3(0.81, 0.78, 0.94) * corona * 0.55;

          // Subtle vertical fracture ribbon
          float rib = exp(-pow((d.x - 0.06 * sin(d.y * 5.0 + uTime * 0.3)) / 0.05, 2.0)) * smoothstep(0.0, 0.35, h);
          col += vec3(0.81, 0.78, 0.94) * rib * 0.16;
        }

        // Mode 3: Subterranean Vault ceiling ribs darkening (C3)
        if (uSkyMode > 2.5) {
          col = mix(col, uTopColor * 0.75, smoothstep(0.18, 0.65, h));
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geometry = new THREE.SphereGeometry(110, 32, 20);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;

  return {
    mesh,
    update: (elapsed: number) => {
      material.uniforms.uTime.value = elapsed;
    },
    disposables: [geometry, material],
  };
}

/**
 * Stylized reflective canal water shader with dual-layer ripples, Fresnel sky reflection,
 * directional sun glint path, quay shoreline darkening, and distance fog matching ArenaScene.
 */
export function createStylizedWater(
  recipe: LocationRecipe,
  keyLightDir: THREE.Vector3,
  size: [number, number],
  position: [number, number, number],
  deckBounds: [number, number, number, number], // [minX, maxX, minZ, maxZ]
): { mesh: THREE.Mesh; update: (elapsed: number) => void; disposables: Array<{ dispose: () => void }> } {
  const material = new THREE.ShaderMaterial({
    transparent: false,
    uniforms: {
      uTime: { value: 0 },
      uWaterShallow: { value: new THREE.Color(recipe.waterColor ?? '#4D6278') },
      uWaterDeep: { value: new THREE.Color(recipe.waterDeepColor ?? '#283648') },
      uSkyHorizon: { value: new THREE.Color(recipe.palette.skyHorizon) },
      uGlintColor: { value: new THREE.Color(recipe.waterGlintColor ?? recipe.palette.keyLight) },
      uFogColor: { value: new THREE.Color(recipe.palette.fog) },
      uFogNear: { value: recipe.palette.fogNear },
      uFogFar: { value: recipe.palette.fogFar },
      uSunDir: { value: keyLightDir.clone().normalize() },
      uDeckBounds: { value: new THREE.Vector4(...deckBounds) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uWaterShallow;
      uniform vec3 uWaterDeep;
      uniform vec3 uSkyHorizon;
      uniform vec3 uGlintColor;
      uniform vec3 uFogColor;
      uniform float uFogNear;
      uniform float uFogFar;
      uniform vec3 uSunDir;
      uniform vec4 uDeckBounds;
      varying vec3 vWorldPos;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }

      void main() {
        vec2 p = vWorldPos.xz;
        // Layered stylized water ripples
        float w1 = vnoise(p * 0.32 + vec2(uTime * 0.24, uTime * 0.12));
        float w2 = vnoise(p * 0.68 - vec2(uTime * 0.18, -uTime * 0.21));
        float w3 = sin(p.x * 0.85 + p.y * 0.45 + uTime * 1.1) * 0.5 + 0.5;
        float ripple = w1 * 0.5 + w2 * 0.35 + w3 * 0.15;

        // Perturbed stylized normal
        float nx = (w1 - 0.5) * 0.18 + (w2 - 0.5) * 0.12;
        float nz = (w2 - 0.5) * 0.18 - (w3 - 0.5) * 0.08;
        vec3 N = normalize(vec3(nx, 1.0, nz));
        vec3 V = normalize(cameraPosition - vWorldPos);
        vec3 L = normalize(uSunDir);

        // Distance to deck quay walls for realistic shoreline darkening & subtle foam line
        float dx = max(max(uDeckBounds.x - p.x, p.x - uDeckBounds.y), 0.0);
        float dz = max(max(uDeckBounds.z - p.y, p.y - uDeckBounds.w), 0.0);
        float shoreDist = length(vec2(dx, dz));
        float shoreAO = smoothstep(0.0, 4.2, shoreDist);
        float foamLine = (1.0 - smoothstep(0.1, 1.25, shoreDist)) * smoothstep(0.45, 0.72, ripple);

        vec3 baseCol = mix(uWaterDeep, uWaterShallow, 0.35 + 0.45 * ripple);
        baseCol *= mix(0.68, 1.0, shoreAO);

        // Fresnel sky reflection
        float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0);
        vec3 col = mix(baseCol, uSkyHorizon * 0.96, clamp(fresnel * 0.85 + 0.12, 0.0, 0.88));

        // Stylized directional sun glint streaks
        vec3 H = normalize(L + V);
        float spec = pow(clamp(dot(N, H), 0.0, 1.0), 42.0);
        float glintStep = smoothstep(0.24, 0.55, spec) * 0.55 + spec * 0.45;
        col += uGlintColor * glintStep * 0.72;

        // Subtle shoreline foam highlight
        col = mix(col, uSkyHorizon * 1.12, foamLine * 0.38);

        // Linear distance fog matching scene.fog
        float camDist = length(cameraPosition - vWorldPos);
        float fogFactor = clamp((camDist - uFogNear) / max(1.0, uFogFar - uFogNear), 0.0, 1.0);
        col = mix(col, uFogColor, fogFactor);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const geometry = new THREE.PlaneGeometry(size[0], size[1], 1, 1);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(...position);

  return {
    mesh,
    update: (elapsed: number) => {
      material.uniforms.uTime.value = elapsed;
    },
    disposables: [geometry, material],
  };
}

/**
 * Soft Fresnel-faded volumetric light cone (for C0b tungsten lamps, C1 sunbeams, C3 vault shafts).
 */
export function createVolumetricConeMaterial(
  colorHex: string,
  opacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mvPos.xyz);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.45);
        float vFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
        float alpha = edge * vFade * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  });
}

/**
 * Painterly radial mist / smoke plume texture (zero harsh edges).
 */
export function createSoftPlumeTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const puffs: Array<[number, number, number, number]> = [
      [128, 128, 108, 0.38],
      [96, 118, 72, 0.28],
      [158, 134, 76, 0.26],
      [126, 98, 66, 0.24],
    ];
    for (const [x, y, r, a] of puffs) {
      const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
      g.addColorStop(0.0, `rgba(255,255,255,${a})`);
      g.addColorStop(0.55, `rgba(255,255,255,${a * 0.45})`);
      g.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, size, size);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export type ArchitecturalTextureKind =
  | 'brick'
  | 'concrete'
  | 'basalt'
  | 'timber'
  | 'steel'
  | 'blueprint'
  | 'facade_axiom'
  | 'facade_rite';

export interface ProceduralTexturePair {
  map: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates stylized painterly architectural surface maps (zero photoreal noise clash).
 */
export function createArchitecturalTexture(kind: ArchitecturalTextureKind): ProceduralTexturePair {
  const size = 512;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const ctx = diffCanvas.getContext('2d');
  const rand = seededRand(kind.length * 1337 + kind.charCodeAt(0) * 31);

  if (ctx) {
    if (kind === 'brick') {
      ctx.fillStyle = '#4B3730';
      ctx.fillRect(0, 0, size, size);
      const rows = 16;
      const cols = 8;
      const rh = size / rows;
      const cw = size / cols;
      const tones = ['#7A5043', '#87584A', '#6D473C', '#91604F', '#614138'];
      for (let r = 0; r < rows; r += 1) {
        const offset = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c += 1) {
          const x = c * cw + offset;
          const y = r * rh;
          ctx.fillStyle = tones[Math.floor(rand() * tones.length)];
          ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          // Subtle top mortar highlight
          ctx.fillStyle = 'rgba(232, 198, 166, 0.08)';
          ctx.fillRect(x + 3, y + 3, cw - 6, 3);
        }
      }
      // Subtle soot grime gradient
      const grime = ctx.createLinearGradient(0, 0, 0, size);
      grime.addColorStop(0, 'rgba(24, 18, 16, 0.34)');
      grime.addColorStop(0.5, 'rgba(24, 18, 16, 0.0)');
      grime.addColorStop(1, 'rgba(24, 18, 16, 0.32)');
      ctx.fillStyle = grime;
      ctx.fillRect(0, 0, size, size);
    } else if (kind === 'concrete') {
      ctx.fillStyle = '#B7B8B2';
      ctx.fillRect(0, 0, size, size);
      // Soft painterly concrete variation blocks
      for (let i = 0; i < 90; i += 1) {
        const x = rand() * size;
        const y = rand() * size;
        const w = 36 + rand() * 88;
        const h = 18 + rand() * 44;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(72, 82, 92, 0.07)' : 'rgba(244, 240, 232, 0.08)';
        ctx.fillRect(x, y, w, h);
      }
      // Architectural cast seams & tie-rod holes
      ctx.strokeStyle = 'rgba(74, 82, 90, 0.42)';
      ctx.lineWidth = 3;
      for (let y = 0; y <= size; y += 128) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(size, y);
        ctx.stroke();
      }
      for (let x = 0; x <= size; x += 256) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      ctx.fillStyle = 'rgba(62, 68, 76, 0.48)';
      for (let y = 32; y < size; y += 128) {
        for (let x = 32; x < size; x += 128) {
          ctx.beginPath();
          ctx.arc(x, y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Subtle rain streaks down top seams
      for (let i = 0; i < 24; i += 1) {
        const rx = rand() * size;
        const ry = Math.floor(rand() * 4) * 128;
        const sg = ctx.createLinearGradient(rx, ry, rx, ry + 70);
        sg.addColorStop(0, 'rgba(62, 72, 84, 0.16)');
        sg.addColorStop(1, 'rgba(62, 72, 84, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(rx, ry, 8 + rand() * 14, 70);
      }
    } else if (kind === 'basalt') {
      ctx.fillStyle = '#5D5560';
      ctx.fillRect(0, 0, size, size);
      const rows = 8;
      const rh = size / rows;
      for (let r = 0; r < rows; r += 1) {
        const cols = 4;
        const cw = size / cols;
        const off = (r % 2) * (cw * 0.5);
        for (let c = -1; c <= cols; c += 1) {
          const x = c * cw + off;
          const y = r * rh;
          const shade = 86 + Math.floor(rand() * 26);
          ctx.fillStyle = `rgb(${shade + 4}, ${shade - 2}, ${shade + 6})`;
          ctx.fillRect(x + 2, y + 2, cw - 4, rh - 4);
          ctx.strokeStyle = 'rgba(26, 20, 30, 0.55)';
          ctx.lineWidth = 3;
          ctx.strokeRect(x + 1, y + 1, cw - 2, rh - 2);
          ctx.fillStyle = 'rgba(218, 198, 174, 0.06)';
          ctx.fillRect(x + 4, y + 4, cw - 8, 4);
        }
      }
    } else if (kind === 'timber') {
      ctx.fillStyle = '#6B523F';
      ctx.fillRect(0, 0, size, size);
      const planks = 8;
      const ph = size / planks;
      for (let p = 0; p < planks; p += 1) {
        const y = p * ph;
        ctx.fillStyle = p % 2 === 0 ? '#745A45' : '#614B39';
        ctx.fillRect(0, y, size, ph - 2);
        // Stylized wood grain strokes
        ctx.strokeStyle = 'rgba(42, 30, 22, 0.22)';
        ctx.lineWidth = 2;
        for (let g = 0; g < 6; g += 1) {
          const gy = y + 8 + g * ((ph - 16) / 5);
          ctx.beginPath();
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(size * 0.33, gy + (rand() - 0.5) * 6, size * 0.66, gy + (rand() - 0.5) * 6, size, gy);
          ctx.stroke();
        }
        ctx.fillStyle = '#33261E';
        ctx.fillRect(0, y + ph - 3, size, 3);
      }
    } else if (kind === 'steel') {
      ctx.fillStyle = '#4B545E';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 60; i += 1) {
        ctx.fillStyle = i % 2 === 0 ? 'rgba(28, 34, 42, 0.12)' : 'rgba(202, 214, 224, 0.08)';
        ctx.fillRect(0, rand() * size, size, 4 + rand() * 14);
      }
      // Riveted plate border
      ctx.strokeStyle = 'rgba(24, 28, 34, 0.45)';
      ctx.lineWidth = 4;
      ctx.strokeRect(8, 8, size - 16, size - 16);
      // Warm weathered rust hints at seam corners
      ctx.fillStyle = 'rgba(138, 82, 54, 0.18)';
      ctx.fillRect(0, size - 36, size, 36);
      ctx.fillStyle = 'rgba(218, 226, 232, 0.28)';
      for (let i = 24; i < size; i += 48) {
        ctx.beginPath();
        ctx.arc(i, 20, 3.5, 0, Math.PI * 2);
        ctx.arc(i, size - 20, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (kind === 'blueprint') {
      // Dual-Dialect Map Table: Axiom canal blueprint layered with Rite vellum sigil notes
      ctx.fillStyle = '#E8E2D2';
      ctx.fillRect(0, 0, size, size);
      // Left-center Axiom blueprint sheet
      ctx.fillStyle = '#2B4263';
      ctx.fillRect(32, 46, 300, 410);
      ctx.strokeStyle = 'rgba(220, 236, 244, 0.35)';
      ctx.lineWidth = 1.5;
      for (let x = 52; x < 320; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, 60);
        ctx.lineTo(x, 440);
        ctx.stroke();
      }
      for (let y = 60; y < 440; y += 28) {
        ctx.beginPath();
        ctx.moveTo(46, y);
        ctx.lineTo(320, y);
        ctx.stroke();
      }
      // Canal curve & Pylon 3 target ring on blueprint
      ctx.strokeStyle = '#DCEBF2';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(48, 360);
      ctx.bezierCurveTo(130, 310, 210, 220, 312, 145);
      ctx.stroke();
      ctx.strokeStyle = '#E58A3A';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(215, 225, 36, 0, Math.PI * 2);
      ctx.stroke();

      // Right-side overlapping Rite vellum chart with oxblood geometric seal
      ctx.fillStyle = '#EFE6D2';
      ctx.fillRect(285, 86, 195, 340);
      ctx.strokeStyle = '#7A1F2B';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(382, 230, 56, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(382, 230, 38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#B08A4A';
      ctx.lineWidth = 2;
      ctx.strokeRect(302, 102, 162, 306);
    } else if (kind === 'facade_axiom') {
      ctx.fillStyle = '#6A7582';
      ctx.fillRect(0, 0, size, size);
      // Brutalist horizontal floors & recessed vertical windows
      for (let y = 0; y < size; y += 64) {
        ctx.fillStyle = 'rgba(42, 49, 58, 0.42)';
        ctx.fillRect(0, y, size, 12);
        for (let x = 18; x < size - 18; x += 48) {
          const lit = rand() > 0.68;
          ctx.fillStyle = lit ? 'rgba(232, 182, 124, 0.68)' : 'rgba(36, 44, 56, 0.72)';
          ctx.fillRect(x, y + 18, 28, 34);
        }
      }
    } else if (kind === 'facade_rite') {
      ctx.fillStyle = '#5B5158';
      ctx.fillRect(0, 0, size, size);
      // Gothic pointed arch bays & warm stained candlelit slits
      for (let y = 0; y < size; y += 128) {
        for (let x = 24; x < size - 24; x += 64) {
          ctx.fillStyle = 'rgba(28, 22, 34, 0.76)';
          ctx.beginPath();
          ctx.moveTo(x, y + 108);
          ctx.lineTo(x, y + 48);
          ctx.quadraticCurveTo(x + 16, y + 16, x + 32, y + 48);
          ctx.lineTo(x + 32, y + 108);
          ctx.closePath();
          ctx.fill();
          if (rand() > 0.55) {
            ctx.fillStyle = 'rgba(232, 168, 96, 0.55)';
            ctx.fillRect(x + 8, y + 54, 16, 44);
          }
        }
      }
    }
  }

  const map = new THREE.CanvasTexture(diffCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return { map };
}

/**
 * Generates grounded, wet/tactile deck diffuse + roughness textures per stage location
 * with soft natural puddle masks so PMREM IBL reflects sky & dusk glow cleanly.
 */
export function createStylizedDeckTextures(locationId: StageLocationId): {
  diffuse: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const size = 1024;
  const diffCanvas = document.createElement('canvas');
  diffCanvas.width = size;
  diffCanvas.height = size;
  const dCtx = diffCanvas.getContext('2d');

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d');

  const rand = seededRand(locationId.charCodeAt(0) * 97 + locationId.length * 413);

  const paintSoftPuddle = (cx: number, cy: number, rx: number, ry: number, rot: number, tint: string) => {
    if (!dCtx || !rCtx) return;
    dCtx.save();
    dCtx.translate(cx, cy);
    dCtx.rotate(rot);
    dCtx.scale(1, ry / rx);
    const dg = dCtx.createRadialGradient(0, 0, rx * 0.25, 0, 0, rx);
    dg.addColorStop(0, tint);
    dg.addColorStop(0.72, tint);
    dg.addColorStop(1, 'rgba(0,0,0,0)');
    dCtx.fillStyle = dg;
    dCtx.beginPath();
    dCtx.arc(0, 0, rx, 0, Math.PI * 2);
    dCtx.fill();
    dCtx.restore();

    rCtx.save();
    rCtx.translate(cx, cy);
    rCtx.rotate(rot);
    rCtx.scale(1, ry / rx);
    const rg = rCtx.createRadialGradient(0, 0, rx * 0.2, 0, 0, rx);
    rg.addColorStop(0, '#181818');
    rg.addColorStop(0.68, '#282828');
    rg.addColorStop(1, 'rgba(180,180,180,0)');
    rCtx.fillStyle = rg;
    rCtx.beginPath();
    rCtx.arc(0, 0, rx, 0, Math.PI * 2);
    rCtx.fill();
    rCtx.restore();
  };

  if (dCtx && rCtx) {
    if (locationId === 'C0') {
      // Wet basalt-porcelain rooftop overlook slabs catching dusk reflection
      dCtx.fillStyle = '#8B8F96';
      dCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#B8B8B8';
      rCtx.fillRect(0, 0, size, size);

      for (let i = 0; i < 180; i += 1) {
        dCtx.fillStyle = i % 2 === 0 ? 'rgba(48, 56, 72, 0.12)' : 'rgba(220, 214, 206, 0.08)';
        dCtx.fillRect(rand() * size, rand() * size, 32 + rand() * 80, 18 + rand() * 48);
      }
      dCtx.strokeStyle = '#4B505E';
      dCtx.lineWidth = 4;
      for (let i = 0; i <= size; i += 128) {
        dCtx.beginPath();
        dCtx.moveTo(i, 0);
        dCtx.lineTo(i, size);
        dCtx.stroke();
        dCtx.beginPath();
        dCtx.moveTo(0, i);
        dCtx.lineTo(size, i);
        dCtx.stroke();
      }
      // Corner bolt heads per slab
      dCtx.fillStyle = '#3B404C';
      for (let y = 16; y < size; y += 128) {
        for (let x = 16; x < size; x += 128) {
          dCtx.fillRect(x, y, 6, 6);
          dCtx.fillRect(x + 90, y, 6, 6);
        }
      }
      paintSoftPuddle(290, 440, 175, 112, 0.16, 'rgba(42, 52, 74, 0.32)');
      paintSoftPuddle(690, 560, 210, 125, -0.18, 'rgba(46, 56, 78, 0.34)');
      paintSoftPuddle(510, 280, 145, 92, 0.08, 'rgba(44, 52, 72, 0.28)');
    } else if (locationId === 'C0b') {
      // Cinder Canal Tram Depot: left workshop stone tiles + right warm oiled timber + center recessed tram rails
      dCtx.fillStyle = '#6A5B4E';
      dCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#BCBCBC';
      rCtx.fillRect(0, 0, size, size);

      // Left stone workshop floor
      const stoneEnd = size * 0.42;
      for (let y = 0; y < size; y += 64) {
        for (let x = 0; x < stoneEnd; x += 64) {
          const v = 92 + Math.floor(rand() * 24);
          dCtx.fillStyle = `rgb(${v + 4}, ${v}, ${v - 4})`;
          dCtx.fillRect(x + 2, y + 2, 60, 60);
        }
      }
      // Right warm oiled wood planks
      for (let y = 0; y < size; y += 32) {
        dCtx.fillStyle = y % 64 === 0 ? '#745D4B' : '#634E3F';
        dCtx.fillRect(size * 0.58, y, size * 0.42, 30);
        dCtx.fillStyle = '#3C2E25';
        dCtx.fillRect(size * 0.58, y + 30, size * 0.42, 2);
      }
      // Center concrete channel + twin recessed steel tram rails
      dCtx.fillStyle = '#534E4A';
      dCtx.fillRect(size * 0.41, 0, size * 0.18, size);
      dCtx.fillStyle = '#9BA4AC';
      dCtx.fillRect(size * 0.435, 0, 12, size);
      dCtx.fillRect(size * 0.555, 0, 12, size);
      rCtx.fillStyle = '#383838';
      rCtx.fillRect(size * 0.435, 0, 12, size);
      rCtx.fillRect(size * 0.555, 0, 12, size);
    } else if (locationId === 'C2') {
      // Mag-Rail Conduit 09: riveted industrial steel viaduct + conductor tracks
      dCtx.fillStyle = '#7E8892';
      dCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#A6A6A6';
      rCtx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 64) {
        dCtx.fillStyle = y % 128 === 0 ? 'rgba(42, 52, 64, 0.16)' : 'rgba(220, 230, 238, 0.08)';
        dCtx.fillRect(0, y, size, 60);
      }
      // Twin longitudinal steel rails
      dCtx.fillStyle = '#3B4550';
      dCtx.fillRect(0, size * 0.24, size, 28);
      dCtx.fillRect(0, size * 0.74, size, 28);
      dCtx.fillStyle = 'rgba(47, 143, 131, 0.55)';
      dCtx.fillRect(0, size * 0.25 + 10, size, 8);
      dCtx.fillRect(0, size * 0.75 + 10, size, 8);
      rCtx.fillStyle = '#3A3A3A';
      rCtx.fillRect(0, size * 0.24, size, 28);
      rCtx.fillRect(0, size * 0.74, size, 28);
      // Amber edge caution stripes
      dCtx.fillStyle = 'rgba(217, 162, 51, 0.52)';
      dCtx.fillRect(0, 32, size, 16);
      dCtx.fillRect(0, size - 48, size, 16);
    } else if (locationId === 'C3') {
      // Salt-Rune Vault: carved dark basalt flagstones + inlaid bronze & oxblood liturgical rings
      dCtx.fillStyle = '#4C4349';
      dCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#B8B8B8';
      rCtx.fillRect(0, 0, size, size);

      for (let y = 0; y < size; y += 96) {
        for (let x = 0; x < size; x += 96) {
          const v = 64 + Math.floor(rand() * 20);
          dCtx.fillStyle = `rgb(${v + 8}, ${v - 2}, ${v + 6})`;
          dCtx.fillRect(x + 2, y + 2, 92, 92);
        }
      }
      // Concentric liturgical bronze & oxblood rings
      dCtx.strokeStyle = 'rgba(176, 138, 74, 0.62)';
      dCtx.lineWidth = 8;
      dCtx.beginPath();
      dCtx.arc(size / 2, size / 2, 360, 0, Math.PI * 2);
      dCtx.stroke();
      dCtx.strokeStyle = 'rgba(122, 31, 43, 0.68)';
      dCtx.lineWidth = 10;
      dCtx.beginPath();
      dCtx.arc(size / 2, size / 2, 240, 0, Math.PI * 2);
      dCtx.stroke();
      dCtx.strokeStyle = 'rgba(214, 181, 119, 0.55)';
      dCtx.lineWidth = 4;
      dCtx.beginPath();
      dCtx.arc(size / 2, size / 2, 130, 0, Math.PI * 2);
      dCtx.stroke();
      // Subtle shiny bronze ring specular
      rCtx.strokeStyle = '#404040';
      rCtx.lineWidth = 10;
      rCtx.beginPath();
      rCtx.arc(size / 2, size / 2, 360, 0, Math.PI * 2);
      rCtx.stroke();
    } else if (locationId === 'C5') {
      // Cursed Gallery of St. Ash: cracked checkerboard nave marble + crimson ash drifts
      const tile = 96;
      for (let y = 0; y < size; y += tile) {
        for (let x = 0; x < size; x += tile) {
          const light = ((x / tile + y / tile) % 2) === 0;
          dCtx.fillStyle = light ? '#CFC6B8' : '#584B52';
          dCtx.fillRect(x, y, tile, tile);
          dCtx.strokeStyle = 'rgba(42, 32, 36, 0.35)';
          dCtx.lineWidth = 3;
          dCtx.strokeRect(x, y, tile, tile);
          rCtx.fillStyle = light ? '#8E8E8E' : '#7C7C7C';
          rCtx.fillRect(x, y, tile, tile);
        }
      }
      // Ash drifts along corners and cracks
      paintSoftPuddle(230, 320, 190, 130, 0.3, 'rgba(138, 78, 82, 0.24)');
      paintSoftPuddle(760, 680, 210, 140, -0.25, 'rgba(126, 72, 76, 0.26)');
      dCtx.strokeStyle = 'rgba(34, 24, 28, 0.45)';
      dCtx.lineWidth = 2.5;
      for (let i = 0; i < 18; i += 1) {
        let cx = rand() * size;
        let cy = rand() * size;
        dCtx.beginPath();
        dCtx.moveTo(cx, cy);
        for (let s = 0; s < 5; s += 1) {
          cx += (rand() - 0.5) * 90;
          cy += (rand() - 0.5) * 90;
          dCtx.lineTo(cx, cy);
        }
        dCtx.stroke();
      }
    } else if (locationId === 'C7' || locationId === 'C8' || locationId === 'draft_rift') {
      // Twin Theorem Collider / Crossphase Zero Sanctum: dark fractured obsidian-porcelain + luminous seam
      dCtx.fillStyle = locationId === 'C7' ? '#707582' : '#4E4A5C';
      dCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#9E9E9E';
      rCtx.fillRect(0, 0, size, size);

      dCtx.strokeStyle = 'rgba(28, 24, 40, 0.58)';
      dCtx.lineWidth = 4;
      for (let i = 0; i <= size; i += 128) {
        dCtx.beginPath();
        dCtx.moveTo(i, 0);
        dCtx.lineTo(i, size);
        dCtx.stroke();
        dCtx.beginPath();
        dCtx.moveTo(0, i);
        dCtx.lineTo(size, i);
        dCtx.stroke();
      }
      // Dual-dialect subtle floor inlay left (Axiom teal) & right (Rite oxblood/bronze)
      dCtx.strokeStyle = 'rgba(47, 143, 131, 0.42)';
      dCtx.lineWidth = 5;
      dCtx.strokeRect(44, 44, size / 2 - 72, size - 88);
      dCtx.strokeStyle = 'rgba(176, 138, 74, 0.42)';
      dCtx.strokeRect(size / 2 + 28, 44, size / 2 - 72, size - 88);
      // Central calibrated Crossphase fracture line
      dCtx.fillStyle = 'rgba(207, 198, 240, 0.34)';
      dCtx.fillRect(size / 2 - 5, 32, 10, size - 64);
      rCtx.fillStyle = '#303030';
      rCtx.fillRect(size / 2 - 14, 32, 28, size - 64);
    } else {
      // C1 (Axiom Yard), C4 (Iron Spire Bastion), C6 (Vector Convergence Plaza): poured porcelain-concrete + weathered seams + soft rain puddles
      const base =
        locationId === 'C4' ? '#9C9E9A' : locationId === 'C6' ? '#B9B7B0' : '#CFCDC4';
      const seam =
        locationId === 'C4' ? '#666B70' : locationId === 'C6' ? '#82858C' : '#969892';

      dCtx.fillStyle = base;
      dCtx.fillRect(0, 0, size, size);
      rCtx.fillStyle = '#C4C4C4';
      rCtx.fillRect(0, 0, size, size);

      for (let i = 0; i < 240; i += 1) {
        dCtx.fillStyle = i % 2 === 0 ? 'rgba(84, 92, 100, 0.08)' : 'rgba(244, 240, 232, 0.09)';
        dCtx.fillRect(rand() * size, rand() * size, 32 + rand() * 68, 16 + rand() * 38);
      }

      dCtx.strokeStyle = seam;
      dCtx.lineWidth = 4;
      for (let i = 0; i <= size; i += 128) {
        dCtx.beginPath();
        dCtx.moveTo(i, 0);
        dCtx.lineTo(i, size);
        dCtx.stroke();
        dCtx.beginPath();
        dCtx.moveTo(0, i);
        dCtx.lineTo(size, i);
        dCtx.stroke();
      }

      // Crisp ballistics / plaza painted lines & ticks
      dCtx.strokeStyle = 'rgba(30, 102, 93, 0.42)';
      dCtx.lineWidth = 5;
      dCtx.strokeRect(48, 48, size - 96, size - 96);

      dCtx.fillStyle = 'rgba(46, 74, 125, 0.34)';
      dCtx.fillRect(size / 2 - 4, 48, 8, size - 96);
      for (let tick = 128; tick < size - 64; tick += 96) {
        dCtx.fillRect(size / 2 - 22, tick, 44, 4);
      }

      // Faded ochre safety curb stripes
      dCtx.fillStyle = 'rgba(217, 162, 51, 0.52)';
      for (let hx = 56; hx < size - 64; hx += 48) {
        dCtx.fillRect(hx, 54, 26, 14);
      }

      // Natural soft-edged rain puddles catching overcast sky reflection via PMREM IBL
      paintSoftPuddle(255, 330, 155, 88, -0.14, 'rgba(116, 134, 148, 0.24)');
      paintSoftPuddle(725, 495, 175, 102, 0.12, 'rgba(112, 130, 146, 0.26)');
      paintSoftPuddle(480, 745, 140, 82, -0.08, 'rgba(118, 136, 150, 0.22)');
    }
  }

  const diffuse = new THREE.CanvasTexture(diffCanvas);
  diffuse.colorSpace = THREE.SRGBColorSpace;
  diffuse.anisotropy = 4;

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.anisotropy = 4;
  return { diffuse, roughness };
}

export function createCrossphaseSeamMaterial(baseOpacity: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: baseOpacity },
      uCoreColor: { value: new THREE.Color(PALETTE.crossphase.seam) },
      uAxiomEdge: { value: new THREE.Color(PALETTE.axiom.tealLight) },
      uRiteEdge: { value: new THREE.Color(PALETTE.rite.oxbloodBright) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      uniform vec3 uCoreColor;
      uniform vec3 uAxiomEdge;
      uniform vec3 uRiteEdge;
      varying vec2 vUv;
      void main() {
        // Organic fractured ribbon width instead of rigid flat rectangle
        float wave = sin(vUv.y * 22.0 + uTime * 1.4) * 0.08 + sin(vUv.y * 51.0 - uTime * 0.9) * 0.04;
        float dist = abs((vUv.x - 0.5) * 2.0 + wave);
        float core = exp(-pow(dist / 0.22, 2.0));
        float halo = exp(-pow(dist / 0.65, 2.0));
        float endFade = smoothstep(0.0, 0.14, vUv.y) * smoothstep(1.0, 0.86, vUv.y);
        vec3 sideCol = mix(uAxiomEdge, uRiteEdge, smoothstep(0.35, 0.65, vUv.x));
        vec3 col = mix(sideCol, uCoreColor, core);
        float alpha = (core * 0.85 + halo * 0.35) * endFade * uOpacity;
        if (alpha < 0.01) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
