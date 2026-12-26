import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { DemoReport } from "../report.js";
test("DemoReport renders config links, parameter pills, narration, and auto-closes sections", () => {
    const tmpDir = mkdtempSync(path.join(os.tmpdir(), "math-demo-report-"));
    try {
        const demoDir = path.join(tmpDir, "demo", "series", "01-pilot");
        const demoRoot = path.join(tmpDir, "demo");
        const report = new DemoReport({
            demoDir,
            demoRoot,
            title: "Episode 1 — Pilot",
            projectName: "Magnet Lattice",
            experimentHref: "../../../index.html",
            companionHref: "../../../../../companion/magnet-lattice/index.html",
        });
        report.init();
        report.startSection("First Regime", "Baseline dimer setup.");
        report.logNarration("Two magnets oscillate with conserved total energy.");
        report.logConfig("Undamped Dimer", {
            recipeId: "R1-dimer",
            label: "Undamped Dimer",
            url: "../../../index.html#gamma=0&h=0.02",
            autoplayUrl: "../../../index.html?autoplay=1#gamma=0&h=0.02",
            paramsDiff: { gamma: 0, h: 0.02 },
            envelope: {
                $schema: "cognotik-math-config/v1",
                experiment: "magnet-lattice",
                v: 1,
                params: { gamma: 0, h: 0.02 },
            },
        });
        report.startSection("Second Regime");
        report.log("Damped convergence.");
        report.endSection("passed");
        const htmlPath = report.write();
        const html = readFileSync(htmlPath, "utf8");
        const manifest = JSON.parse(readFileSync(report.manifestPath, "utf8"));
        assert.equal(manifest.stats.sectionsTotal, 2);
        assert.equal(manifest.stats.sectionsPassed, 2);
        assert.equal(manifest.stats.sectionsFailed, 0);
        assert.match(html, /Configurations Demonstrated/);
        assert.match(html, /Open in Experiment/);
        assert.match(html, /Launch Autoplay/);
        assert.match(html, /Copy Config JSON/);
        assert.match(html, /gamma=0/);
        assert.match(html, /report-narration/);
        assert.match(html, /Live Experiment/);
    }
    finally {
        rmSync(tmpDir, { recursive: true, force: true });
    }
});
//# sourceMappingURL=mathConfigReport.test.js.map