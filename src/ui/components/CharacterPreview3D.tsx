import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { soundEngine } from '../../audio/SoundEngine';
import { getCombatantById } from '../../data/combatants';
import { PALETTE } from '../../data/palette';
import type { UnitState } from '../../engine/types';
import { AnimeActorUnit } from '../../scene/AnimeActorUnit';
import { syncSharedSceneLight } from '../../scene/AnimeToonMaterial';
import type { QualityPreset } from '../../scene/ArenaScene';

interface CharacterPreview3DProps {
  characterId: string;
  quality?: QualityPreset;
}

function makePreviewUnitState(characterId: string): UnitState {
  const def = getCombatantById(characterId);
  return {
    unitId: `codex_preview_${def.id}`,
    characterId: def.id,
    combatantKind: def.combatantKind,
    name: def.name,
    team: 'teamA',
    slotIndex: 0,
    faction: def.faction,
    domain: def.domain,
    role: def.role,
    passiveId: def.passiveId,
    turnCounter: 0,
    maxHp: def.stats.hp,
    hp: def.stats.hp,
    shield: 0,
    shieldTurns: 0,
    atk: def.stats.atk,
    def: def.stats.def,
    spd: def.stats.spd,
    critRate: def.stats.critRate,
    critDmg: def.stats.critDmg,
    effectHit: def.stats.effectHit,
    effectRes: def.stats.effectRes,
    energy: 0,
    currentAV: 100,
    alive: true,
    strain: 0,
    stagger: 0,
    staggerMax: 0,
    statuses: [],
    upgradeModifier: {},
  };
}

/**
 * Editorial 3D Turntable Viewer for the Codex Dossier.
 * Uses Dual-Dialect matte studio lighting & grounded stone/porcelain plinth (zero neon/Tailwind).
 */
export function CharacterPreview3D({
  characterId,
  quality = 'standard',
}: CharacterPreview3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const actorRef = useRef<AnimeActorUnit | null>(null);
  const dragYawRef = useRef(0.18);
  const [autoSpin, setAutoSpin] = useState(true);
  const autoSpinRef = useRef(true);
  autoSpinRef.current = autoSpin;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const def = getCombatantById(characterId);
    const isAxiom = def.faction === 'axiom';
    const bgHex = isAxiom ? '#D6D4CC' : '#251F36';

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(bgHex);

    const keyDir = new THREE.Vector3(0.45, 0.65, 0.6).normalize();
    const dirLight = new THREE.DirectionalLight('#F0D4B2', 2.0);
    dirLight.position.copy(keyDir).multiplyScalar(8);
    scene.add(dirLight);
    scene.add(new THREE.HemisphereLight('#DCE2E6', isAxiom ? '#8E979E' : '#27203A', 0.9));

    syncSharedSceneLight({
      keyDir,
      keyColor: '#F0D4B2',
      hemiSky: '#DCE2E6',
      hemiGround: isAxiom ? '#8E979E' : '#27203A',
      shadowTint: isAxiom ? PALETTE.axiom.shadowTint : PALETTE.rite.shadowTint,
    });

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);
    const camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 30);
    camera.position.set(0, 1.38, 3.45);
    camera.lookAt(0, 0.98, 0);

    const renderer = new THREE.WebGLRenderer({
      antialias: quality === 'standard',
      powerPreference: 'high-performance',
      alpha: false,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality === 'low' ? 1 : 1.5));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.04;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    // Grounded architectural turntable plinth
    const plinthGeo = new THREE.CylinderGeometry(0.95, 1.06, 0.14, 36);
    const plinthMat = new THREE.MeshStandardMaterial({
      color: isAxiom ? PALETTE.axiom.porcelainWarm : PALETTE.rite.ink,
      roughness: 0.85,
      metalness: 0.08,
    });
    const plinth = new THREE.Mesh(plinthGeo, plinthMat);
    plinth.position.y = -0.07;
    scene.add(plinth);

    const rimGeo = new THREE.RingGeometry(0.88, 0.94, 36);
    const rimMat = new THREE.MeshBasicMaterial({
      color: isAxiom ? PALETTE.axiom.teal : PALETTE.rite.bronze,
      side: THREE.DoubleSide,
    });
    const rim = new THREE.Mesh(rimGeo, rimMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.004;
    scene.add(rim);

    // Actor centered at origin facing camera
    const unitState = makePreviewUnitState(characterId);
    const actor = new AnimeActorUnit(unitState, quality === 'standard');
    actor.setCutsceneTransform(new THREE.Vector3(0, 0, 0), 0.18);
    actor.setTacticalRingsHidden(true);
    scene.add(actor.group);
    actorRef.current = actor;
    dragYawRef.current = 0.18;

    let dragging = false;
    let lastX = 0;
    const onPointerDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      setAutoSpin(false);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      dragYawRef.current += dx * 0.012;
    };
    const onPointerUp = () => {
      dragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    const resizeObserver = new ResizeObserver(() => {
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    });
    resizeObserver.observe(container);

    let rafId = 0;
    let lastTs = performance.now();
    let elapsed = 0;
    const loop = (ts: number) => {
      rafId = requestAnimationFrame(loop);
      const dt = Math.min((ts - lastTs) / 1000, 0.05);
      lastTs = ts;
      elapsed += dt;
      if (autoSpinRef.current && !dragging) {
        dragYawRef.current += dt * 0.42;
      }
      actor.setCutsceneTransform(new THREE.Vector3(0, 0, 0), dragYawRef.current);
      actor.update(dt, elapsed);
      renderer.render(scene, camera);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      scene.remove(actor.group);
      actor.dispose();
      actorRef.current = null;
      plinthGeo.dispose();
      plinthMat.dispose();
      rimGeo.dispose();
      rimMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [characterId, quality]);

  const def = getCombatantById(characterId);
  const isAxiom = def.faction === 'axiom';

  return (
    <div className="relative h-full w-full overflow-hidden" style={{ minHeight: '260px' }}>
      <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
      <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 pointer-events-none">
        <button
          type="button"
          onClick={() => {
            if (isAxiom) soundEngine.playAxiomClick();
            else soundEngine.playRiteClick();
            setAutoSpin((s) => !s);
          }}
          className="pointer-events-auto tap-target px-3.5 py-2 font-semibold"
          style={{
            fontSize: '14px',
            backgroundColor: isAxiom ? 'rgba(233,231,223,0.92)' : 'rgba(27,24,48,0.9)',
            color: isAxiom ? PALETTE.axiom.graphite : PALETTE.crossphase.white,
            border: `1px solid ${isAxiom ? PALETTE.axiom.hairline : PALETTE.rite.bronze}`,
            borderRadius: isAxiom ? '3px' : '6px',
          }}
        >
          {autoSpin ? 'Pause Spin' : 'Auto Spin'}
        </button>

        <button
          type="button"
          onClick={() => {
            if (isAxiom) soundEngine.playAxiomClick();
            else soundEngine.playRiteClick();
            actorRef.current?.triggerLunge(new THREE.Vector3(0, 0, 1.5), 0.42, false);
          }}
          className="pointer-events-auto tap-target px-3.5 py-2 font-semibold"
          style={{
            fontSize: '14px',
            backgroundColor: isAxiom ? PALETTE.axiom.teal : PALETTE.rite.oxblood,
            color: PALETTE.crossphase.white,
            borderRadius: isAxiom ? '3px' : '6px',
          }}
        >
          Action Pose
        </button>
      </div>
    </div>
  );
}
