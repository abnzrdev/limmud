// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { AppearanceControl } from "./AppearanceControl";

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.documentElement.removeAttribute("style");
  delete document.documentElement.dataset.palette;
});

it("applies a chosen palette and restores it after remount", () => {
  const first = render(<AppearanceControl theme="dark" onToggleTheme={() => {}} />);
  fireEvent.click(screen.getByRole("radio", { name: "Rose & Sage" }));
  const accent = document.documentElement.style.getPropertyValue("--app-accent");
  expect(accent).not.toBe("");
  first.unmount();
  render(<AppearanceControl theme="dark" onToggleTheme={() => {}} />);
  expect(screen.getByRole("radio", { name: "Rose & Sage" })).toBeChecked();
  expect(document.documentElement.style.getPropertyValue("--app-accent")).toBe(accent);
});

it("rejects invalid custom colors without replacing the current palette", () => {
  render(<AppearanceControl theme="dark" onToggleTheme={() => {}} />);
  const before = document.documentElement.style.cssText;
  fireEvent.change(screen.getByLabelText("Five hex colors"), { target: { value: "#123456" } });
  fireEvent.click(screen.getByRole("button", { name: "Apply custom palette" }));
  expect(screen.getByRole("alert")).toBeInTheDocument();
  expect(document.documentElement.style.cssText).toBe(before);
});

it("keeps the theme switch accessible inside Appearance", () => {
  const toggle = vi.fn();
  render(<AppearanceControl theme="dark" onToggleTheme={toggle} />);
  fireEvent.click(screen.getByRole("button", { name: "Use light theme" }));
  expect(toggle).toHaveBeenCalledOnce();
});
