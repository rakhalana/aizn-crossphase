import * as THREE from 'three';
import {
  buildFallbackCutsceneBeat,
  getCutsceneChoreography,
  type CutsceneChoreography,
} from '../data/cutscenes';
import type { DialogueLine } from '../data/dialogues';
import type { AnimeActorUnit, VrmVowelName } from './AnimeActorUnit';
import type { ArenaScene } from './ArenaScene';

/**
 * Maps an English text character into the nearest VRM lip-sync vowel preset (REQ-CUT-002).
 */
export function charToVrmVowel(ch: string): VrmVowelName | null {
  const c = ch.toLowerCase();
  if (c === 'a') return 'aa';
  if (c === 'e') return 'ee';
  if (c === 'i' || c === 'y') return 'ih';
  if (c === 'o') return 'oh';
  if (c === 'u' || c === 'w') return 'ou';
  if (c >= 'b' && c <= 'z') return 'ih';
  return null;
}

/**
 * Drives living 3D cutscenes directly inside ArenaScene (REQ-CUT-001..005):
 * - Repositions actors into arced conversational blocking (1.2 - 2.5 m, facing <= 35 deg)
 * - Directs 6-shot camera framing on the 180-degree hemisphere with gentle drift
 * - Drives speaker expressions, eye lookAt, real-time vowel lip-sync, and listener reactions
 * - Restores all actors cleanly to their exact tactical battle slots when finished
 */
export class CutsceneDirector {
  private readonly scene: ArenaScene;
  private choreography: CutsceneChoreography | null = null;
  private activeSpeaker: AnimeActorUnit | null = null;
  private isActive = false;

  constructor(scene: ArenaScene) {
    this.scene = scene;
  }

  public begin(stageNumber: number | undefined, phase: 'preBattle' | 'postBattle'): void {
    this.isActive = true;
    this.choreography = getCutsceneChoreography(stageNumber, phase);

    // Hide tactical battle rings and arrange actors in conversational arc
    const allUnits = this.scene.getAllUnits();
    for (const actor of allUnits) {
      actor.setTacticalRingsHidden(true);
      actor.setExpression('neutral', 0);
      actor.setLipSync(null, 0);
      actor.setGesture('idle');
    }

    if (this.choreography) {
      const placedIds = new Set<string>();
      for (const pose of this.choreography.actors) {
        const actor = this.scene.getUnitByCharacterId(pose.characterId);
        if (actor) {
          actor.setCutsceneTransform(new THREE.Vector3(...pose.position), pose.facingY);
          placedIds.add(actor.unitId);
        }
      }
      // Keep non-featured enemies cleanly stationed further east so they appear in background tension
      let bgIdx = 0;
      for (const actor of allUnits) {
        if (!placedIds.has(actor.unitId)) {
          actor.setCutsceneTransform(
            new THREE.Vector3(6.2 + bgIdx * 0.9, 0, -2.4 + bgIdx * 1.4),
            -Math.PI / 2,
          );
          bgIdx += 1;
        }
      }
    } else {
      // Fallback arced dialogue blocking for Stages 2-8
      const teamA = allUnits.filter((u) => u.team === 'teamA');
      const teamB = allUnits.filter((u) => u.team === 'teamB');
      teamA.forEach((u, i) => {
        u.setCutsceneTransform(new THREE.Vector3(-1.35 - i * 0.65, 0, -0.4 + i * 0.72), 1.25);
      });
      teamB.forEach((u, i) => {
        u.setCutsceneTransform(new THREE.Vector3(1.35 + i * 0.65, 0, -0.4 + i * 0.72), -1.25);
      });
    }
  }

  public applyBeat(line: DialogueLine, lineIndex: number): void {
    if (!this.isActive) return;

    // Clear previous speaker mouth
    if (this.activeSpeaker) {
      this.activeSpeaker.setLipSync(null, 0);
    }

    const beat =
      this.choreography?.beats[lineIndex] ??
      buildFallbackCutsceneBeat(lineIndex, line.speakerSide);

    // 1. Camera shot + smooth drift (REQ-CUT-005)
    this.scene.cameraRig.setCutsceneShot(
      new THREE.Vector3(...beat.cameraPos),
      new THREE.Vector3(...beat.cameraLook),
      beat.fov,
      new THREE.Vector3(...beat.drift),
      Boolean(beat.instantCut),
    );

    // 2. Speaker expression, gesture, and eye lookAt
    const speaker = this.scene.getUnitByCharacterId(line.speakerId) ?? null;
    this.activeSpeaker = speaker;
    if (speaker) {
      speaker.setExpression(beat.speakerExpression, 0.85);
      speaker.setGesture(beat.speakerGesture);
      const lookPos = this.resolveLookTarget(
        beat.speakerLookAtCharacterId,
        beat.speakerLookAtPoint,
      );
      speaker.setLookTarget(lookPos);
    }

    // 3. Listener reactions (REQ-CUT-003)
    for (const reaction of beat.listeners) {
      const listener = this.scene.getUnitByCharacterId(reaction.characterId);
      if (!listener) continue;
      listener.setExpression(reaction.expression, reaction.expressionWeight ?? 0.65);
      listener.setGesture(reaction.gesture);
      const lookPos = this.resolveLookTarget(
        reaction.lookAtCharacterId,
        reaction.lookAtPoint,
      );
      listener.setLookTarget(lookPos);
    }
  }

  public setSpeakerVowel(vowel: VrmVowelName | null): void {
    if (!this.isActive || !this.activeSpeaker) return;
    this.activeSpeaker.setLipSync(vowel, vowel ? 0.74 : 0);
  }

  public end(): void {
    if (!this.isActive) return;
    this.isActive = false;
    this.activeSpeaker = null;
    this.choreography = null;
    for (const actor of this.scene.getAllUnits()) {
      actor.restoreBattleHome();
    }
  }

  private resolveLookTarget(
    characterId?: string,
    point?: [number, number, number],
  ): THREE.Vector3 | null {
    if (point) return new THREE.Vector3(...point);
    if (characterId) {
      const target = this.scene.getUnitByCharacterId(characterId);
      if (target) return target.getHeadWorldPosition();
    }
    return null;
  }
}
