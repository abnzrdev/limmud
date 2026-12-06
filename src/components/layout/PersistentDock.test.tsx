// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { afterEach, expect, it, vi } from "vitest";
import { PersistentDock } from "./PersistentDock";
afterEach(cleanup);
it("moves the same mounted content between bottom and sidebar", () => {
  const mount = vi.fn(),
    unmount = vi.fn();
  function Editor() {
    const [value, setValue] = useState("");
    useEffect(() => {
      mount();
      return unmount;
    }, []);
    return (
      <input aria-label="Draft" value={value} onChange={(event) => setValue(event.target.value)} />
    );
  }
  const side = document.createElement("div");
  document.body.append(side);
  const view = render(
    <PersistentDock target={null}>
      <Editor />
    </PersistentDock>,
  );
  const input = screen.getByRole("textbox");
  fireEvent.change(input, { target: { value: "unsaved note" } });
  input.focus();
  view.rerender(
    <PersistentDock target={side}>
      <Editor />
    </PersistentDock>,
  );
  expect(side).toContainElement(input);
  expect(input).toHaveValue("unsaved note");
  expect(input).toHaveFocus();
  view.rerender(
    <PersistentDock target={null}>
      <Editor />
    </PersistentDock>,
  );
  expect(screen.getByRole("textbox")).toBe(input);
  expect(mount).toHaveBeenCalledTimes(1);
  expect(unmount).not.toHaveBeenCalled();
  view.unmount();
  side.remove();
});
