import fs from 'node:fs';
import path from 'node:path';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { createKaelenAnimationClips } from '../kaelenAnimations';
import {
  buildKaelenBoneHierarchy,
  computeMinFootSoleY,
  groundRigFeetToFloor,
} from '../kaelenBlockyRig';
import {
  CUTIN_ANIM_SPEC,
  KAELEN_CLIPS,
  KAELEN_EXPRESSIONS,
  SKILL_DURATION,
  SKILL_TIMING,
  ULTIMATE_DURATION,
  ULTIMATE_HITS,
  ULTIMATE_TIMING,
  ULTIMATE_TOTAL_DAMAGE,
  computeCumulativeDamageAt,
} from '../protoTypes';
import { KAELEN_CUTIN_ANCHORS } from '../protoCutInAnchors';

describe('Blocky Kaelen Prototype v2.4 Contracts', () => {
  it('defines all 8 expressive face states and 6 keyframe animation clips with organic active chains', () => {
    expect(KAELEN_EXPRESSIONS).toEqual([
      'neutral',
      'focused',
      'smirk',
      'shout',
      'hurt',
      'shocked',
      'determined',
      'blink',
    ]);
    expect(KAELEN_CLIPS).toEqual(['idle', 'ready', 'skill', 'ultimate', 'hit', 'victory']);

    const clips = createKaelenAnimationClips();
    for (const clipName of KAELEN_CLIPS) {
      const clip = clips[clipName];
      expect(clip).toBeDefined();
      expect(clip.duration).toBeGreaterThan(0.5);
      expect(clip.tracks.length).toBeGreaterThanOrEqual(20);
      const trackNames = new Set(clip.tracks.map((tr) => tr.name));
      // Every clip activates shoulders, neck, and hands for natural non-stiff motion
      expect(trackNames.has('shoulderL.quaternion')).toBe(true);
      expect(trackNames.has('shoulderR.quaternion')).toBe(true);
      expect(trackNames.has('neck.quaternion')).toBe(true);
      expect(trackNames.has('handL.quaternion')).toBe(true);
      expect(trackNames.has('handR.quaternion')).toBe(true);
    }

    expect(clips.skill.duration).toBeCloseTo(SKILL_DURATION, 4);
    expect(clips.ultimate.duration).toBeCloseTo(ULTIMATE_DURATION, 4);

    // Verify mechanical railgun & secondary hair tracks exist on ultimate clip
    const ultTrackNames = new Set(clips.ultimate.tracks.map((tr) => tr.name));
    expect(ultTrackNames.has('chargeLever.position')).toBe(true);
    expect(ultTrackNames.has('barrelWingUpper.quaternion')).toBe(true);
    expect(ultTrackNames.has('barrelWingLower.quaternion')).toBe(true);
    expect(ultTrackNames.has('hairBangL.quaternion')).toBe(true);
    expect(ultTrackNames.has('hairBangR.quaternion')).toBe(true);

    // Seamless loop discipline on idle and ready clips: first keyframe == last keyframe
    for (const loopClip of [clips.idle, clips.ready]) {
      for (const track of loopClip.tracks) {
        const stride = track.getValueSize();
        const total = track.values.length;
        for (let c = 0; c < stride; c += 1) {
          expect(track.values[c]).toBeCloseTo(track.values[total - stride + c], 3);
        }
      }
    }
  });

  it('prevents boot-sole floor penetration across all 6 clips sampled every 0.05s', () => {
    const clips = createKaelenAnimationClips();
    const root = new THREE.Group();
    const { bones } = buildKaelenBoneHierarchy();
    root.add(bones.root);
    const mixer = new THREE.AnimationMixer(root);

    for (const clipName of KAELEN_CLIPS) {
      const clip = clips[clipName];
      mixer.stopAllAction();
      const action = mixer.clipAction(clip);
      action.reset().play();

      const steps = Math.ceil(clip.duration / 0.05);
      for (let i = 0; i <= steps; i += 1) {
        const t = Math.min(clip.duration, i * 0.05);
        action.time = t;
        mixer.update(0);

        // Authored keyframes themselves must stay well-calibrated (never deeply sunk before solver!)
        root.position.y = 0;
        root.updateMatrixWorld(true);
        const raw = computeMinFootSoleY(bones.footL, bones.footR);
        expect(
          raw.minY,
          `${clipName} raw minY at t=${t.toFixed(2)}s sank deeply (${raw.minY.toFixed(4)}m)`,
        ).toBeGreaterThan(-0.045);

        // Runtime Foot-Sole Grounding Solver strictly guarantees y >= 0.000m (zero floor sink!)
        groundRigFeetToFloor(root, bones.footL, bones.footR, 0);
        const grounded = computeMinFootSoleY(bones.footL, bones.footR);
        expect(
          grounded.minY,
          `${clipName} grounded minY at t=${t.toFixed(2)}s < 0`,
        ).toBeGreaterThanOrEqual(-0.0005);
        expect(
          grounded.minY,
          `${clipName} grounded minY at t=${t.toFixed(2)}s floated above 0`,
        ).toBeLessThanOrEqual(0.0005);
        // Both boots stay closely level without one foot floating awkwardly high
        const footSpread = Math.abs(grounded.leftMinY - grounded.rightMinY);
        expect(
          footSpread,
          `${clipName} foot height spread at t=${t.toFixed(2)}s = ${footSpread.toFixed(4)}m`,
        ).toBeLessThan(0.05);
      }
    }
  });

  it('maintains ordered Skill (Rail Trajectory) and 2-Phase Sequenced Ultimate v2.2 (7.35s) timing sheets', () => {
    expect(SKILL_TIMING.trigger).toBe(0);
    expect(SKILL_TIMING.aim).toBeLessThan(SKILL_TIMING.fire);
    expect(SKILL_TIMING.fire).toBeLessThan(SKILL_TIMING.impact);
    expect(SKILL_TIMING.impact).toBeLessThan(SKILL_TIMING.recoil);
    expect(SKILL_TIMING.hitstopSec).toBeCloseTo(0.08, 5);
    expect(SKILL_TIMING.finish).toBe(SKILL_DURATION);

    expect(ULTIMATE_TIMING.trigger).toBe(0);
    expect(ULTIMATE_TIMING.cutInLockStart).toBe(0.72);
    expect(ULTIMATE_TIMING.cutInLockAt).toBe(0.88);
    expect(ULTIMATE_TIMING.cutInZoomStart).toBe(0.93);
    expect(ULTIMATE_TIMING.cutInZoomStart - ULTIMATE_TIMING.cutInLockAt).toBeCloseTo(0.05, 5);
    expect(ULTIMATE_TIMING.cutInTracerStart).toBe(1.05);
    expect(ULTIMATE_TIMING.cutInFlashStart).toBe(1.11);
    expect(ULTIMATE_TIMING.splashEnd).toBe(1.15);
    expect(ULTIMATE_TIMING.cutInLockStart).toBeLessThan(ULTIMATE_TIMING.cutInLockAt);
    expect(ULTIMATE_TIMING.cutInLockAt).toBeLessThan(ULTIMATE_TIMING.cutInZoomStart);
    expect(ULTIMATE_TIMING.cutInZoomStart).toBeLessThan(ULTIMATE_TIMING.cutInTracerStart);
    expect(ULTIMATE_TIMING.cutInTracerStart).toBeLessThan(ULTIMATE_TIMING.cutInFlashStart);
    expect(ULTIMATE_TIMING.cutInFlashStart).toBeLessThan(ULTIMATE_TIMING.splashEnd);
    expect(ULTIMATE_TIMING.leverCloseup).toBe(ULTIMATE_TIMING.splashEnd);
    expect(ULTIMATE_TIMING.eyeLock).toBe(2.05);
    expect(ULTIMATE_TIMING.domainWipeStart).toBe(2.9);
    expect(ULTIMATE_TIMING.domainEnter).toBe(3.05);
    expect(ULTIMATE_TIMING.aimCorridor).toBe(4.0);
    expect(ULTIMATE_TIMING.silenceGap).toBe(4.43);
    expect(ULTIMATE_TIMING.fire).toBe(4.55);
    expect(ULTIMATE_TIMING.impactDomain).toBe(4.72);
    expect(ULTIMATE_TIMING.domainShatter).toBe(5.8);
    expect(ULTIMATE_TIMING.recoil).toBe(6.45);
    expect(ULTIMATE_TIMING.finish).toBe(ULTIMATE_DURATION);
    expect(ULTIMATE_DURATION).toBe(7.35);
    expect(ULTIMATE_DURATION).toBeGreaterThanOrEqual(6.0);
    expect(ULTIMATE_DURATION).toBeLessThanOrEqual(8.0);
    expect(ULTIMATE_TIMING.hitstopSec).toBeCloseTo(5 / 60, 5);
  });

  it('ships all 8 local mastered WAV SFX cues for Skill and Ultimate v2.2', () => {
    const dir = path.resolve(process.cwd(), 'public/assets/audio/proto');
    const files = [
      'ult_trigger.wav',
      'ult_lever.wav',
      'ult_domain.wav',
      'ult_charge.wav',
      'ult_fire.wav',
      'ult_impact.wav',
      'ult_shatter.wav',
      'ult_cooldown.wav',
    ];
    for (const file of files) {
      const fullPath = path.join(dir, file);
      expect(fs.existsSync(fullPath)).toBe(true);
      const header = fs.readFileSync(fullPath).subarray(0, 4).toString('ascii');
      expect(header).toBe('RIFF');
    }
  });

  it('climbs total damage cumulatively across all 4 ordered beam & detonation hits up to 7,460', () => {
    expect(ULTIMATE_HITS).toHaveLength(4);
    const sum = ULTIMATE_HITS.reduce((acc, h) => acc + h.damage, 0);
    expect(sum).toBe(ULTIMATE_TOTAL_DAMAGE);
    expect(ULTIMATE_TOTAL_DAMAGE).toBe(7460);

    for (let i = 1; i < ULTIMATE_HITS.length; i += 1) {
      expect(ULTIMATE_HITS[i].at).toBeGreaterThan(ULTIMATE_HITS[i - 1].at);
    }

    // Before first hit: inactive & 0
    expect(computeCumulativeDamageAt(4.6).active).toBe(false);
    expect(computeCumulativeDamageAt(4.6).hitCount).toBe(0);
    expect(computeCumulativeDamageAt(4.6).displayValue).toBe(0);

    // Monotonic progressive roll across hits 1 -> 2 -> 3 -> 4 (never jumping directly to 7460 before finisher!)
    const h1 = computeCumulativeDamageAt(4.82);
    expect(h1.active).toBe(true);
    expect(h1.hitCount).toBe(1);
    expect(h1.displayValue).toBeGreaterThan(0);
    expect(h1.displayValue).toBeLessThanOrEqual(860);

    const h2 = computeCumulativeDamageAt(5.16);
    expect(h2.hitCount).toBe(2);
    expect(h2.displayValue).toBeGreaterThan(h1.displayValue);
    expect(h2.displayValue).toBeLessThanOrEqual(1780);

    const h3 = computeCumulativeDamageAt(5.52);
    expect(h3.hitCount).toBe(3);
    expect(h3.displayValue).toBeGreaterThan(h2.displayValue);
    expect(h3.displayValue).toBeLessThanOrEqual(2840);

    // Mid-finisher roll climbs smoothly rather than snapping immediately
    const midFin = computeCumulativeDamageAt(5.98);
    expect(midFin.hitCount).toBe(4);
    expect(midFin.displayValue).toBeGreaterThan(2840);
    expect(midFin.displayValue).toBeLessThan(7460);

    // Settled final total
    const done = computeCumulativeDamageAt(6.35);
    expect(done.hitCount).toBe(4);
    expect(done.displayValue).toBe(7460);
    expect(done.formatted).toBe('7,460');
  });

  it('ships dedicated 3D-rendered v2.4 Splash, Animated 6-Frame Cut-In Sheet, Party Bust, Tight HUD & Enemy Portraits plus valid anchors', () => {
    const dir = path.resolve(process.cwd(), 'public/assets/proto');
    const files = [
      'kaelen_splash_full.png',
      'kaelen_splash_bg.png',
      'kaelen_splash_fg.png',
      'kaelen_ult_cutin_anim.png',
      'kaelen_ult_cutin_char.png',
      'kaelen_ult_cutin_bg.png',
      'kaelen_ult_cutin.png',
      'kaelen_portrait.png',
      'kaelen_party_bust.png',
      'hound_portrait.png',
    ];
    for (const file of files) {
      const fullPath = path.join(dir, file);
      expect(fs.existsSync(fullPath), `Missing asset: ${file}`).toBe(true);
      const sig = fs.readFileSync(fullPath).subarray(1, 4).toString('ascii');
      expect(sig).toBe('PNG');
    }
    expect(CUTIN_ANIM_SPEC.cols * CUTIN_ANIM_SPEC.rows).toBe(CUTIN_ANIM_SPEC.frames);
    expect(CUTIN_ANIM_SPEC.frames).toBe(6);
    expect(KAELEN_CUTIN_ANCHORS.eyeX).toBeGreaterThan(0.2);
    expect(KAELEN_CUTIN_ANCHORS.eyeX).toBeLessThan(0.8);
    expect(KAELEN_CUTIN_ANCHORS.eyeY).toBeGreaterThan(0.1);
    expect(KAELEN_CUTIN_ANCHORS.eyeY).toBeLessThan(0.45);
    expect(KAELEN_CUTIN_ANCHORS.muzzleX).toBeGreaterThan(0.5);
    expect(KAELEN_CUTIN_ANCHORS.muzzleX).toBeLessThan(0.98);
    expect(KAELEN_CUTIN_ANCHORS.barrelAngleDeg).toBeLessThan(-10);
    expect(KAELEN_CUTIN_ANCHORS.barrelAngleDeg).toBeGreaterThan(-40);
  });
});
