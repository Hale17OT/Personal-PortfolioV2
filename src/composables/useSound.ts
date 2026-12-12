import { ref } from 'vue';

const soundEnabled = ref(true); // Default to enabled so sound is ready on user gesture
const volume = ref(0.75);
const isMuted = ref(false);

const MIN_EXP_VALUE = 0.0001;
const NOISE_BUFFER_SECONDS = 1.0;

let audioCtx: AudioContext | null = null;
let masterGain: GainNode | null = null;
let crtOsc: OscillatorNode | null = null;
let crtGain: GainNode | null = null;

interface ActiveVoiceRecord {
  ctx: AudioContext;
  abort: () => void;
}

const activeVoiceRecords = new Set<ActiveVoiceRecord>();
const chimeVoiceRecords = new Set<ActiveVoiceRecord>();
const quillVoiceRecords = new Set<ActiveVoiceRecord>();

let pendingResumeCtx: AudioContext | null = null;
let pendingResumePromise: Promise<void> | null = null;
let pendingResumeAction: (() => void) | null = null;

const noiseBufferCache = new WeakMap<AudioContext, AudioBuffer>();

function clampFinite(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clampAudioTime(ctx: BaseAudioContext, time: number): number {
  const now = Number.isFinite(ctx.currentTime) && ctx.currentTime >= 0 ? ctx.currentTime : 0;
  if (!Number.isFinite(time)) return now;
  return Math.max(now, time);
}

function clampExpValue(value: number): number {
  if (!Number.isFinite(value)) return MIN_EXP_VALUE;
  return Math.max(MIN_EXP_VALUE, value);
}

function safeSetValueAtTime(
  param: AudioParam,
  value: number,
  ctx: BaseAudioContext,
  time: number
): void {
  param.setValueAtTime(clampFinite(value, MIN_EXP_VALUE), clampAudioTime(ctx, time));
}

function safeLinearRampToValueAtTime(
  param: AudioParam,
  value: number,
  ctx: BaseAudioContext,
  time: number
): void {
  param.linearRampToValueAtTime(clampFinite(value, 0), clampAudioTime(ctx, time));
}

function safeExpRampToValueAtTime(
  param: AudioParam,
  value: number,
  ctx: BaseAudioContext,
  time: number
): void {
  param.exponentialRampToValueAtTime(clampExpValue(value), clampAudioTime(ctx, time));
}

function resolveTargetMasterGain(): number {
  if (
    isMuted.value ||
    !soundEnabled.value ||
    !Number.isFinite(volume.value) ||
    volume.value <= 0
  ) {
    return 0;
  }
  return Math.max(0, Math.min(1, volume.value));
}

function canEmitSound(): boolean {
  if (typeof window === 'undefined') return false;
  if (!soundEnabled.value || isMuted.value) return false;
  if (!Number.isFinite(volume.value) || volume.value <= 0) return false;
  return true;
}

function safeDisconnect(node: AudioNode | null | undefined): void {
  if (!node) return;
  try {
    node.disconnect();
  } catch {
    // Ignore already-disconnected node cleanup errors
  }
}

function safeStopSource(source: AudioScheduledSourceNode | null | undefined): void {
  if (!source) return;
  try {
    source.stop();
  } catch {
    // Ignore unstarted or already-stopped source errors
  }
}

function flushVoicesForNonRunningContexts(forceCtx?: AudioContext | null): void {
  for (const record of Array.from(activeVoiceRecords)) {
    const state = record.ctx.state as string;
    if (record.ctx === forceCtx || state !== 'running') {
      record.abort();
    }
  }
}

function ensureAudioContext(): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === 'undefined') return null;
  if (audioCtx && (audioCtx.state as string) === 'closed') {
    const closedCtx = audioCtx;
    const closedMaster = masterGain;
    audioCtx = null;
    masterGain = null;
    crtOsc = null;
    crtGain = null;
    if (pendingResumeCtx === closedCtx) {
      pendingResumeCtx = null;
      pendingResumePromise = null;
      pendingResumeAction = null;
    }
    flushVoicesForNonRunningContexts(closedCtx);
    safeDisconnect(closedMaster);
  }
  if (!audioCtx || !masterGain) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    let createdCtx: AudioContext | null = null;
    let createdMaster: GainNode | null = null;
    try {
      createdCtx = new AudioContextClass();
      createdMaster = createdCtx.createGain();
      safeSetValueAtTime(
        createdMaster.gain,
        resolveTargetMasterGain(),
        createdCtx,
        createdCtx.currentTime
      );
      createdMaster.connect(createdCtx.destination);
      if (typeof createdCtx.addEventListener === 'function') {
        const boundCtx = createdCtx;
        createdCtx.addEventListener('statechange', () => {
          if ((boundCtx.state as string) !== 'running') {
            flushVoicesForNonRunningContexts(boundCtx);
          }
        });
      }
      audioCtx = createdCtx;
      masterGain = createdMaster;
    } catch {
      safeDisconnect(createdMaster);
      audioCtx = null;
      masterGain = null;
      return null;
    }
  }
  return { ctx: audioCtx, master: masterGain };
}

function withRunningAudio(playFn: (ctx: AudioContext, master: GainNode) => void): void {
  if (!canEmitSound()) return;
  const ready = ensureAudioContext();
  if (!ready) return;
  const { ctx, master } = ready;
  const state = ctx.state as string;

  if (state === 'running') {
    flushVoicesForNonRunningContexts();
    playFn(ctx, master);
    return;
  }

  // Never allocate nodes on 'closed' or 'interrupted' contexts; on 'suspended', coalesce resume
  if (state !== 'suspended') {
    flushVoicesForNonRunningContexts(ctx);
    return;
  }

  pendingResumeAction = () => {
    if (
      canEmitSound() &&
      audioCtx === ctx &&
      masterGain === master &&
      (ctx.state as string) === 'running'
    ) {
      flushVoicesForNonRunningContexts();
      playFn(ctx, master);
    }
  };

  if (pendingResumePromise && pendingResumeCtx === ctx) {
    return;
  }

  try {
    const resumeResult = ctx.resume();
    if (resumeResult && typeof resumeResult.then === 'function') {
      pendingResumeCtx = ctx;
      const trackedPromise = resumeResult.then(
        () => {
          if (pendingResumePromise === trackedPromise) {
            pendingResumeCtx = null;
            pendingResumePromise = null;
          }
          const action = pendingResumeAction;
          pendingResumeAction = null;
          if (action) {
            try {
              action();
            } catch {
              // Ignore post-resume playback errors
            }
          }
        },
        () => {
          if (pendingResumePromise === trackedPromise) {
            pendingResumeCtx = null;
            pendingResumePromise = null;
          }
          pendingResumeAction = null;
        }
      );
      pendingResumePromise = trackedPromise;
    }
  } catch {
    pendingResumeCtx = null;
    pendingResumePromise = null;
    pendingResumeAction = null;
  }
}

function updateMasterGain(): void {
  if (!audioCtx || !masterGain) return;
  if ((audioCtx.state as string) === 'closed') {
    flushVoicesForNonRunningContexts(audioCtx);
    return;
  }
  const targetGain = resolveTargetMasterGain();
  const now = clampAudioTime(audioCtx, audioCtx.currentTime);
  masterGain.gain.cancelScheduledValues(now);
  safeSetValueAtTime(masterGain.gain, clampFinite(masterGain.gain.value, targetGain), audioCtx, now);
  safeLinearRampToValueAtTime(masterGain.gain, targetGain, audioCtx, now + 0.05);
}

function getCachedNoiseBuffer(ctx: AudioContext): AudioBuffer {
  const existing = noiseBufferCache.get(ctx);
  if (existing) return existing;

  const sampleRate = Math.max(8000, Math.floor(clampFinite(ctx.sampleRate, 44100)));
  const frameCount = Math.max(1, Math.floor(sampleRate * NOISE_BUFFER_SECONDS));
  const buffer = ctx.createBuffer(1, frameCount, sampleRate);
  const channel = buffer.getChannelData(0);

  let prev = 0;
  for (let i = 0; i < frameCount; i++) {
    const white = Math.random() * 2 - 1;
    prev = 0.74 * white + 0.26 * prev;
    channel[i] = Math.max(-1, Math.min(1, prev));
  }

  noiseBufferCache.set(ctx, buffer);
  return buffer;
}

interface ManagedVoiceScope {
  createGain: () => GainNode;
  createBiquadFilter: () => BiquadFilterNode;
  createOscillator: () => OscillatorNode;
  createBufferSource: () => AudioBufferSourceNode;
  scheduleOscillator: (
    osc: OscillatorNode,
    startTime: number,
    stopTime: number,
    branchNodes: AudioNode[]
  ) => void;
  scheduleBufferSource: (
    source: AudioBufferSourceNode,
    startTime: number,
    stopTime: number,
    branchNodes: AudioNode[],
    bufferOffset?: number
  ) => void;
}

function runManagedVoice(
  ctx: AudioContext,
  buildFn: (scope: ManagedVoiceScope) => AudioNode[],
  voiceBucket?: Set<ActiveVoiceRecord>
): void {
  flushVoicesForNonRunningContexts();
  if ((ctx.state as string) !== 'running') return;

  const allocatedNodes: AudioNode[] = [];
  const startedSources: AudioScheduledSourceNode[] = [];
  let sharedNodes: AudioNode[] = [];
  let pendingSources = 0;
  let building = true;
  let finalized = false;

  const record: ActiveVoiceRecord = {
    ctx,
    abort: () => {
      if (finalized) return;
      finalized = true;
      activeVoiceRecords.delete(record);
      voiceBucket?.delete(record);
      for (const src of startedSources) {
        src.onended = null;
        safeStopSource(src);
      }
      for (const node of allocatedNodes) {
        safeDisconnect(node);
      }
    },
  };

  const finalizeSharedIfComplete = () => {
    if (building || finalized || pendingSources > 0) return;
    finalized = true;
    activeVoiceRecords.delete(record);
    voiceBucket?.delete(record);
    for (const node of sharedNodes) {
      safeDisconnect(node);
    }
  };

  const own = <T extends AudioNode>(node: T): T => {
    allocatedNodes.push(node);
    return node;
  };

  const scheduleSource = (
    source: OscillatorNode | AudioBufferSourceNode,
    startTime: number,
    stopTime: number,
    branchNodes: AudioNode[],
    startFn: (safeStart: number) => void
  ) => {
    const safeStart = clampAudioTime(ctx, startTime);
    const safeStop = Math.max(safeStart + 0.005, clampAudioTime(ctx, stopTime));
    let branchSettled = false;
    pendingSources += 1;

    source.onended = () => {
      if (branchSettled || finalized) return;
      branchSettled = true;
      safeDisconnect(source);
      for (const branchNode of branchNodes) {
        safeDisconnect(branchNode);
      }
      pendingSources = Math.max(0, pendingSources - 1);
      finalizeSharedIfComplete();
    };

    startFn(safeStart);
    startedSources.push(source);
    source.stop(safeStop);
  };

  activeVoiceRecords.add(record);
  voiceBucket?.add(record);

  try {
    sharedNodes = buildFn({
      createGain: () => own(ctx.createGain()),
      createBiquadFilter: () => own(ctx.createBiquadFilter()),
      createOscillator: () => own(ctx.createOscillator()),
      createBufferSource: () => own(ctx.createBufferSource()),
      scheduleOscillator(osc, startTime, stopTime, branchNodes) {
        scheduleSource(osc, startTime, stopTime, branchNodes, (safeStart) => {
          osc.start(safeStart);
        });
      },
      scheduleBufferSource(source, startTime, stopTime, branchNodes, bufferOffset = 0) {
        scheduleSource(source, startTime, stopTime, branchNodes, (safeStart) => {
          const safeOffset =
            Number.isFinite(bufferOffset) && bufferOffset >= 0
              ? Math.min(NOISE_BUFFER_SECONDS * 0.5, bufferOffset)
              : 0;
          source.start(safeStart, safeOffset);
        });
      },
    });
    building = false;
    if (pendingSources === 0 || (ctx.state as string) !== 'running') {
      record.abort();
    } else {
      finalizeSharedIfComplete();
    }
  } catch {
    record.abort();
  }
}

/**
 * Crystalline harmonic bell/chime (~0.42s) for relic hover and rune highlights.
 * Synthesizes fundamental + fifth + inharmonic shimmer partials through masterGain.
 */
export function playArcaneChime(): void {
  withRunningAudio((ctx, master) => {
    flushVoicesForNonRunningContexts();
    const polyphonyScale = 1 / Math.sqrt(1 + chimeVoiceRecords.size * 0.65);

    runManagedVoice(
      ctx,
      (scope) => {
        const t = clampAudioTime(ctx, ctx.currentTime);
        const voiceBus = scope.createGain();
        const polishFilter = scope.createBiquadFilter();
        polishFilter.type = 'lowpass';
        safeSetValueAtTime(polishFilter.frequency, 6800, ctx, t);
        safeSetValueAtTime(polishFilter.Q, 0.85, ctx, t);

        safeSetValueAtTime(voiceBus.gain, 0.16 * polyphonyScale, ctx, t);
        polishFilter.connect(voiceBus);
        voiceBus.connect(master);

        const detuneJitter = (Math.random() - 0.5) * 12;
        const partials: Array<{
          type: OscillatorType;
          freq: number;
          peak: number;
          attack: number;
          duration: number;
        }> = [
          { type: 'sine', freq: 1046.5, peak: 0.56, attack: 0.006, duration: 0.42 },
          { type: 'triangle', freq: 1567.98, peak: 0.28, attack: 0.005, duration: 0.34 },
          { type: 'sine', freq: 2888.3, peak: 0.16, attack: 0.004, duration: 0.24 },
        ];

        for (const partial of partials) {
          const osc = scope.createOscillator();
          const partialGain = scope.createGain();
          osc.type = partial.type;
          safeSetValueAtTime(osc.frequency, partial.freq, ctx, t);
          safeSetValueAtTime(osc.detune, detuneJitter, ctx, t);

          safeSetValueAtTime(partialGain.gain, MIN_EXP_VALUE, ctx, t);
          safeLinearRampToValueAtTime(partialGain.gain, partial.peak, ctx, t + partial.attack);
          safeExpRampToValueAtTime(partialGain.gain, MIN_EXP_VALUE, ctx, t + partial.duration);

          osc.connect(partialGain);
          partialGain.connect(polishFilter);
          scope.scheduleOscillator(osc, t, t + partial.duration, [partialGain]);
        }

        return [polishFilter, voiceBus];
      },
      chimeVoiceRecords
    );
  });
}

/**
 * Warm telekinetic low-mid resonant hum/swell (~0.60s) when levitating a relic.
 * Detuned triangle/sine pair + sub-octave swept through a resonant lowpass filter.
 */
export function playLevitationHum(): void {
  withRunningAudio((ctx, master) => {
    runManagedVoice(ctx, (scope) => {
      const t = clampAudioTime(ctx, ctx.currentTime);
      const duration = 0.6;

      const filter = scope.createBiquadFilter();
      filter.type = 'lowpass';
      safeSetValueAtTime(filter.frequency, 210, ctx, t);
      safeExpRampToValueAtTime(filter.frequency, 640, ctx, t + 0.26);
      safeExpRampToValueAtTime(filter.frequency, 250, ctx, t + duration);
      safeSetValueAtTime(filter.Q, 3.1, ctx, t);

      const voiceBus = scope.createGain();
      safeSetValueAtTime(voiceBus.gain, MIN_EXP_VALUE, ctx, t);
      safeLinearRampToValueAtTime(voiceBus.gain, 0.21, ctx, t + 0.18);
      safeExpRampToValueAtTime(voiceBus.gain, MIN_EXP_VALUE, ctx, t + duration);

      filter.connect(voiceBus);
      voiceBus.connect(master);

      const layers: Array<{
        type: OscillatorType;
        startFreq: number;
        endFreq: number;
        detune: number;
        level: number;
      }> = [
        { type: 'triangle', startFreq: 146.83, endFreq: 164.81, detune: -7, level: 0.46 },
        { type: 'sine', startFreq: 147.5, endFreq: 165.5, detune: 7, level: 0.46 },
        { type: 'sine', startFreq: 73.42, endFreq: 82.41, detune: 0, level: 0.32 },
      ];

      for (const layer of layers) {
        const osc = scope.createOscillator();
        const layerGain = scope.createGain();
        osc.type = layer.type;
        safeSetValueAtTime(osc.frequency, layer.startFreq, ctx, t);
        safeExpRampToValueAtTime(osc.frequency, layer.endFreq, ctx, t + duration);
        safeSetValueAtTime(osc.detune, layer.detune, ctx, t);
        safeSetValueAtTime(layerGain.gain, layer.level, ctx, t);

        osc.connect(layerGain);
        layerGain.connect(filter);
        scope.scheduleOscillator(osc, t, t + duration, [layerGain]);
      }

      return [filter, voiceBus];
    });
  });
}

/**
 * Tactile aged-parchment unrolling slide & wooden roller settle (~0.38s).
 * Shaped cached noise swept through highpass/bandpass filters + soft wooden thud.
 */
export function playScrollUnfurl(): void {
  withRunningAudio((ctx, master) => {
    runManagedVoice(ctx, (scope) => {
      const cachedNoise = getCachedNoiseBuffer(ctx);
      const t = clampAudioTime(ctx, ctx.currentTime);
      const voiceBus = scope.createGain();
      safeSetValueAtTime(voiceBus.gain, 0.28, ctx, t);
      voiceBus.connect(master);

      // 1) Aged vellum unrolling slide (0.00s -> 0.34s)
      const slideDuration = 0.34;
      const parchmentSource = scope.createBufferSource();
      parchmentSource.buffer = cachedNoise;
      parchmentSource.loop = true;

      const highpass = scope.createBiquadFilter();
      highpass.type = 'highpass';
      safeSetValueAtTime(highpass.frequency, 320, ctx, t);

      const bandpass = scope.createBiquadFilter();
      bandpass.type = 'bandpass';
      safeSetValueAtTime(bandpass.frequency, 920, ctx, t);
      safeExpRampToValueAtTime(bandpass.frequency, 2650, ctx, t + 0.16);
      safeExpRampToValueAtTime(bandpass.frequency, 1320, ctx, t + slideDuration);
      safeSetValueAtTime(bandpass.Q, 1.65, ctx, t);

      const slideGain = scope.createGain();
      safeSetValueAtTime(slideGain.gain, MIN_EXP_VALUE, ctx, t);
      safeLinearRampToValueAtTime(slideGain.gain, 0.42, ctx, t + 0.05);
      safeLinearRampToValueAtTime(slideGain.gain, 0.25, ctx, t + 0.2);
      safeExpRampToValueAtTime(slideGain.gain, MIN_EXP_VALUE, ctx, t + slideDuration);

      parchmentSource.connect(highpass);
      highpass.connect(bandpass);
      bandpass.connect(slideGain);
      slideGain.connect(voiceBus);

      scope.scheduleBufferSource(
        parchmentSource,
        t,
        t + slideDuration,
        [highpass, bandpass, slideGain],
        Math.random() * 0.35
      );

      // 2) Turned wood/brass scroll rod settle knock (0.24s -> 0.38s)
      const thudStart = t + 0.24;
      const thudEnd = t + 0.38;
      const woodOsc = scope.createOscillator();
      woodOsc.type = 'triangle';
      safeSetValueAtTime(woodOsc.frequency, 148, ctx, thudStart);
      safeExpRampToValueAtTime(woodOsc.frequency, 58, ctx, thudEnd);

      const woodFilter = scope.createBiquadFilter();
      woodFilter.type = 'lowpass';
      safeSetValueAtTime(woodFilter.frequency, 420, ctx, thudStart);

      const woodGain = scope.createGain();
      safeSetValueAtTime(woodGain.gain, MIN_EXP_VALUE, ctx, thudStart);
      safeLinearRampToValueAtTime(woodGain.gain, 0.34, ctx, thudStart + 0.012);
      safeExpRampToValueAtTime(woodGain.gain, MIN_EXP_VALUE, ctx, thudEnd);

      woodOsc.connect(woodFilter);
      woodFilter.connect(woodGain);
      woodGain.connect(voiceBus);

      scope.scheduleOscillator(woodOsc, thudStart, thudEnd, [woodFilter, woodGain]);

      return [voiceBus];
    });
  });
}

/**
 * Crisp feather-nib-on-parchment calligraphy scratch (~0.16s).
 * Two micro-strokes of highpass/bandpass-filtered cached noise with polyphony headroom scaling.
 */
export function playQuillScratch(): void {
  withRunningAudio((ctx, master) => {
    flushVoicesForNonRunningContexts();
    const polyphonyScale = 1 / Math.sqrt(1 + quillVoiceRecords.size * 0.85);

    runManagedVoice(
      ctx,
      (scope) => {
        const cachedNoise = getCachedNoiseBuffer(ctx);
        const t = clampAudioTime(ctx, ctx.currentTime);
        const highpass = scope.createBiquadFilter();
        highpass.type = 'highpass';
        safeSetValueAtTime(highpass.frequency, 1850, ctx, t);

        const voiceBus = scope.createGain();
        safeSetValueAtTime(voiceBus.gain, 0.15 * polyphonyScale, ctx, t);

        highpass.connect(voiceBus);
        voiceBus.connect(master);

        const pitchScale = 0.94 + Math.random() * 0.12;

        const strokes: Array<{
          offset: number;
          duration: number;
          startFreq: number;
          endFreq: number;
          q: number;
          peak: number;
          bufferOffset: number;
        }> = [
          {
            offset: 0,
            duration: 0.085,
            startFreq: 3350 * pitchScale,
            endFreq: 4850 * pitchScale,
            q: 2.8,
            peak: 0.46,
            bufferOffset: Math.random() * 0.4,
          },
          {
            offset: 0.075,
            duration: 0.085,
            startFreq: 5150 * pitchScale,
            endFreq: 3750 * pitchScale,
            q: 3.3,
            peak: 0.32,
            bufferOffset: Math.random() * 0.4,
          },
        ];

        for (const stroke of strokes) {
          const strokeStart = t + stroke.offset;
          const strokeEnd = strokeStart + stroke.duration;

          const source = scope.createBufferSource();
          source.buffer = cachedNoise;
          source.loop = true;

          const nibBand = scope.createBiquadFilter();
          nibBand.type = 'bandpass';
          safeSetValueAtTime(nibBand.frequency, stroke.startFreq, ctx, strokeStart);
          safeExpRampToValueAtTime(nibBand.frequency, stroke.endFreq, ctx, strokeEnd);
          safeSetValueAtTime(nibBand.Q, stroke.q, ctx, strokeStart);

          const strokeGain = scope.createGain();
          safeSetValueAtTime(strokeGain.gain, MIN_EXP_VALUE, ctx, strokeStart);
          safeLinearRampToValueAtTime(strokeGain.gain, stroke.peak, ctx, strokeStart + 0.012);
          safeExpRampToValueAtTime(strokeGain.gain, MIN_EXP_VALUE, ctx, strokeEnd);

          source.connect(nibBand);
          nibBand.connect(strokeGain);
          strokeGain.connect(highpass);

          scope.scheduleBufferSource(
            source,
            strokeStart,
            strokeEnd,
            [nibBand, strokeGain],
            stroke.bufferOffset
          );
        }

        return [highpass, voiceBus];
      },
      quillVoiceRecords
    );
  });
}

/**
 * Deep resonant liquid scrying bubble/bloop + subtle arcane shimmer (~0.55s).
 * Staggered upward pitch-swept sine bubbles through a resonant filter + harmonic shimmer.
 */
export function playCauldronBubble(): void {
  withRunningAudio((ctx, master) => {
    runManagedVoice(ctx, (scope) => {
      const t = clampAudioTime(ctx, ctx.currentTime);
      const voiceBus = scope.createGain();
      safeSetValueAtTime(voiceBus.gain, 0.24, ctx, t);

      const liquidFilter = scope.createBiquadFilter();
      liquidFilter.type = 'lowpass';
      safeSetValueAtTime(liquidFilter.frequency, 980, ctx, t);
      safeSetValueAtTime(liquidFilter.Q, 4.1, ctx, t);

      liquidFilter.connect(voiceBus);
      voiceBus.connect(master);

      const bubbles: Array<{
        delay: number;
        duration: number;
        startFreq: number;
        endFreq: number;
        peak: number;
      }> = [
        { delay: 0.0, duration: 0.19, startFreq: 92, endFreq: 265, peak: 0.52 },
        { delay: 0.13, duration: 0.21, startFreq: 128, endFreq: 392, peak: 0.44 },
        { delay: 0.27, duration: 0.22, startFreq: 175, endFreq: 525, peak: 0.34 },
      ];

      for (const bubble of bubbles) {
        const bStart = t + bubble.delay;
        const bEnd = bStart + bubble.duration;

        const osc = scope.createOscillator();
        osc.type = 'sine';
        safeSetValueAtTime(osc.frequency, bubble.startFreq, ctx, bStart);
        safeExpRampToValueAtTime(osc.frequency, bubble.endFreq, ctx, bEnd);

        const bGain = scope.createGain();
        safeSetValueAtTime(bGain.gain, MIN_EXP_VALUE, ctx, bStart);
        safeLinearRampToValueAtTime(bGain.gain, bubble.peak, ctx, bStart + 0.018);
        safeExpRampToValueAtTime(bGain.gain, MIN_EXP_VALUE, ctx, bEnd);

        osc.connect(bGain);
        bGain.connect(liquidFilter);
        scope.scheduleOscillator(osc, bStart, bEnd, [bGain]);
      }

      // Subtle scrying surface shimmer (0.10s -> 0.55s)
      const shimmerStart = t + 0.1;
      const shimmerEnd = t + 0.55;
      const shimmerOsc = scope.createOscillator();
      shimmerOsc.type = 'triangle';
      safeSetValueAtTime(shimmerOsc.frequency, 783.99, ctx, shimmerStart);
      safeExpRampToValueAtTime(shimmerOsc.frequency, 880, ctx, shimmerEnd);

      const shimmerFilter = scope.createBiquadFilter();
      shimmerFilter.type = 'bandpass';
      safeSetValueAtTime(shimmerFilter.frequency, 1120, ctx, shimmerStart);
      safeSetValueAtTime(shimmerFilter.Q, 2.0, ctx, shimmerStart);

      const shimmerGain = scope.createGain();
      safeSetValueAtTime(shimmerGain.gain, MIN_EXP_VALUE, ctx, shimmerStart);
      safeLinearRampToValueAtTime(shimmerGain.gain, 0.11, ctx, t + 0.26);
      safeExpRampToValueAtTime(shimmerGain.gain, MIN_EXP_VALUE, ctx, shimmerEnd);

      shimmerOsc.connect(shimmerFilter);
      shimmerFilter.connect(shimmerGain);
      shimmerGain.connect(voiceBus);
      scope.scheduleOscillator(shimmerOsc, shimmerStart, shimmerEnd, [shimmerFilter, shimmerGain]);

      return [liquidFilter, voiceBus];
    });
  });
}

export function useSound() {
  const toggleSound = () => {
    soundEnabled.value = !soundEnabled.value;
    updateMasterGain();
    if (soundEnabled.value && !isMuted.value) {
      playMechanicalClick();
    } else {
      stopCrtHum();
    }
  };

  const toggleMute = () => {
    isMuted.value = !isMuted.value;
    updateMasterGain();
    if (!isMuted.value) {
      playMechanicalClick();
    }
  };

  const volumeUp = () => {
    volume.value = Math.min(1.0, +(volume.value + 0.1).toFixed(2));
    if (isMuted.value) isMuted.value = false;
    updateMasterGain();
    playDialClick();
  };

  const volumeDown = () => {
    volume.value = Math.max(0.0, +(volume.value - 0.1).toFixed(2));
    updateMasterGain();
    playDialClick();
  };

  const setVolume = (val: number) => {
    volume.value = Math.max(0, Math.min(1, clampFinite(val, volume.value)));
    updateMasterGain();
  };

  // Heavy vintage mechanical switch click
  const playMechanicalClick = () => {
    withRunningAudio((ctx, master) => {
      runManagedVoice(ctx, (scope) => {
        const t = clampAudioTime(ctx, ctx.currentTime);

        // Transient click pulse
        const osc = scope.createOscillator();
        const gain = scope.createGain();
        osc.type = 'triangle';
        safeSetValueAtTime(osc.frequency, 140, ctx, t);
        safeExpRampToValueAtTime(osc.frequency, 32, ctx, t + 0.04);

        safeSetValueAtTime(gain.gain, 0.35, ctx, t);
        safeExpRampToValueAtTime(gain.gain, 0.001, ctx, t + 0.04);

        osc.connect(gain);
        gain.connect(master);
        scope.scheduleOscillator(osc, t, t + 0.04, [gain]);

        // Noise click
        const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * 0.02));
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.2));
        }
        const noise = scope.createBufferSource();
        noise.buffer = buffer;
        const noiseFilter = scope.createBiquadFilter();
        noiseFilter.type = 'bandpass';
        safeSetValueAtTime(noiseFilter.frequency, 2400, ctx, t);
        safeSetValueAtTime(noiseFilter.Q, 3, ctx, t);

        const noiseGain = scope.createGain();
        safeSetValueAtTime(noiseGain.gain, 0.25, ctx, t);
        safeExpRampToValueAtTime(noiseGain.gain, 0.001, ctx, t + 0.02);

        noise.connect(noiseFilter);
        noiseFilter.connect(noiseGain);
        noiseGain.connect(master);
        scope.scheduleBufferSource(noise, t, t + 0.02, [noiseFilter, noiseGain], 0);
        return [];
      });
    });
  };

  // Authentic vintage CRT flyback & power-up whine
  const playCrtStartup = () => {
    withRunningAudio((ctx, master) => {
      runManagedVoice(ctx, (scope) => {
        const t = clampAudioTime(ctx, ctx.currentTime);

        // Power thump
        const sub = scope.createOscillator();
        const subGain = scope.createGain();
        sub.type = 'sine';
        safeSetValueAtTime(sub.frequency, 85, ctx, t);
        safeExpRampToValueAtTime(sub.frequency, 45, ctx, t + 0.15);

        safeSetValueAtTime(subGain.gain, 0.4, ctx, t);
        safeExpRampToValueAtTime(subGain.gain, 0.001, ctx, t + 0.18);

        sub.connect(subGain);
        subGain.connect(master);
        scope.scheduleOscillator(sub, t, t + 0.18, [subGain]);
        return [];
      });

      // 15.7kHz CRT flyback pitch & 60Hz hum
      startCrtHum();
    });
  };

  const startCrtHum = () => {
    withRunningAudio((ctx, master) => {
      if (crtOsc) return;
      let createdOsc: OscillatorNode | null = null;
      let createdGain: GainNode | null = null;
      try {
        const t = clampAudioTime(ctx, ctx.currentTime);
        createdOsc = ctx.createOscillator();
        createdGain = ctx.createGain();

        // CRT harmonic tone
        createdOsc.type = 'triangle';
        safeSetValueAtTime(createdOsc.frequency, 60, ctx, t); // 60Hz mains hum

        safeSetValueAtTime(createdGain.gain, 0.001, ctx, t);
        safeLinearRampToValueAtTime(createdGain.gain, 0.025, ctx, t + 1.2);

        createdOsc.connect(createdGain);
        createdGain.connect(master);

        createdOsc.start(t);
        crtOsc = createdOsc;
        crtGain = createdGain;
      } catch {
        safeStopSource(createdOsc);
        safeDisconnect(createdOsc);
        safeDisconnect(createdGain);
      }
    });
  };

  const stopCrtHum = () => {
    if (crtGain && audioCtx) {
      try {
        const now = clampAudioTime(audioCtx, audioCtx.currentTime);
        safeLinearRampToValueAtTime(crtGain.gain, MIN_EXP_VALUE, audioCtx, now + 0.3);
        const oscToStop = crtOsc;
        const gainToDisconnect = crtGain;
        setTimeout(() => {
          if (oscToStop) {
            safeStopSource(oscToStop);
            safeDisconnect(oscToStop);
            if (crtOsc === oscToStop) {
              crtOsc = null;
            }
          }
          safeDisconnect(gainToDisconnect);
          if (crtGain === gainToDisconnect) {
            crtGain = null;
          }
        }, 320);
      } catch {}
    }
  };

  // Radio static noise burst for channel tuning
  const playStaticBurst = (duration = 0.18) => {
    withRunningAudio((ctx, master) => {
      runManagedVoice(ctx, (scope) => {
        const safeDuration = Math.max(0.01, clampFinite(duration, 0.18));
        const t = clampAudioTime(ctx, ctx.currentTime);

        const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * safeDuration));
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
          data[i] = (Math.random() * 2 - 1) * (0.8 + Math.random() * 0.4);
        }
        const noise = scope.createBufferSource();
        noise.buffer = buffer;

        const filter = scope.createBiquadFilter();
        filter.type = 'bandpass';
        safeSetValueAtTime(filter.frequency, 1800, ctx, t);
        safeSetValueAtTime(filter.Q, 1.2, ctx, t);

        const gain = scope.createGain();
        safeSetValueAtTime(gain.gain, 0.22, ctx, t);
        safeExpRampToValueAtTime(gain.gain, 0.001, ctx, t + safeDuration);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        scope.scheduleBufferSource(noise, t, t + safeDuration, [filter, gain], 0);
        return [];
      });
    });
  };

  // Dial knob click / channel change ratcheting
  const playDialClick = () => {
    withRunningAudio((ctx, master) => {
      runManagedVoice(ctx, (scope) => {
        const t = clampAudioTime(ctx, ctx.currentTime);

        const osc = scope.createOscillator();
        const gain = scope.createGain();
        osc.type = 'sine';
        safeSetValueAtTime(osc.frequency, 800, ctx, t);
        safeExpRampToValueAtTime(osc.frequency, 240, ctx, t + 0.03);

        safeSetValueAtTime(gain.gain, 0.2, ctx, t);
        safeExpRampToValueAtTime(gain.gain, 0.001, ctx, t + 0.03);

        osc.connect(gain);
        gain.connect(master);
        scope.scheduleOscillator(osc, t, t + 0.03, [gain]);
        return [];
      });
    });
  };

  const playClick = () => {
    playDialClick();
  };

  const previewProject = (_projectId: string) => {
    playStaticBurst(0.08);
  };

  const stopPreview = () => {};

  return {
    soundEnabled,
    volume,
    isMuted,
    toggleSound,
    toggleMute,
    volumeUp,
    volumeDown,
    setVolume,
    playClick,
    previewProject,
    stopPreview,
    playMechanicalClick,
    playCrtStartup,
    playStaticBurst,
    playDialClick,
    startCrtHum,
    stopCrtHum,
    playArcaneChime,
    playLevitationHum,
    playScrollUnfurl,
    playQuillScratch,
    playCauldronBubble,
  };
}

