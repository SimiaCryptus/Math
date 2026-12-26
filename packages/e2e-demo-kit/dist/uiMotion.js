import { describeLocator, getTimelineForPage } from "./timeline.js";
/**
 * Installs a visible pointer cursor and click-ripple overlay in the page
 * (surviving navigations & reloads via addInitScript) so viewers of recorded
 * videos can clearly follow every click, hover, and typing action.
 */
export async function installDemoCursor(page, enabled) {
    if (!enabled)
        return;
    await page.addInitScript(() => {
        const STYLE_ID = "demo-cursor-style";
        const LAYER_ID = "demo-cursor-layer";
        function mount() {
            if (!document.head || !document.body)
                return;
            if (!document.getElementById(STYLE_ID)) {
                const style = document.createElement("style");
                style.id = STYLE_ID;
                style.textContent = `
          #${LAYER_ID} {
            position: fixed;
            inset: 0;
            pointer-events: none;
            z-index: 2147483647;
            overflow: hidden;
          }
          #demo-cursor-pointer {
            position: fixed;
            top: 0;
            left: 0;
            width: 28px;
            height: 28px;
            transform: translate3d(-100px, -100px, 0);
            transition: transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
            filter: drop-shadow(0 3px 6px rgba(0, 0, 0, 0.45));
            will-change: transform;
          }
          .demo-click-ripple {
            position: fixed;
            width: 18px;
            height: 18px;
            margin-left: -9px;
            margin-top: -9px;
            border-radius: 999px;
            border: 3px solid #6ea8fe;
            background: rgba(110, 168, 254, 0.25);
            animation: demoRipple 520ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
            pointer-events: none;
          }
          @keyframes demoRipple {
            0% { transform: scale(0.6); opacity: 0.95; }
            100% { transform: scale(3.2); opacity: 0; }
          }
        `;
                document.head.appendChild(style);
            }
            if (!document.getElementById(LAYER_ID)) {
                const layer = document.createElement("div");
                layer.id = LAYER_ID;
                layer.innerHTML = `
          <svg id="demo-cursor-pointer" viewBox="0 0 28 28" xmlns="http://www.w3.org/2000/svg">
            <path d="M4 2 L4 22 L9.5 16.8 L13.6 25 L16.8 23.4 L12.7 15.2 L20 15.2 Z"
                  fill="#ffffff" stroke="#0f172a" stroke-width="2" stroke-linejoin="round"/>
          </svg>
        `;
                document.body.appendChild(layer);
            }
        }
        const win = window;
        win.__demoCursorMove = (x, y) => {
            mount();
            const ptr = document.getElementById("demo-cursor-pointer");
            if (ptr) {
                ptr.style.transform = `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`;
            }
        };
        win.__demoCursorClick = (x, y) => {
            mount();
            const layer = document.getElementById(LAYER_ID);
            if (!layer)
                return;
            const ring = document.createElement("div");
            ring.className = "demo-click-ripple";
            ring.style.left = `${Math.round(x)}px`;
            ring.style.top = `${Math.round(y)}px`;
            layer.appendChild(ring);
            window.setTimeout(() => ring.remove(), 560);
        };
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", mount, { once: true });
        }
        else {
            mount();
        }
    });
}
async function moveCursorOverlay(page, x, y) {
    await page.evaluate(([cx, cy]) => {
        window.__demoCursorMove?.(cx, cy);
    }, [x, y]);
}
async function rippleCursorOverlay(page, x, y) {
    await page.evaluate(([cx, cy]) => {
        window.__demoCursorClick?.(cx, cy);
    }, [x, y]);
}
async function glideToLocator(page, locator) {
    await locator.scrollIntoViewIfNeeded();
    const box = await locator.boundingBox();
    if (!box)
        return null;
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await moveCursorOverlay(page, x, y);
    await page.mouse.move(x, y, { steps: 10 });
    await page.waitForTimeout(260);
    return { x, y };
}
/**
 * Smoothly moves the visible demo cursor to `locator`, triggers a click ripple,
 * clicks the element, and holds briefly so viewers can follow the action.
 */
export async function demoClick(page, locator, enabled, postPauseMs = 340) {
    const timeline = getTimelineForPage(page);
    const startMs = timeline?.nowMs() ?? 0;
    const rawBox = timeline
        ? await locator.boundingBox().catch(() => null)
        : null;
    const target = timeline ? await describeLocator(locator) : undefined;
    if (!enabled) {
        await locator.click();
        if (timeline) {
            const endMs = timeline.nowMs();
            timeline.recordEvent({
                kind: "click",
                label: target?.id ?? target?.ariaLabel ?? target?.text ?? "click",
                startMs,
                endMs,
                point: rawBox
                    ? timeline.toPoint(rawBox.x + rawBox.width / 2, rawBox.y + rawBox.height / 2)
                    : undefined,
                box: rawBox ? timeline.toRect(rawBox) : undefined,
                target,
                data: { button: "left" },
            });
        }
        return;
    }
    const pt = await glideToLocator(page, locator);
    await page.waitForTimeout(140);
    const clickMs = timeline?.nowMs() ?? startMs;
    if (pt) {
        await rippleCursorOverlay(page, pt.x, pt.y);
    }
    await locator.click();
    if (postPauseMs > 0) {
        await page.waitForTimeout(postPauseMs);
    }
    if (timeline) {
        const endMs = timeline.nowMs();
        const box = rawBox ?? (await locator.boundingBox().catch(() => null));
        timeline.recordEvent({
            kind: "click",
            label: target?.id ?? target?.ariaLabel ?? target?.text ?? "click",
            startMs: clickMs,
            endMs,
            point: pt
                ? timeline.toPoint(pt.x, pt.y)
                : box
                    ? timeline.toPoint(box.x + box.width / 2, box.y + box.height / 2)
                    : undefined,
            box: box ? timeline.toRect(box) : undefined,
            target,
            data: { button: "left", glideStartMs: startMs },
        });
    }
}
/**
 * Glides to an input, focuses it, and types character-by-character so viewers
 * can read commands and form values as they are entered.
 */
export async function demoType(page, locator, text, enabled, postPauseMs = 300) {
    const timeline = getTimelineForPage(page);
    const startMs = timeline?.nowMs() ?? 0;
    const rawBox = timeline
        ? await locator.boundingBox().catch(() => null)
        : null;
    const target = timeline ? await describeLocator(locator) : undefined;
    if (!enabled) {
        await locator.fill(text);
        if (timeline) {
            timeline.recordEvent({
                kind: "type",
                label: target?.id ?? target?.ariaLabel ?? "type",
                startMs,
                endMs: timeline.nowMs(),
                point: rawBox
                    ? timeline.toPoint(rawBox.x + rawBox.width / 2, rawBox.y + rawBox.height / 2)
                    : undefined,
                box: rawBox ? timeline.toRect(rawBox) : undefined,
                target,
                data: { text },
            });
        }
        return;
    }
    await demoClick(page, locator, true, 120);
    const typeStartMs = timeline?.nowMs() ?? startMs;
    await locator.fill("");
    const delay = Math.max(12, Math.min(32, Math.floor(2200 / Math.max(1, text.length))));
    await locator.pressSequentially(text, { delay });
    if (postPauseMs > 0) {
        await page.waitForTimeout(postPauseMs);
    }
    if (timeline) {
        timeline.recordEvent({
            kind: "type",
            label: target?.id ?? target?.ariaLabel ?? "type",
            startMs: typeStartMs,
            endMs: timeline.nowMs(),
            point: rawBox
                ? timeline.toPoint(rawBox.x + rawBox.width / 2, rawBox.y + rawBox.height / 2)
                : undefined,
            box: rawBox ? timeline.toRect(rawBox) : undefined,
            target,
            data: { text },
        });
    }
}
/**
 * Glides to a `<select>` element, selects the option, and pauses briefly.
 */
export async function demoSelect(page, locator, value, enabled, postPauseMs = 380) {
    const timeline = getTimelineForPage(page);
    const startMs = timeline?.nowMs() ?? 0;
    const rawBox = timeline
        ? await locator.boundingBox().catch(() => null)
        : null;
    const target = timeline ? await describeLocator(locator) : undefined;
    if (!enabled) {
        await locator.selectOption(value);
    }
    else {
        await glideToLocator(page, locator);
        await page.waitForTimeout(140);
        await locator.selectOption(value);
        if (postPauseMs > 0) {
            await page.waitForTimeout(postPauseMs);
        }
    }
    if (timeline) {
        timeline.recordEvent({
            kind: "select",
            label: target?.id ?? target?.ariaLabel ?? "select",
            startMs,
            endMs: timeline.nowMs(),
            point: rawBox
                ? timeline.toPoint(rawBox.x + rawBox.width / 2, rawBox.y + rawBox.height / 2)
                : undefined,
            box: rawBox ? timeline.toRect(rawBox) : undefined,
            target,
            data: { value },
        });
    }
}
/**
 * Presses a keyboard key with an optional post-key pause when paced.
 */
export async function demoPressKey(page, key, enabled, postPauseMs = 280) {
    const timeline = getTimelineForPage(page);
    const startMs = timeline?.nowMs() ?? 0;
    await page.keyboard.press(key);
    if (enabled && postPauseMs > 0) {
        await page.waitForTimeout(postPauseMs);
    }
    if (timeline) {
        timeline.recordEvent({
            kind: "key",
            label: key,
            startMs,
            endMs: timeline.nowMs(),
            data: { key },
        });
    }
}
/**
 * Smoothly moves the cursor to a range slider (`<input type="range">`), sets
 * its value, and dispatches `input` and `change` events.
 */
export async function demoSetRange(page, locator, value, enabled, postPauseMs = 300) {
    const timeline = getTimelineForPage(page);
    const startMs = timeline?.nowMs() ?? 0;
    const rawBox = timeline
        ? await locator.boundingBox().catch(() => null)
        : null;
    const target = timeline ? await describeLocator(locator) : undefined;
    if (enabled) {
        await glideToLocator(page, locator);
        await page.waitForTimeout(120);
    }
    await locator.evaluate((el, nextVal) => {
        const input = el;
        input.value = String(nextVal);
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
    }, value);
    if (enabled && postPauseMs > 0) {
        await page.waitForTimeout(postPauseMs);
    }
    if (timeline) {
        timeline.recordEvent({
            kind: "range",
            label: target?.id ?? target?.ariaLabel ?? "range",
            startMs,
            endMs: timeline.nowMs(),
            point: rawBox
                ? timeline.toPoint(rawBox.x + rawBox.width / 2, rawBox.y + rawBox.height / 2)
                : undefined,
            box: rawBox ? timeline.toRect(rawBox) : undefined,
            target,
            data: { value },
        });
    }
}
/**
 * Smoothly glides the visible cursor to viewport coordinates (x, y).
 */
export async function demoHoverPoint(page, x, y, enabled, postPauseMs = 240) {
    const timeline = getTimelineForPage(page);
    const startMs = timeline?.nowMs() ?? 0;
    if (!enabled) {
        await page.mouse.move(x, y);
    }
    else {
        await moveCursorOverlay(page, x, y);
        await page.mouse.move(x, y, { steps: 10 });
        if (postPauseMs > 0) {
            await page.waitForTimeout(postPauseMs);
        }
    }
    if (timeline) {
        timeline.recordEvent({
            kind: "hover",
            label: "hover",
            startMs,
            endMs: timeline.nowMs(),
            point: timeline.toPoint(x, y),
        });
    }
}
/**
 * Smoothly glides the visible cursor to viewport coordinates (x, y), shows a
 * click ripple, and clicks.
 */
export async function demoClickPoint(page, x, y, enabled, options) {
    const timeline = getTimelineForPage(page);
    const startMs = timeline?.nowMs() ?? 0;
    const button = options?.button ?? "left";
    const postPauseMs = options?.postPauseMs ?? 300;
    let clickMs = startMs;
    if (!enabled) {
        await page.mouse.move(x, y);
        await page.mouse.click(x, y, { button });
    }
    else {
        await moveCursorOverlay(page, x, y);
        await page.mouse.move(x, y, { steps: 10 });
        await page.waitForTimeout(220);
        clickMs = timeline?.nowMs() ?? startMs;
        await rippleCursorOverlay(page, x, y);
        await page.mouse.click(x, y, { button });
        if (postPauseMs > 0) {
            await page.waitForTimeout(postPauseMs);
        }
    }
    if (timeline) {
        timeline.recordEvent({
            kind: "click",
            label: "point-click",
            startMs: clickMs,
            endMs: timeline.nowMs(),
            point: timeline.toPoint(x, y),
            data: { button, glideStartMs: startMs },
        });
    }
}
/**
 * Smoothly moves the pointer (and visible demo cursor) to a normalized [x, y]
 * coordinate (0..1) inside a canvas element and clicks.
 */
export async function demoClickCanvas(page, canvasSelector, norm, enabled, postPauseMs = 260) {
    const box = await page.locator(canvasSelector).boundingBox();
    if (!box)
        throw new Error(`Canvas not visible: ${canvasSelector}`);
    const x = box.x + box.width * norm[0];
    const y = box.y + box.height * norm[1];
    await demoClickPoint(page, x, y, enabled, { postPauseMs });
}
/**
 * Drags across a canvas from one normalized [x, y] point to another, moving
 * the visible demo cursor smoothly along the stroke (great for 3D camera orbits
 * and canvas drawing).
 */
export async function demoDragCanvas(page, canvasSelector, fromNorm, toNorm, enabled, options) {
    const timeline = getTimelineForPage(page);
    const box = await page.locator(canvasSelector).boundingBox();
    if (!box)
        throw new Error(`Canvas not visible: ${canvasSelector}`);
    const x0 = box.x + box.width * fromNorm[0];
    const y0 = box.y + box.height * fromNorm[1];
    const x1 = box.x + box.width * toNorm[0];
    const y1 = box.y + box.height * toNorm[1];
    const glideStartMs = timeline?.nowMs() ?? 0;
    if (enabled) {
        await moveCursorOverlay(page, x0, y0);
        await page.mouse.move(x0, y0, { steps: 8 });
        await page.waitForTimeout(200);
        await rippleCursorOverlay(page, x0, y0);
    }
    else {
        await page.mouse.move(x0, y0);
    }
    const dragStartMs = timeline?.nowMs() ?? glideStartMs;
    await page.mouse.down();
    const steps = options?.steps ?? (enabled ? 16 : 6);
    const stepDelayMs = options?.stepDelayMs ?? 22;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const x = x0 + (x1 - x0) * t;
        const y = y0 + (y1 - y0) * t;
        await page.mouse.move(x, y);
        if (enabled) {
            await moveCursorOverlay(page, x, y);
            if (stepDelayMs > 0)
                await page.waitForTimeout(stepDelayMs);
        }
    }
    await page.mouse.up();
    const dragEndMs = timeline?.nowMs() ?? dragStartMs;
    const postPauseMs = options?.postPauseMs ?? 260;
    if (enabled && postPauseMs > 0) {
        await page.waitForTimeout(postPauseMs);
    }
    if (timeline) {
        timeline.recordEvent({
            kind: "drag",
            label: canvasSelector,
            startMs: dragStartMs,
            endMs: dragEndMs,
            from: timeline.toPoint(x0, y0),
            to: timeline.toPoint(x1, y1),
            box: timeline.toRect(box),
            target: { selector: canvasSelector, tag: "canvas" },
            data: { fromNorm, toNorm, glideStartMs },
        });
    }
}
//# sourceMappingURL=uiMotion.js.map