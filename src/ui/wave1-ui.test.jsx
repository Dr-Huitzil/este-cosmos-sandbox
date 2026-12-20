import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NumberOdometer } from "./numberOdometer";
import { HoldToConfirmButton } from "./holdToConfirmButton";
import { SwipeActionRow } from "./swipeActionRow";
import { Toaster } from "./toaster";
import { ToastProvider } from "@/hooks/ToastProvider";
import { useToast } from "@/hooks/use-toast";
import { PALETTES, TEXTURES, isValidPalette, isValidTexture } from "../util/themes";

afterEach(() => {
  cleanup();
});

describe("NumberOdometer", () => {
  it("renders accessible full value text for screen readers", () => {
    render(<NumberOdometer value="$1,234.56" />);
    expect(screen.getByText("$1,234.56")).toBeInTheDocument();
  });

  it("handles null and undefined values safely", () => {
    const { container } = render(<NumberOdometer value={null} />);
    expect(container.firstChild).toBeInTheDocument();
  });

  it("updates reel transform when numeric value changes", () => {
    const { container, rerender } = render(<NumberOdometer value="42%" />);
    const getTransforms = () =>
      Array.from(container.querySelectorAll("[style]"))
        .map((el) => el.getAttribute("style"))
        .filter((s) => s && s.includes("translateY"));

    expect(getTransforms()).toEqual([
      expect.stringContaining("translateY(-40%)"),
      expect.stringContaining("translateY(-20%)"),
    ]);

    rerender(<NumberOdometer value="79%" />);
    expect(getTransforms()).toEqual([
      expect.stringContaining("translateY(-70%)"),
      expect.stringContaining("translateY(-90%)"),
    ]);
  });
});

describe("HoldToConfirmButton", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("does not fire onConfirm on a quick tap", () => {
    const onConfirm = vi.fn();
    render(
      <HoldToConfirmButton durationMs={600} onConfirm={onConfirm} aria-label="Delete item">
        DELETE
      </HoldToConfirmButton>,
    );

    const btn = screen.getByRole("button", { name: /Delete item/i });
    fireEvent.pointerDown(btn, { button: 0, pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.pointerUp(btn);
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(onConfirm).not.toHaveBeenCalled();
    expect(btn).toHaveAttribute("data-holding", "false");
  });

  it("fires onConfirm after holding for full duration", () => {
    const onConfirm = vi.fn();
    render(
      <HoldToConfirmButton durationMs={600} onConfirm={onConfirm} aria-label="Delete item">
        DELETE
      </HoldToConfirmButton>,
    );

    const btn = screen.getByRole("button", { name: /Delete item/i });
    fireEvent.pointerDown(btn, { button: 0, pointerType: "mouse" });
    expect(btn).toHaveAttribute("data-holding", "true");

    act(() => {
      vi.advanceTimersByTime(600);
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(btn).toHaveAttribute("data-holding", "false");
  });

  it("supports keyboard Space hold", () => {
    const onConfirm = vi.fn();
    render(
      <HoldToConfirmButton durationMs={500} onConfirm={onConfirm} aria-label="Delete row">
        DELETE
      </HoldToConfirmButton>,
    );

    const btn = screen.getByRole("button", { name: /Delete row/i });
    fireEvent.keyDown(btn, { key: " " });
    act(() => {
      vi.advanceTimersByTime(500);
    });

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});

function ToastTrigger() {
  const { toast } = useToast();
  return (
    <div>
      <button type="button" onClick={() => toast({ title: "FIRST", description: "One" })}>
        Add 1
      </button>
      <button
        type="button"
        onClick={() => toast({ variant: "destructive", title: "SECOND", description: "Err" })}
      >
        Add 2
      </button>
    </div>
  );
}

describe("Toaster stack", () => {
  it("stacks newest toast at depth 0 and renders older toasts behind it", () => {
    render(
      <ToastProvider>
        <ToastTrigger />
        <Toaster />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByText("Add 1"));
    fireEvent.click(screen.getByText("Add 2"));

    const first = screen.getByText("FIRST").closest("[data-depth]");
    const second = screen.getByText("SECOND").closest("[data-depth]");
    expect(first).toHaveAttribute("data-depth", "1");
    expect(second).toHaveAttribute("data-depth", "0");
  });
});

describe("SwipeActionRow", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("reveals Edit and Hold-Delete actions via toggle button and triggers callbacks", () => {
    const onEdit = vi.fn();
    const onDelete = vi.fn();
    render(
      <SwipeActionRow
        editLabel="Edit row"
        deleteLabel="Delete row"
        onEdit={onEdit}
        onDelete={onDelete}
        holdDurationMs={500}
      >
        <span>Row content</span>
      </SwipeActionRow>,
    );

    const row = screen.getByText("Row content").closest("[data-swipe-open]");
    expect(row).toHaveAttribute("data-swipe-open", "false");

    fireEvent.click(screen.getByRole("button", { name: /Show row actions/i }));
    expect(row).toHaveAttribute("data-swipe-open", "true");

    fireEvent.click(screen.getByRole("button", { name: /Edit row/i }));
    expect(onEdit).toHaveBeenCalledTimes(1);
    expect(row).toHaveAttribute("data-swipe-open", "false");

    // Re-open and hold to delete
    fireEvent.click(screen.getByRole("button", { name: /Show row actions/i }));
    const deleteBtn = screen.getByRole("button", { name: /Delete row/i });
    fireEvent.pointerDown(deleteBtn, { button: 0, pointerType: "mouse" });
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});

describe("Theme registry", () => {
  it("defines 7 tri-accent palettes and 6 textures with valid guards", () => {
    expect(PALETTES).toHaveLength(7);
    PALETTES.forEach((p) => {
      expect(p.swatches).toHaveLength(3);
      expect(isValidPalette(p.id)).toBe(true);
    });
    expect(isValidPalette("hyper")).toBe(true);
    expect(isValidPalette("flare")).toBe(true);
    expect(isValidPalette("frost")).toBe(true);
    expect(isValidPalette("prism")).toBe(true);
    expect(isValidPalette("unit-01")).toBe(false);
    expect(isValidPalette("angel")).toBe(false);
    expect(isValidPalette("orbit")).toBe(false);
    expect(isValidPalette("crimson")).toBe(false);
    expect(isValidPalette("phosphor")).toBe(false);
    expect(isValidPalette("nonexistent")).toBe(false);

    expect(TEXTURES).toHaveLength(6);
    TEXTURES.forEach((t) => {
      expect(isValidTexture(t.id)).toBe(true);
    });
    expect(isValidTexture("nonexistent")).toBe(false);
  });
});
