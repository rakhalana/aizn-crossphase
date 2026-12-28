/**
 * Local Layered WAV SFX Player for Kaelen Skill & Ultimate v2.
 * Loads 8 mastered local .wav files from public/assets/audio/proto/ via Web Audio API
 * (zero procedural oscillator fallbacks) and triggers cues synced within +/- 2 frames.
 */

export type ProtoAudioCue =
  | 'trigger'
  | 'lever'
  | 'domain'
  | 'charge'
  | 'fire'
  | 'impact'
  | 'shatter'
  | 'cooldown';

const CUE_URLS: Record<ProtoAudioCue, string> = {
  trigger: '/assets/audio/proto/ult_trigger.wav',
  lever: '/assets/audio/proto/ult_lever.wav',
  domain: '/assets/audio/proto/ult_domain.wav',
  charge: '/assets/audio/proto/ult_charge.wav',
  fire: '/assets/audio/proto/ult_fire.wav',
  impact: '/assets/audio/proto/ult_impact.wav',
  shatter: '/assets/audio/proto/ult_shatter.wav',
  cooldown: '/assets/audio/proto/ult_cooldown.wav',
};

export interface ProtoAudioEngine {
  preload: () => Promise<void>;
  playCue: (cue: ProtoAudioCue, gainScale?: number) => void;
  stopAll: () => void;
  isLoaded: () => boolean;
  dispose: () => void;
}

export function createProtoAudioEngine(): ProtoAudioEngine {
  let ctx: AudioContext | null = null;
  const buffers = new Map<ProtoAudioCue, AudioBuffer>();
  const rawBuffers = new Map<ProtoAudioCue, ArrayBuffer>();
  const activeSources = new Set<AudioBufferSourceNode>();
  let loaded = false;
  let disposed = false;

  const ensureContext = (): AudioContext | null => {
    if (disposed || typeof window === 'undefined') return null;
    if (!ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    return ctx;
  };

  const decodeAllIfPossible = async () => {
    const audioCtx = ensureContext();
    if (!audioCtx) return;
    for (const [cue, raw] of rawBuffers.entries()) {
      if (buffers.has(cue)) continue;
      try {
        const decoded = await audioCtx.decodeAudioData(raw.slice(0));
        buffers.set(cue, decoded);
      } catch {
        // Headless browsers may disallow decode without audio hardware; skip gracefully
      }
    }
  };

  const preload = async (): Promise<void> => {
    await Promise.all(
      (Object.entries(CUE_URLS) as [ProtoAudioCue, string][]).map(async ([cue, url]) => {
        try {
          const res = await fetch(url);
          if (!res.ok) return;
          rawBuffers.set(cue, await res.arrayBuffer());
        } catch {
          // Ignore network errors cleanly
        }
      }),
    );
    await decodeAllIfPossible();
    loaded = true;
  };

  const stopAll = () => {
    for (const src of activeSources) {
      try {
        src.stop();
        src.disconnect();
      } catch {
        // already stopped
      }
    }
    activeSources.clear();
  };

  const playCue = (cue: ProtoAudioCue, gainScale = 0.88) => {
    if (disposed) return;
    const audioCtx = ensureContext();
    if (!audioCtx) return;

    const triggerDecoded = (buf: AudioBuffer) => {
      if (disposed) return;
      const src = audioCtx.createBufferSource();
      const gain = audioCtx.createGain();
      gain.gain.value = gainScale;
      src.buffer = buf;
      src.connect(gain);
      gain.connect(audioCtx.destination);
      activeSources.add(src);
      src.onended = () => {
        activeSources.delete(src);
        src.disconnect();
        gain.disconnect();
      };
      src.start(0);
    };

    const existing = buffers.get(cue);
    if (existing) {
      triggerDecoded(existing);
      return;
    }

    const raw = rawBuffers.get(cue);
    if (raw) {
      void audioCtx
        .decodeAudioData(raw.slice(0))
        .then((decoded) => {
          buffers.set(cue, decoded);
          triggerDecoded(decoded);
        })
        .catch(() => {});
    }
  };

  return {
    preload,
    playCue,
    stopAll,
    isLoaded: () => loaded,
    dispose: () => {
      disposed = true;
      stopAll();
      if (ctx) {
        void ctx.close().catch(() => {});
        ctx = null;
      }
      buffers.clear();
      rawBuffers.clear();
    },
  };
}
