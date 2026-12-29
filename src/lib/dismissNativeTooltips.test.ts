// @vitest-environment jsdom
import { afterEach, expect, it } from "vitest";
import { installNativeTooltipDismiss } from "./dismissNativeTooltips";

afterEach(() => {
  document.body.innerHTML = "";
});

it("hides native titles on pointer down and restores them after the pointer moves", () => {
  document.body.innerHTML = `<button type="button" title="Search · Ctrl+K">Search</button>`;
  const stop = installNativeTooltipDismiss();
  const button = document.querySelector("button")!;

  button.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  expect(button.hasAttribute("title")).toBe(false);

  document.dispatchEvent(new PointerEvent("pointermove", { bubbles: true }));
  expect(button.getAttribute("title")).toBe("Search · Ctrl+K");
  stop();
});
