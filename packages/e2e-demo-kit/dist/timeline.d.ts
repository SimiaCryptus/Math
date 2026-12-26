import type { DemoLocator, DemoPage } from "./playwrightTypes.js";
export interface TimelinePoint {
    x: number;
    y: number;
    normX: number;
    normY: number;
}
export interface TimelineRect {
    x: number;
    y: number;
    width: number;
    height: number;
    normX: number;
    normY: number;
    normWidth: number;
    normHeight: number;
}
export interface ElementDescriptor {
    tag?: string;
    id?: string;
    className?: string;
    role?: string;
    ariaLabel?: string;
    text?: string;
    selector?: string;
}
export type TimelineEventKind = "splash_intro" | "splash_outro" | "narration" | "screenshot" | "click" | "hover" | "type" | "select" | "range" | "key" | "drag" | "element" | "marker";
export interface TimelineEvent {
    id: number;
    kind: TimelineEventKind;
    startMs: number;
    endMs: number;
    durationMs: number;
    label?: string;
    point?: TimelinePoint;
    from?: TimelinePoint;
    to?: TimelinePoint;
    box?: TimelineRect;
    target?: ElementDescriptor;
    data?: Record<string, unknown>;
}
export interface TimelineSegment {
    startMs: number;
    endMs: number;
    durationMs: number;
    label?: string;
}
export interface TimelineSectionSegment extends TimelineSegment {
    title: string;
    status: "passed" | "failed" | "running";
}
export interface EpisodeTimelineManifest {
    schemaVersion: 1;
    slug: string;
    title: string;
    projectName: string;
    generatedAt: string;
    clockOriginEpochMs: number;
    viewport: {
        width: number;
        height: number;
    };
    video: {
        videoRelPath?: string;
        srtRelPath?: string;
        vttRelPath?: string;
        durationMs: number;
        rawVideoDurationMs?: number;
    };
    segments: {
        introSplash: TimelineSegment | null;
        gameplay: TimelineSegment | null;
        outroSplash: TimelineSegment | null;
        sections: TimelineSectionSegment[];
    };
    events: TimelineEvent[];
}
export interface DemoTimelineOptions {
    slug: string;
    title: string;
    projectName: string;
    viewport?: {
        width: number;
        height: number;
    };
}
export declare class DemoTimeline {
    readonly slug: string;
    readonly title: string;
    readonly projectName: string;
    private viewport;
    private startEpochMs;
    private started;
    private nextEventId;
    private events;
    private sections;
    private activeSection;
    private videoInfo;
    constructor(options: DemoTimelineOptions);
    start(epochMs?: number): void;
    get isStarted(): boolean;
    get originEpochMs(): number;
    nowMs(): number;
    setViewport(width: number, height: number): void;
    syncViewport(page: DemoPage): Promise<void>;
    toPoint(x: number, y: number): TimelinePoint;
    toRect(box: {
        x: number;
        y: number;
        width: number;
        height: number;
    }): TimelineRect;
    recordEvent(event: Omit<TimelineEvent, "id" | "durationMs"> & {
        durationMs?: number;
    }): TimelineEvent;
    /**
     * Records a point-in-time custom marker (e.g. for post-process transitions,
     * zoom cues, or highlight effects).
     */
    mark(label: string, data?: Record<string, unknown>, position?: {
        point?: TimelinePoint;
        box?: TimelineRect;
    }): TimelineEvent;
    /**
     * Measures a timed span around an async operation and records it as a marker.
     */
    span<T>(label: string, fn: () => Promise<T>, data?: Record<string, unknown>): Promise<T>;
    /**
     * Snapshots a DOM element's current bounding box & metadata at the current
     * timestamp so post-processors can place callouts, spotlights, or zooms on it.
     */
    trackElement(page: DemoPage, selectorOrLocator: string | DemoLocator, label?: string, data?: Record<string, unknown>): Promise<TimelineEvent | null>;
    startSection(title: string): void;
    endSection(status: "passed" | "failed", durationMs?: number): void;
    setVideoInfo(info: {
        videoRelPath?: string;
        srtRelPath?: string;
        vttRelPath?: string;
        durationMs: number;
        rawVideoDurationMs?: number;
    }): void;
    buildManifest(): EpisodeTimelineManifest;
    write(outputDir: string, filename?: string): string;
}
/**
 * Extracts lightweight descriptive metadata from a Playwright locator so
 * post-processing scripts can identify which UI element was interacted with.
 */
export declare function describeLocator(locator: DemoLocator, selector?: string): Promise<ElementDescriptor>;
export declare function setActiveTimeline(timeline: DemoTimeline | null): void;
export declare function bindPageTimeline(page: DemoPage, timeline: DemoTimeline): void;
export declare function getTimelineForPage(page?: DemoPage): DemoTimeline | null;
//# sourceMappingURL=timeline.d.ts.map