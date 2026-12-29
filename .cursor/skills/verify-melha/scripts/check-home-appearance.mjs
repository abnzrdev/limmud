import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { withPage } from "./control-melha.mjs";
import { isIsolatedRunRoot } from "../../../../src/lib/verifyProcess.mjs";

const out = new URL(
  process.argv.includes("--before") ? "../artifacts/home-before/" : "../artifacts/home-appearance/",
  import.meta.url,
);
fs.mkdirSync(out, { recursive: true });
const fixedTime = "2026-12-29T15:43:00.000Z";
const fixtureDay = fixedTime.slice(0, 10);

async function checkedPage(cdp, state) {
  assert.ok(isIsolatedRunRoot(state.runRoot, state.runId, os.tmpdir()));
  const root = path.join(state.runRoot, "profile", "Melha Verify Course");
  assert.equal(state.courseRoot, root);
  assert.equal(
    state.configPath,
    path.join(state.runRoot, "profile", ".config", "Limmud", "config.json"),
  );
  assert.equal(
    await cdp.evaluate(`(async () => {
    const config = await window.__TAURI_INTERNALS__.invoke("read_app_config");
    return JSON.parse(config.knownCourses).map(course => course.root).join() === ${JSON.stringify(root)};
  })()`),
    true,
  );
}

await withPage(async (cdp, state) => {
  await checkedPage(cdp, state);
  if (process.argv.includes("--after-restart")) {
    assert.equal(
      await cdp.evaluate(`document.querySelector('[aria-label="Forest Light"]').checked
      && document.documentElement.dataset.theme === "light"
      && getComputedStyle(document.documentElement).getPropertyValue("--app-bg").trim() === "#F7F6F2"`),
      true,
    );
    console.log("Forest Light and light mode persisted after native restart.");
    return;
  }

  const config = JSON.parse(fs.readFileSync(state.configPath, "utf8"));
  config.studyLedger = JSON.stringify({
    version: 1,
    dailyGoalMinutes: 60,
    days: Object.fromEntries(
      [
        ["2026-12-25", 900],
        ["2026-12-26", 1800],
        ["2026-12-27", 3600],
        ["2026-12-28", 1200],
        [fixtureDay, 42],
      ].map(([date, seconds]) => [
        date,
        { date, seconds, byCourse: { [state.courseRoot]: seconds } },
      ]),
    ),
    recentActivity: [
      ["lesson-completed", "Next Lesson"],
      ["lesson-completed", "Intro"],
      ["lesson-bookmarked", "Intro"],
      ["note-saved", "Intro"],
      ["note-saved", "Next Lesson"],
    ].map(([type, lesson], index) => ({
      id: `home-fixture-${index}`,
      type,
      courseRoot: state.courseRoot,
      target: `Week 1/${lesson}.mp4`,
      at: fixedTime,
    })),
  });
  fs.writeFileSync(state.configPath, JSON.stringify(config));
  const progressDir = path.join(state.courseRoot, ".learningappoffline");
  fs.mkdirSync(progressDir, { recursive: true });
  fs.writeFileSync(
    path.join(progressDir, "progress.json"),
    JSON.stringify({
      completedLessons: JSON.stringify(["Week 1/Intro.mp4"]),
      selectedEntryId: "week 1/next lesson.mp4",
    }),
  );

  const { identifier } = await cdp.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.Date = class extends Date {
      constructor(...args) { super(...(args.length ? args : [${JSON.stringify(fixedTime)}])); }
      static now() { return new Date().getTime(); }
    };`,
  });
  const palette = (name) =>
    cdp.evaluate(
      `document.querySelector(${JSON.stringify(`input[name="limmud-palette"][aria-label="${name}"]`)}).click()`,
    );
  const theme = (name) =>
    cdp.evaluate(
      `document.querySelector(${JSON.stringify(`button[aria-label="Use ${name} theme"]`)})?.click()`,
    );
  const metrics = async (width, height, deviceScaleFactor = 1) =>
    cdp.send("Emulation.setDeviceMetricsOverride", {
      width,
      height,
      deviceScaleFactor,
      mobile: false,
    });
  const capture = async (name) => {
    const { data } = await cdp.send("Page.captureScreenshot", { format: "png" });
    fs.writeFileSync(new URL(`${name}.png`, out), Buffer.from(data, "base64"));
  };
  try {
    await cdp.send("Emulation.setLocaleOverride", { locale: "en-US" });
    await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "UTC" });
    await cdp.send("Page.reload");
    const ready = await cdp.evaluate(`new Promise(resolve => {
      const start = performance.now();
      const timer = setInterval(() => {
        const ready = document.querySelector(".home-dashboard")?.textContent.includes("42 sec");
        if (ready || performance.now() - start > 8000) {
          clearInterval(timer);
          resolve(Boolean(ready));
        }
      }, 50);
    })`);
    assert.equal(ready, true);
    if (process.argv.includes("--local-fonts")) {
      assert.equal(
        await cdp.evaluate(`Promise.all([
          document.fonts.load('500 24px "Trench Slab"'),
          document.fonts.load('400 14px "General Sans"'),
        ]).then(families => families.every(fonts => fonts.length > 0))`),
        true,
      );
      await cdp.send("DOM.enable");
      await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument");
      for (const [selector, family] of [
        [".home-dashboard h1", process.argv.includes("--before") ? "Trench Slab" : "General Sans"],
        [".home-heatmap-description", "General Sans"],
        [".home-primary", "General Sans"],
      ]) {
        const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
        const { fonts } = await cdp.send("CSS.getPlatformFontsForNode", { nodeId });
        assert.ok(
          fonts.some(
            (font) => font.isCustomFont && font.familyName.includes(family) && font.glyphCount > 0,
          ),
          `${selector} should render in ${family}`,
        );
      }
    }
    await cdp.evaluate("document.fonts.ready.then(() => true)");
    const palettes = await cdp.evaluate(
      `[...document.querySelectorAll('input[name="limmud-palette"]')].map(input => input.getAttribute("aria-label"))`,
    );
    const results = [];
    for (const name of palettes) {
      await palette(name);
      for (const mode of ["light", "dark"]) {
        await theme(mode);
        await metrics(1440, 900);
        const matches =
          await cdp.evaluate(`document.documentElement.dataset.theme === ${JSON.stringify(mode)}
          && document.querySelector(${JSON.stringify(`[aria-label="${name}"]`)}).checked`);
        assert.ok(matches, `${name} ${mode}`);
        await capture(`${name.toLowerCase().replaceAll(/[^a-z]+/g, "-")}-${mode}`);
      }
    }
    await theme("light");
    for (const [width, height] of [
      [1100, 720],
      [1280, 800],
      [1440, 900],
      [1650, 928],
      [1920, 1080],
    ]) {
      await metrics(width, height);
      const geometry = await cdp.evaluate(`(() => {
        const home = document.querySelector(".home-dashboard");
        const section = (name) => {
          const { x, y, width, height } = home.querySelector(name).getBoundingClientRect();
          return { x, y, width, height };
        };
        const titles = [".home-continue-copy h2", ".home-continue-copy small"].map(name => home.querySelector(name));
        const saved = titles.map(node => node.textContent);
        titles.forEach(node => { node.textContent = "A long title with many words ".repeat(30); });
        const boxes = Object.fromEntries([".home-dashboard-header", ".home-continue", ".home-stats", ".home-heatmap", ".home-goal", ".home-activity"].map(name => [name, section(name)]));
        const primary = section(".home-primary");
        const titlesFit = titles.every(node => node.getBoundingClientRect().right <= primary.x);
        const yearLabel = home.querySelector(".home-year span");
        const yearSelect = home.querySelector(".home-year select");
        const labelStart = yearLabel.getBoundingClientRect().left + parseFloat(getComputedStyle(yearLabel).paddingInlineStart);
        const selectStyle = getComputedStyle(yearSelect);
        const valueStart = yearSelect.getBoundingClientRect().left + parseFloat(selectStyle.paddingInlineStart)
          + parseFloat(selectStyle.borderInlineStartWidth);
        const horizontal = home.scrollWidth - home.clientWidth;
        const vertical = home.scrollHeight - home.clientHeight;
        titles.forEach((node, index) => { node.textContent = saved[index]; });
        const swatches = [...home.querySelectorAll(".home-heatmap-legend .home-heat-cell")].map(node => getComputedStyle(node).backgroundColor);
        const style = (selector) => getComputedStyle(home.querySelector(selector));
        const typography = Object.fromEntries(["h1", ".home-heatmap h2", ".home-heatmap-description"].map(selector => {
          const css = style(selector);
          return [selector, { family: css.fontFamily, size: css.fontSize, weight: css.fontWeight, lineHeight: css.lineHeight }];
        }));
        const spacing = {
          padding: getComputedStyle(home).padding,
          sectionGap: getComputedStyle(home).rowGap,
          panelPadding: style(".home-heatmap").padding,
          rowHeight: section(".home-activity li button").height,
          heatmapHeadingTop: section(".home-heatmap h2").y,
          goalHeadingTop: section(".home-goal h2").y,
        };
        return { viewport: [innerWidth, innerHeight], horizontal, vertical, boxes, typography, spacing, titlesFit, swatches, yearTextOffset: Math.abs(labelStart - valueStart) };
      })()`);
      results.push(geometry);
      assert.deepEqual(geometry.viewport, [width, height]);
      assert.equal(geometry.horizontal, 0, JSON.stringify(geometry));
      assert.equal(geometry.vertical, 0, JSON.stringify(geometry));
      assert.equal(geometry.titlesFit, true);
      assert.ok(geometry.yearTextOffset <= 1, JSON.stringify(geometry));
      if (!process.argv.includes("--before")) {
        assert.ok(
          Math.abs(geometry.spacing.heatmapHeadingTop - geometry.spacing.goalHeadingTop) <= 1,
          JSON.stringify(geometry.spacing),
        );
      }
      assert.equal(new Set(geometry.swatches).size, 5);
      await capture(`forest-light-${width}x${height}`);
    }
    await metrics(1672, 941);
    await capture("forest-light-reference-size");
    await metrics(1100, 720);
    const button = await cdp.evaluate(`(() => {
      const node = document.querySelector(".home-primary");
      const { x, y, width, height } = node.getBoundingClientRect();
      return { x: x + width / 2, y: y + height / 2 };
    })()`);
    await cdp.send("Input.dispatchMouseEvent", { type: "mouseMoved", ...button });
    assert.match(
      await cdp.evaluate(
        `getComputedStyle(document.querySelector(".home-primary")).textDecorationLine`,
      ),
      /underline/,
    );
    assert.equal(
      await cdp.evaluate(`(() => {
      const node = document.querySelector(".home-primary");
      const enabledBackground = getComputedStyle(node).backgroundColor;
      node.disabled = true;
      const disabled = getComputedStyle(node).backgroundColor !== enabledBackground
        && getComputedStyle(node).textDecorationLine === "none" && node.matches(":disabled");
      node.disabled = false;
      return disabled;
    })()`),
      true,
    );
    assert.equal(
      await cdp.evaluate(`(() => {
      const toggle = document.querySelector(".home-activity-toggle");
      toggle.click();
      return true;
    })()`),
      true,
    );
    assert.equal(await cdp.evaluate(`document.querySelectorAll(".home-activity li").length`), 5);
    await cdp.evaluate(`document.querySelector(".home-activity-toggle").click()`);
    await cdp.evaluate(`document.querySelector(".home-goal-value button").click()`);
    assert.equal(
      await cdp.evaluate(`document.activeElement.getAttribute("aria-label")`),
      "Daily goal minutes",
    );
    assert.equal(
      await cdp.evaluate(`getComputedStyle(document.activeElement).outlineStyle`),
      "solid",
    );
    await cdp.evaluate(`document.querySelector(".home-goal-form button[type=button]").click()`);
    fs.writeFileSync(new URL("geometry.json", out), JSON.stringify(results, null, 2));
  } finally {
    await cdp.send("Page.removeScriptToEvaluateOnNewDocument", { identifier });
    await cdp.send("Emulation.clearDeviceMetricsOverride");
    await cdp.send("Emulation.setLocaleOverride");
    await cdp.send("Emulation.setTimezoneOverride", { timezoneId: "" });
    await cdp.send("Page.reload");
  }
});
