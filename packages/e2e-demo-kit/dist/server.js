import { existsSync, readFileSync, statSync } from "node:fs";
import http from "node:http";
import path from "node:path";
export const DEFAULT_MIME_TYPES = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
    ".ico": "image/x-icon",
    ".wasm": "application/wasm",
    ".woff": "font/woff",
    ".woff2": "font/woff2",
    ".ttf": "font/ttf",
    ".tartlet": "text/plain; charset=utf-8",
    ".md": "text/markdown; charset=utf-8",
    ".vtt": "text/vtt; charset=utf-8",
    ".srt": "text/plain; charset=utf-8",
    ".mp4": "video/mp4",
    ".wav": "audio/wav",
    ".mp3": "audio/mpeg",
    ".ogg": "audio/ogg",
};
/**
 * Convenience helper for games that load Three.js from a CDN in index.html:
 * mounts local `node_modules/three` at `/__vendor/three/` and rewrites the CDN
 * prefix when local Three.js is installed.
 */
export function createThreeVendorConfig(e2eDir, cdnPrefix) {
    const threeDir = path.join(path.resolve(e2eDir), "node_modules", "three");
    if (!existsSync(path.join(threeDir, "build", "three.module.js"))) {
        return { vendorMounts: [], htmlRewrites: [] };
    }
    return {
        vendorMounts: [{ urlPrefix: "/__vendor/three/", dir: threeDir }],
        htmlRewrites: [{ from: cdnPrefix, to: "/__vendor/three/" }],
    };
}
function findSharedSiteRoot(startDir) {
    let dir = path.resolve(startDir);
    for (let i = 0; i < 8; i++) {
        const hasLib = existsSync(path.join(dir, "lib")) && statSync(path.join(dir, "lib")).isDirectory();
        const hasJs = existsSync(path.join(dir, "js")) && statSync(path.join(dir, "js")).isDirectory();
        if (hasLib && hasJs && dir !== path.resolve(startDir)) {
            return dir;
        }
        const parent = path.dirname(dir);
        if (parent === dir)
            break;
        dir = parent;
    }
    return null;
}
const SHARED_SITE_PREFIXES = ["/lib/", "/js/", "/css/"];
export async function startStaticServer(options) {
    const resolvedRoot = path.resolve(options.rootDir);
    const sharedSiteRoot = findSharedSiteRoot(resolvedRoot);
    const mimeTypes = { ...DEFAULT_MIME_TYPES, ...options.mimeTypes };
    const mounts = (options.vendorMounts ?? []).map((m) => ({
        urlPrefix: m.urlPrefix.endsWith("/") ? m.urlPrefix : `${m.urlPrefix}/`,
        dir: path.resolve(m.dir),
    }));
    const htmlRewrites = options.htmlRewrites ?? [];
    const host = options.host ?? "127.0.0.1";
    const port = options.port ?? 0;
    const server = http.createServer((req, res) => {
        const reqUrl = new URL(req.url ?? "/", `http://${host}`);
        const pathname = decodeURIComponent(reqUrl.pathname);
        let filePath = null;
        let allowedRoot = resolvedRoot;
        for (const mount of mounts) {
            if (pathname.startsWith(mount.urlPrefix)) {
                const rel = pathname.slice(mount.urlPrefix.length);
                filePath = path.resolve(mount.dir, rel);
                allowedRoot = mount.dir;
                break;
            }
        }
        if (!filePath) {
            let relPath = pathname;
            if (relPath.endsWith("/")) {
                relPath += "index.html";
            }
            filePath = path.resolve(resolvedRoot, "." + relPath);
        }
        if (!existsSync(filePath) &&
            sharedSiteRoot &&
            SHARED_SITE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
            const candidate = path.resolve(sharedSiteRoot, "." + pathname);
            if (candidate === sharedSiteRoot ||
                candidate.startsWith(sharedSiteRoot + path.sep)) {
                filePath = candidate;
                allowedRoot = sharedSiteRoot;
            }
        }
        if (filePath !== allowedRoot &&
            !filePath.startsWith(allowedRoot + path.sep)) {
            res.writeHead(403, { "Content-Type": "text/plain" });
            res.end("Forbidden");
            return;
        }
        if (existsSync(filePath) && statSync(filePath).isDirectory()) {
            filePath = path.join(filePath, "index.html");
        }
        if (!existsSync(filePath)) {
            res.writeHead(404, { "Content-Type": "text/plain" });
            res.end("Not Found");
            return;
        }
        const ext = path.extname(filePath).toLowerCase();
        const contentType = mimeTypes[ext] ?? "application/octet-stream";
        if (ext === ".html" && htmlRewrites.length > 0) {
            let html = readFileSync(filePath, "utf8");
            for (const rule of htmlRewrites) {
                if (typeof rule.from === "string") {
                    html = html.replaceAll(rule.from, rule.to);
                }
                else {
                    html = html.replace(rule.from, rule.to);
                }
            }
            res.writeHead(200, {
                "Content-Type": contentType,
                "Cache-Control": "no-store",
            });
            res.end(html);
            return;
        }
        res.writeHead(200, {
            "Content-Type": contentType,
            "Cache-Control": "no-store",
        });
        res.end(readFileSync(filePath));
    });
    await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen(port, host, () => resolve());
    });
    const addr = server.address();
    if (!addr || typeof addr === "string") {
        throw new Error("Failed to bind static server");
    }
    return {
        url: `http://${host}:${addr.port}/`,
        port: addr.port,
        stop: () => new Promise((resolve, reject) => {
            server.close((err) => (err ? reject(err) : resolve()));
        }),
    };
}
//# sourceMappingURL=server.js.map