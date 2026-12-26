export {
  DemoNarrator,
  buildSrt,
  buildVtt,
  computeTtsCacheKey,
  detectTtsProvider,
  hasElevenLabsConfig,
  probeDurationMs,
  resolveEffectiveModel,
  resolveEffectiveVoice,
  synthesizeClip,
  type ComposedVideoResult,
  type ElevenLabsVoiceSettings,
  type NarrationCue,
  type NarratorOptions,
  type PrerenderSummary,
  type TtsProvider,
  type VoiceConfig,
} from "./narrator.js";

export {
  DEFAULT_SCREENSHOT_MAX_WIDTH,
  DEFAULT_SCREENSHOT_QUALITY,
  DemoReport,
  SHARED_DEMO_CSS_PATH,
  encodeScreenshotWebp,
  syncDemoCss,
  syncDemoThemesCss,
  type DemoReportOptions,
  type EpisodeManifest,
  type ReportEntry,
  type ReportSection,
  type VideoMetadata,
} from "./report.js";

export {
  buildSeriesIndex,
  type EpisodeRow,
  type SeriesIndexOptions,
  type SeriesManifest,
} from "./seriesIndex.js";

export {
  createSplashHelpers,
  generateQrSvg,
  loadTokensCss,
  readLivePageTheme,
  resolveEnvTheme,
  type IntroSplashOptions,
  type OutroSplashOptions,
  type SplashBranding,
  type SplashHelpers,
} from "./splash.js";

export {
  demoClick,
  demoClickCanvas,
  demoClickPoint,
  demoDragCanvas,
  demoHoverPoint,
  demoPressKey,
  demoSelect,
  demoSetRange,
  demoType,
  installDemoCursor,
} from "./uiMotion.js";

export {
  createThreeVendorConfig,
  DEFAULT_MIME_TYPES,
  startStaticServer,
  type HtmlRewrite,
  type StaticServer,
  type StaticServerOptions,
  type VendorMount,
} from "./server.js";

export {
  createDemoHarness,
  type DefineEpisodeOptions,
  type DemoHarness,
  type DemoHarnessConfig,
  type EpisodeContext,
  type SetupEpisodeOptions,
} from "./harness.js";

export {
  DemoTimeline,
  bindPageTimeline,
  describeLocator,
  getTimelineForPage,
  setActiveTimeline,
  type DemoTimelineOptions,
  type ElementDescriptor,
  type EpisodeTimelineManifest,
  type TimelineEvent,
  type TimelineEventKind,
  type TimelinePoint,
  type TimelineRect,
  type TimelineSectionSegment,
  type TimelineSegment,
} from "./timeline.js";

export {
  createPlaywrightConfig,
  type DemoPlaywrightConfigOptions,
} from "./playwrightConfig.js";

export {
  capturePageConfig,
  findRecipe,
  formatParamValue,
  loadRecipeCatalog,
  type CaptureConfigOptions,
  type ConfigSnapshot,
  type RecipeCatalog,
  type RecipeEntry,
} from "./mathConfig.js";

export type {
  DemoKeyboard,
  DemoLocator,
  DemoMouse,
  DemoPage,
  DemoPlaywrightConfig,
  DemoTestInfo,
  DemoTestRunner,
  DemoVideo,
} from "./playwrightTypes.js";
