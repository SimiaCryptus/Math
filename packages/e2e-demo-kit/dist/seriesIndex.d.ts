export interface SeriesIndexOptions {
    projectName: string;
    demoRoot: string;
    seriesDir?: string;
    tokensCssPath?: string;
    defaultTheme?: string;
    preserveDemoCss?: boolean;
}
export interface EpisodeRow {
    slug: string;
    title: string;
    duration?: string;
    durationSec?: number;
    provider?: string;
    cueCount?: number;
    hasVideo: boolean;
    hasSrt: boolean;
    hasVtt: boolean;
    hasReport: boolean;
    hasManifest: boolean;
    hasTimeline: boolean;
}
export interface SeriesManifest {
    schemaVersion: 1;
    projectName: string;
    generatedAt: string;
    episodes: EpisodeRow[];
}
export declare function buildSeriesIndex(options: SeriesIndexOptions): string;
//# sourceMappingURL=seriesIndex.d.ts.map