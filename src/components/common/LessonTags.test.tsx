// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LessonTagEditor } from "./LessonTags";
afterEach(cleanup);
it("edits tags in a closable dialog and normalizes the saved values", () => {
  const save = vi.fn();
  render(<LessonTagEditor tags={["python"]} onSave={save} />);
  fireEvent.click(screen.getByRole("button", { name: "Edit lesson tags" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Tags" }), {
    target: { value: " Review, review, Python" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save tags" }));
  expect(save).toHaveBeenCalledWith(["review", "python"]);
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});
