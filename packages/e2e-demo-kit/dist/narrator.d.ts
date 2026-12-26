import type { DemoPage as Page } from "./playwrightTypes.js";
import { type DemoTimeline } from "./timeline.js";
export type TtsProvider = "elevenlabs" | "openai" | "edge-tts" | "piper" | "say" | "espeak-ng" | "espeak" | "ffmpeg-flite";
export interface ElevenLabsVoiceSettings {
    stability?: number;
    similarity_boost?: number;
    style?: number;
    use_speaker_boost?: boolean;
}
export interface VoiceConfig {
    provider?: TtsProvider | "auto";
    voice?: string;
    model?: string;
    /** Optional speech rate multiplier (supported by OpenAI / espeak / edge-tts). */
    speed?: number;
    /** Optional ElevenLabs voice_settings payload. */
    elevenLabsSettings?: ElevenLabsVoiceSettings;
}
export interface NarrationCue {
    index: number;
    text: string;
    audioPath: string;
    startMs: number;
    durationMs: number;
    endMs: number;
}
export interface NarratorOptions extends VoiceConfig {
    enabled?: boolean;
    /** Directory for persistent on-disk TTS clip cache. Defaults to DEMO_TTS_CACHE_DIR or `<cwd>/.tts-cache`. */
    cacheDir?: string;
    useCache?: boolean;
    burnSubtitles?: boolean;
    padAfterCueMs?: number;
    minGapBetweenCuesMs?: number;
    /** Optional episode timeline for recording narration cue timestamps. */
    timeline?: DemoTimeline;
    /** Optional callback invoked whenever say() or speakDuring() is called (even when DEMO_VIDEO=0). */
    onSpeak?: (text: string) => void;
}
export interface PrerenderSummary {
    provider: TtsProvider;
    voice: string;
    model: string;
    total: number;
    cached: number;
    synthesized: number;
    cacheDir: string | null;
}
export interface ComposedVideoResult {
    videoPath: string;
    srtPath: string;
    vttPath: string;
    provider: TtsProvider;
    voice: string;
    model: string;
    durationSec: number;
    rawVideoDurationMs: number;
    cueCount: number;
}
export declare function hasElevenLabsConfig(): boolean;
export declare function detectTtsProvider(requested?: TtsProvider | "auto"): TtsProvider;
export declare function resolveEffectiveVoice(provider: TtsProvider, explicitVoice?: string): string;
export declare function resolveEffectiveModel(provider: TtsProvider, explicitModel?: string): string;
export declare function computeTtsCacheKey(params: {
    provider: TtsProvider;
    voice: string;
    model: string;
    text: string;
    speed?: number;
    elevenLabsSettings?: ElevenLabsVoiceSettings;
}): string;
export declare function probeDurationMs(mediaPath: string): number;
export declare function synthesizeClip(text: string, outWavPath: string, provider: TtsProvider, voice: string | undefined, tempDir: string, model?: string, options?: Pick<VoiceConfig, "speed" | "elevenLabsSettings">): Promise<number>;
export declare function buildSrt(cues: readonly NarrationCue[]): string;
export declare function buildVtt(cues: readonly NarrationCue[]): string;
export declare class DemoNarrator {
    readonly enabled: boolean;
    readonly provider: TtsProvider | null;
    readonly voice: string | undefined;
    readonly model: string | undefined;
    readonly speed: number | undefined;
    readonly elevenLabsSettings: ElevenLabsVoiceSettings | undefined;
    readonly useCache: boolean;
    readonly cacheDir: string | null;
    readonly burnSubtitles: boolean;
    readonly padAfterCueMs: number;
    readonly minGapBetweenCuesMs: number;
    private tempDir;
    private startEpochMs;
    private lastCueEndMs;
    private cues;
    private prerendered;
    private timeline;
    private onSpeak?;
    constructor(options?: NarratorOptions);
    get effectiveVoice(): string;
    get effectiveModel(): string;
    get recordedCues(): readonly NarrationCue[];
    private ensureTempDir;
    private cacheKeyFor;
    private resolveClip;
    /**
     * Prerenders all narrative lines up front (before video recording starts),
     * reusing cached clips on disk when unchanged so remote TTS providers do not
     * stall recording or re-bill unchanged lines.
     */
    prerender(texts: readonly string[]): Promise<PrerenderSummary | null>;
    setTimeline(timeline: DemoTimeline | null): void;
    start(): void;
    private elapsedMs;
    pause(page: Page, ms: number): Promise<void>;
    /**
     * Speaks a narration line while holding the current frame for the clip's
     * duration (plus a short breathing pause).
     */
    say(page: Page, text: string, extraHoldMs?: number): Promise<void>;
    /**
     * Speaks a narration line while executing a UI action. If the UI action
     * finishes before the narration clip completes, waits for the remainder of
     * the clip so the next beat never overlaps.
     */
    speakDuring<T>(page: Page, text: string, action: () => Promise<T>): Promise<T>;
    /**
     * Muxes the raw Playwright video with all timed narration clips and writes
     * the final MP4, SRT, and WebVTT files into `outputDir`.
     */
    composeVideo(rawVideoPath: string, outputDir: string, baseName?: string): ComposedVideoResult;
    cleanup(): void;
}
//# sourceMappingURL=narrator.d.ts.map