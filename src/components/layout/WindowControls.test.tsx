// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { WindowControls } from "./WindowControls";

const native = vi.hoisted(() => ({
  enabled: true,
  maximized: false,
  resize: undefined as (() => void) | undefined,
  unlisten: vi.fn(),
  minimize: vi.fn(async () => {}),
  toggleMaximize: vi.fn(async () => {}),
  close: vi.fn(async () => {}),
  isMaximized: vi.fn(async (): Promise<boolean> => false),
  onResized: vi.fn(),
}));
vi.mock("../../lib/tauri", () => ({ isTauriRuntime: () => native.enabled }));
vi.mock("@tauri-apps/api/window", () => ({ getCurrentWindow: () => native }));
beforeEach(() => {
  vi.clearAllMocks();
  native.enabled = true;
  native.maximized = false;
  native.isMaximized.mockImplementation(async () => native.maximized);
  native.onResized.mockImplementation(async (handler: () => void) => {
    native.resize = handler;
    return native.unlisten;
  });
  native.minimize.mockResolvedValue(undefined);
  native.toggleMaximize.mockImplementation(async () => {
    native.maximized = !native.maximized;
  });
});
afterEach(cleanup);

it("does not expose native window controls in a browser", () => {
  native.enabled = false;
  render(<WindowControls />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(native.isMaximized).not.toHaveBeenCalled();
});

it("minimizes, toggles maximize/restore, and closes the native window", async () => {
  render(<WindowControls />);
  await waitFor(() => expect(native.onResized).toHaveBeenCalled());
  fireEvent.click(screen.getByRole("button", { name: "Minimize window" }));
  await waitFor(() => expect(native.minimize).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole("button", { name: "Maximize window" }));
  await screen.findByRole("button", { name: "Restore window" });
  fireEvent.click(screen.getByRole("button", { name: "Restore window" }));
  await screen.findByRole("button", { name: "Maximize window" });
  expect(native.toggleMaximize).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: "Close window" }));
  await waitFor(() => expect(native.close).toHaveBeenCalledOnce());
});

it("tracks maximize changes from native resizing and unsubscribes", async () => {
  const view = render(<WindowControls />);
  await waitFor(() => expect(native.onResized).toHaveBeenCalled());
  native.maximized = true;
  native.resize?.();
  await screen.findByRole("button", { name: "Restore window" });
  view.unmount();
  expect(native.unlisten).toHaveBeenCalledOnce();
});

it("reports failed native actions accessibly", async () => {
  native.minimize.mockRejectedValue(new Error("Native minimize unavailable"));
  render(<WindowControls />);
  fireEvent.click(screen.getByRole("button", { name: "Minimize window" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Native minimize unavailable");
});

it("releases a resize listener that resolves after unmount", async () => {
  let resolveListener!: (value: () => void) => void;
  native.onResized.mockImplementation(
    () =>
      new Promise<() => void>((resolve) => {
        resolveListener = resolve;
      }),
  );
  const view = render(<WindowControls />);
  view.unmount();
  resolveListener(native.unlisten);
  await waitFor(() => expect(native.unlisten).toHaveBeenCalledOnce());
});
