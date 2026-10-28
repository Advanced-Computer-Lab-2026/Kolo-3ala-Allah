// @vitest-environment happy-dom
import { useState } from "react";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConfirmDialog, Dialog, DialogClose } from "./Dialog";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});
function Example() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <Dialog labelledBy="dialog-title" onClose={() => setOpen(false)}>
          <h2 id="dialog-title">Details</h2>
          <button>First</button>
          <DialogClose>Last</DialogClose>
        </Dialog>
      )}
    </>
  );
}
function emulateMotion(reduced = false) {
  const style = document.createElement("div").style;
  style.animationDuration = "0.18s";
  vi.spyOn(window, "getComputedStyle").mockReturnValue(style);
  vi.spyOn(window, "matchMedia").mockReturnValue({ matches: reduced } as MediaQueryList);
}
describe("Dialog keyboard behavior", () => {
  it("keeps modality during exit, closes once on repeated dismissal, and restores focus", () => {
    vi.useFakeTimers();
    emulateMotion(false);
    render(<Example />);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Last" }));
    expect(dialog.getAttribute("data-closing")).toBe("true");
    expect((dialog as HTMLDialogElement).open).toBe(true);
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(dialog, { key: "Escape" });
    act(() => vi.advanceTimersByTime(180));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
    expect(document.body.style.overflow).not.toBe("hidden");
    act(() => vi.runOnlyPendingTimers());
    expect(document.activeElement).toBe(trigger);
  });

  it("dismisses without waiting when reduced motion is requested", () => {
    emulateMotion(true);
    render(<Example />);
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(screen.getByRole("button", { name: "Last" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("cancels a pending exit when the owner unmounts", () => {
    vi.useFakeTimers();
    emulateMotion(false);
    const close = vi.fn();
    const view = render(
      <Dialog labelledBy="exit-title" onClose={close}>
        <h2 id="exit-title">Closing</h2>
      </Dialog>,
    );
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    view.unmount();
    act(() => vi.runOnlyPendingTimers());
    expect(close).not.toHaveBeenCalled();
    expect(document.body.style.overflow).not.toBe("hidden");
  });

  it("opens as a modal, focuses its heading, wraps Tab at the ends, and restores the trigger on Escape", () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, "showModal");
    render(<Example />);
    const trigger = screen.getByRole("button", { name: "Open" });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = screen.getByRole("dialog", { name: "Details" });
    expect((dialog as HTMLDialogElement).open).toBe(true);
    expect(showModal).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: "Details" }));
    const first = within(dialog).getByRole("button", { name: "First" });
    const last = within(dialog).getByRole("button", { name: "Last" });
    first.focus();
    fireEvent.keyDown(first, { key: "Tab", shiftKey: true });
    expect(document.activeElement).toBe(last);
    fireEvent.keyDown(last, { key: "Tab" });
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
  it("starts confirmation on Cancel; cancellation does not confirm and pending blocks actions and Escape", () => {
    const cancel = vi.fn();
    const confirm = vi.fn();
    const { rerender } = render(
      <ConfirmDialog
        title="Remove advisor?"
        description="Review the change."
        onCancel={cancel}
        onConfirm={confirm}
      />,
    );
    const cancelButton = screen.getByRole("button", { name: "Cancel" });
    expect(document.activeElement).toBe(cancelButton);
    fireEvent.click(cancelButton);
    expect(cancel).toHaveBeenCalledOnce();
    expect(confirm).not.toHaveBeenCalled();
    cancel.mockClear();
    rerender(
      <ConfirmDialog
        title="Remove advisor?"
        description="Review the change."
        onCancel={cancel}
        onConfirm={confirm}
        pending
      />,
    );
    expect((screen.getByRole("button", { name: "Cancel" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
    expect(
      (screen.getByRole("button", { name: "Please wait…" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Please wait…" }));
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(cancel).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
  });
});
