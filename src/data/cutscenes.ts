import type { CutsceneGesture, VrmExpressionName } from '../scene/AnimeActorUnit';

export type CutsceneShotKind =
  | 'establishing_wide'
  | 'two_shot'
  | 'ots_speaker'
  | 'closeup_emotion'
  | 'listener_reaction'
  | 'prop_insert';

export interface ActorBlockPose {
  characterId: string;
  position: [number, number, number];
  facingY: number;
}

export interface ListenerAction {
  characterId: string;
  expression: VrmExpressionName;
  expressionWeight?: number;
  gesture: CutsceneGesture;
  lookAtCharacterId?: string;
  lookAtPoint?: [number, number, number];
}

export interface CutsceneBeat {
  shot: CutsceneShotKind;
  cameraPos: [number, number, number];
  cameraLook: [number, number, number];
  fov: number;
  drift: [number, number, number];
  instantCut?: boolean;
  speakerExpression: VrmExpressionName;
  speakerGesture: CutsceneGesture;
  speakerLookAtCharacterId?: string;
  speakerLookAtPoint?: [number, number, number];
  listeners: ListenerAction[];
}

export interface CutsceneChoreography {
  stageNumber: number;
  phase: 'preBattle' | 'postBattle';
  actors: ActorBlockPose[];
  beats: CutsceneBeat[];
}

/**
 * Stage 1 Pre-Battle & Post-Battle living 3D cutscene choreography on C1 Axiom Calibration Yard.
 * Enforces REQ-CUT-001 (arced 1.2-2.5 m spacing, <= 35 deg turn), REQ-CUT-003 (listener reactions
 * >= 1 per 2 lines), and REQ-CUT-005 (180-degree camera axis on +Z hemisphere, smooth drift).
 */
const STAGE_1_PRE_ACTORS: ActorBlockPose[] = [
  { characterId: 'kaelen', position: [-1.32, 0, -0.32], facingY: 1.24 },
  { characterId: 'sera', position: [-2.12, 0, 0.78], facingY: 1.38 },
  { characterId: 'lyra', position: [1.32, 0, -0.24], facingY: -1.26 },
  { characterId: 'dante', position: [2.04, 0, 0.86], facingY: -1.42 },
];

export const CUTSCENE_CHOREOGRAPHIES: Record<string, CutsceneChoreography> = {
  '1:preBattle': {
    stageNumber: 1,
    phase: 'preBattle',
    actors: STAGE_1_PRE_ACTORS,
    beats: [
      {
        // Beat 0: Kaelen challenges Lyra & Dante across the calibration line
        shot: 'establishing_wide',
        cameraPos: [-0.25, 1.52, 3.85],
        cameraLook: [0.2, 1.32, -0.1],
        fov: 35,
        drift: [0.06, 0.004, -0.04],
        instantCut: true,
        speakerExpression: 'angry',
        speakerGesture: 'raise_weapon',
        speakerLookAtCharacterId: 'lyra',
        listeners: [
          {
            characterId: 'lyra',
            expression: 'surprised',
            expressionWeight: 0.65,
            gesture: 'hand_out',
            lookAtCharacterId: 'kaelen',
          },
          {
            characterId: 'dante',
            expression: 'relaxed',
            expressionWeight: 0.7,
            gesture: 'shift_weight',
            lookAtCharacterId: 'kaelen',
          },
          {
            characterId: 'sera',
            expression: 'angry',
            expressionWeight: 0.55,
            gesture: 'idle',
            lookAtCharacterId: 'dante',
          },
        ],
      },
      {
        // Beat 1: Sera cuts in with eager smirk (OTS from Rite side toward Axiom pair)
        shot: 'ots_speaker',
        cameraPos: [1.65, 1.54, 2.72],
        cameraLook: [-1.72, 1.38, 0.34],
        fov: 32,
        drift: [-0.04, 0.004, -0.03],
        speakerExpression: 'happy',
        speakerGesture: 'raise_weapon',
        speakerLookAtCharacterId: 'dante',
        listeners: [
          {
            characterId: 'kaelen',
            expression: 'neutral',
            gesture: 'glance',
            lookAtCharacterId: 'sera',
          },
          {
            characterId: 'dante',
            expression: 'happy',
            expressionWeight: 0.65,
            gesture: 'nod',
            lookAtCharacterId: 'sera',
          },
        ],
      },
      {
        // Beat 2: Dante counters with cool amusement (Two-shot on Lyra & Dante)
        shot: 'two_shot',
        cameraPos: [-0.85, 1.52, 2.95],
        cameraLook: [1.66, 1.4, 0.32],
        fov: 32,
        drift: [0.05, 0.0, -0.03],
        speakerExpression: 'happy',
        speakerGesture: 'hand_out',
        speakerLookAtCharacterId: 'sera',
        listeners: [
          {
            characterId: 'lyra',
            expression: 'sad',
            expressionWeight: 0.5,
            gesture: 'nod',
            lookAtCharacterId: 'kaelen',
          },
          {
            characterId: 'sera',
            expression: 'surprised',
            expressionWeight: 0.5,
            gesture: 'shift_weight',
            lookAtCharacterId: 'dante',
          },
        ],
      },
      {
        // Beat 3: Lyra warns about hijacked drones bleeding crimson salt (Close-up emotion)
        shot: 'closeup_emotion',
        cameraPos: [-0.28, 1.56, 1.52],
        cameraLook: [1.32, 1.48, -0.24],
        fov: 30,
        drift: [0.03, 0.006, 0.03],
        speakerExpression: 'surprised',
        speakerGesture: 'hand_out',
        speakerLookAtPoint: [4.6, 1.0, -0.4],
        listeners: [
          {
            characterId: 'kaelen',
            expression: 'surprised',
            expressionWeight: 0.7,
            gesture: 'glance',
            lookAtPoint: [4.6, 1.0, -0.4],
          },
          {
            characterId: 'sera',
            expression: 'angry',
            expressionWeight: 0.7,
            gesture: 'raise_weapon',
            lookAtPoint: [4.6, 1.0, -0.4],
          },
        ],
      },
      {
        // Beat 4: Kaelen calls the reluctant truce (Reaction / resolve medium shot)
        shot: 'listener_reaction',
        cameraPos: [0.42, 1.54, 3.18],
        cameraLook: [-0.65, 1.42, -0.24],
        fov: 33,
        drift: [-0.04, 0.005, -0.04],
        speakerExpression: 'angry',
        speakerGesture: 'nod',
        speakerLookAtCharacterId: 'lyra',
        listeners: [
          {
            characterId: 'lyra',
            expression: 'relaxed',
            expressionWeight: 0.65,
            gesture: 'nod',
            lookAtCharacterId: 'kaelen',
          },
          {
            characterId: 'dante',
            expression: 'happy',
            expressionWeight: 0.6,
            gesture: 'shift_weight',
            lookAtCharacterId: 'kaelen',
          },
        ],
      },
    ],
  },
  '1:postBattle': {
    stageNumber: 1,
    phase: 'postBattle',
    actors: STAGE_1_PRE_ACTORS,
    beats: [
      {
        shot: 'establishing_wide',
        cameraPos: [0.0, 1.68, 4.8],
        cameraLook: [0.0, 1.35, 0.0],
        fov: 36,
        drift: [-0.05, 0.005, -0.03],
        instantCut: true,
        speakerExpression: 'angry',
        speakerGesture: 'raise_weapon',
        speakerLookAtCharacterId: 'lyra',
        listeners: [
          {
            characterId: 'lyra',
            expression: 'surprised',
            expressionWeight: 0.6,
            gesture: 'hand_out',
            lookAtCharacterId: 'dante',
          },
          {
            characterId: 'kaelen',
            expression: 'angry',
            expressionWeight: 0.6,
            gesture: 'shift_weight',
            lookAtCharacterId: 'lyra',
          },
        ],
      },
      {
        shot: 'two_shot',
        cameraPos: [-0.75, 1.54, 2.9],
        cameraLook: [1.45, 1.42, 0.2],
        fov: 32,
        drift: [0.04, 0.0, -0.03],
        speakerExpression: 'relaxed',
        speakerGesture: 'hand_out',
        speakerLookAtCharacterId: 'kaelen',
        listeners: [
          {
            characterId: 'dante',
            expression: 'relaxed',
            expressionWeight: 0.6,
            gesture: 'nod',
            lookAtCharacterId: 'lyra',
          },
        ],
      },
      {
        shot: 'ots_speaker',
        cameraPos: [1.55, 1.54, 2.7],
        cameraLook: [-1.45, 1.42, -0.1],
        fov: 32,
        drift: [-0.04, 0.004, -0.02],
        speakerExpression: 'neutral',
        speakerGesture: 'nod',
        speakerLookAtCharacterId: 'lyra',
        listeners: [
          {
            characterId: 'sera',
            expression: 'happy',
            expressionWeight: 0.55,
            gesture: 'shift_weight',
            lookAtCharacterId: 'kaelen',
          },
        ],
      },
    ],
  },
};

export function getCutsceneChoreography(
  stageNumber: number | undefined,
  phase: 'preBattle' | 'postBattle',
): CutsceneChoreography | null {
  if (!stageNumber) return null;
  return CUTSCENE_CHOREOGRAPHIES[`${stageNumber}:${phase}`] ?? null;
}

/**
 * Generates a fallback dynamic cutscene beat on the +Z 180-degree hemisphere
 * for Stages 2-8 or speakers without custom handcrafted Stage 1 choreography.
 */
export function buildFallbackCutsceneBeat(
  lineIndex: number,
  speakerSide: 'left' | 'right',
): CutsceneBeat {
  const isLeft = speakerSide === 'left';
  if (lineIndex === 0) {
    return {
      shot: 'establishing_wide',
      cameraPos: [0.0, 1.72, 5.1],
      cameraLook: [0.0, 1.32, 0.0],
      fov: 36,
      drift: [0.05, 0.0, -0.04],
      instantCut: true,
      speakerExpression: 'neutral',
      speakerGesture: 'hand_out',
      listeners: [],
    };
  }
  return {
    shot: lineIndex % 2 === 1 ? 'ots_speaker' : 'two_shot',
    cameraPos: [isLeft ? 1.45 : -1.45, 1.55, 3.05],
    cameraLook: [isLeft ? -1.4 : 1.4, 1.42, 0.0],
    fov: 33,
    drift: [isLeft ? -0.04 : 0.04, 0.004, -0.02],
    speakerExpression: lineIndex % 3 === 0 ? 'angry' : 'relaxed',
    speakerGesture: lineIndex % 2 === 0 ? 'nod' : 'hand_out',
    listeners: [],
  };
}
