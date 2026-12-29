// @vitest-environment jsdom
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { sendLocalChat } from "../../lib/assistant";
import { AssistantDialog } from "./AssistantDialog";
vi.mock("../../lib/assistant", () => ({ sendLocalChat: vi.fn() }));
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.resetAllMocks();
});
it("shows real replies in the popup and preserves a failed message for retry", async () => {
  vi.mocked(sendLocalChat)
    .mockResolvedValueOnce("A variable stores a value.")
    .mockRejectedValueOnce(new Error("Local model unavailable"));
  render(<AssistantDialog open onOpenChange={vi.fn()} />);
  fireEvent.change(screen.getByLabelText("Model name"), { target: { value: "installed-model" } });
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "Explain variables" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(screen.getByText("A variable stores a value.")).toBeVisible());
  expect(sendLocalChat).toHaveBeenCalledWith(
    expect.objectContaining({ messages: [{ role: "user", content: "Explain variables" }] }),
  );
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "And constants?" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("Local model unavailable"),
  );
  expect(screen.getByLabelText("Message")).toHaveValue("And constants?");
});
