import path from "node:path";
import { buildSeriesIndex as buildKitSeriesIndex } from "../../../packages/e2e-demo-kit/dist/index.js";

const REPO_ROOT = path.resolve(import.meta.dirname, "..");
const DEMO_ROOT = path.join(REPO_ROOT, "demo");

export function buildSeriesIndex(): string {
  return buildKitSeriesIndex({
    projectName: "Almost-Group Lab",
    demoRoot: DEMO_ROOT,
  });
}

if (import.meta.main) {
  buildSeriesIndex();
}
