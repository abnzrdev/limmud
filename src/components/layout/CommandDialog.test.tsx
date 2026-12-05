// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { CommandDialog } from "./CommandDialog";
afterEach(cleanup);
it("finds and executes an action using the keyboard", () => {
  const execute = vi.fn(),
    close = vi.fn();
  render(<CommandDialog open onOpenChange={close} hasCourse onExecute={execute} />);
  const input = screen.getByRole("combobox", { name: "Find a command" });
  fireEvent.change(input, { target: { value: "terminal" } });
  expect(screen.getByRole("option", { name: /Toggle terminal/ })).toHaveTextContent("Ctrl+`");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(execute).toHaveBeenCalledWith("terminal");
  expect(close).toHaveBeenCalledWith(false);
});
it("disables course actions when no course is open", () => {
  const execute = vi.fn();
  render(<CommandDialog open onOpenChange={vi.fn()} hasCourse={false} onExecute={execute} />);
  const input = screen.getByRole("combobox", { name: "Find a command" });
  fireEvent.change(input, { target: { value: "terminal" } });
  expect(screen.getByRole("option", { name: /Toggle terminal/ })).toBeDisabled();
  fireEvent.keyDown(input, { key: "Enter" });
  expect(execute).not.toHaveBeenCalled();
});
