export declare const DEFAULT_MIME_TYPES: Record<string, string>;
export interface VendorMount {
    /** URL path prefix, e.g. "/__vendor/three/" */
    urlPrefix: string;
    /** Local filesystem directory to serve under `urlPrefix` */
    dir: string;
}
export interface HtmlRewrite {
    /** String or RegExp to replace inside served `.html` files */
    from: string | RegExp;
    /** Replacement string */
    to: string;
}
export interface StaticServerOptions {
    /** Root directory of the game to serve */
    rootDir: string;
    /** Optional extra MIME type overrides */
    mimeTypes?: Record<string, string>;
    /** Optional vendor directory mounts (e.g. serving local node_modules/three) */
    vendorMounts?: readonly VendorMount[];
    /** Optional string/regex rewrites applied to served HTML files */
    htmlRewrites?: readonly HtmlRewrite[];
    /** Host interface to bind (default: "127.0.0.1") */
    host?: string;
    /** Port to bind (default: 0 for ephemeral port) */
    port?: number;
}
export interface StaticServer {
    url: string;
    port: number;
    stop: () => Promise<void>;
}
/**
 * Convenience helper for games that load Three.js from a CDN in index.html:
 * mounts local `node_modules/three` at `/__vendor/three/` and rewrites the CDN
 * prefix when local Three.js is installed.
 */
export declare function createThreeVendorConfig(e2eDir: string, cdnPrefix: string | RegExp): {
    vendorMounts: VendorMount[];
    htmlRewrites: HtmlRewrite[];
};
export declare function startStaticServer(options: StaticServerOptions): Promise<StaticServer>;
//# sourceMappingURL=server.d.ts.map