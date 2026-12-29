// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { AppModel } from "../../hooks/useAppModel";
import { DesktopSearch } from "./DesktopSearch";

afterEach(cleanup);
it("focuses search, filters real local results and closes after a choice", async () => {
  const onChoose = vi.fn();
  const onOpenChange = vi.fn();
  const lesson = {
    id: "one",
    name: "1 - Variables.mp4",
    relativePath: "1 - Variables.mp4",
    absolutePath: "/course/1 - Variables.mp4",
    kind: "video",
  };
  const model = {
    knownCourses: [],
    entries: [lesson],
    currentCourseRoot: "/course",
  } as unknown as AppModel;
  render(<DesktopSearch open onOpenChange={onOpenChange} model={model} onChoose={onChoose} />);
  const search = screen.getByRole("textbox", { name: "Search your study library" });
  await waitFor(() => expect(search).toHaveFocus());
  expect(screen.getByText("Enter keywords to search")).toBeVisible();
  fireEvent.change(search, { target: { value: "variables" } });
  fireEvent.click(screen.getByRole("button", { name: "Notes" }));
  expect(screen.getByText(/No results for/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Lessons" }));
  fireEvent.click(screen.getByRole("button", { name: /1 - Variables.mp4/ }));
  expect(onChoose).toHaveBeenCalledWith(expect.objectContaining({ entry: lesson }));
  expect(onOpenChange).toHaveBeenCalledWith(false);
});
