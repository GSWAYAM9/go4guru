import {
  type WhiteboardAction,
  isValidWhiteboardAction,
  reduceWhiteboardActions,
} from "@go4guru/whiteboard-schema";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { WhiteboardCanvas } from "@/components/whiteboard-canvas";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));

vi.mock("@/lib/auth-context", () => ({
  useAuth: () => ({
    token: "test-jwt-token",
    user: {
      id: "u1",
      email: "student@example.com",
      display_name: "Test Student",
      roles: ["student"],
      permissions: ["classroom:create", "classroom:attend", "whiteboard:write", "voice:tts"],
      is_minor: true,
      mfa_enabled: false,
      mfa_verified: false,
      status: "active",
    },
    initializing: false,
    mfaRequired: false,
    clearSession: vi.fn(),
  }),
}));

describe("Phase 4 Whiteboard Schema & Canvas", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("blocks unsafe script payloads and reduces whiteboard opcodes deterministically", () => {
    expect(
      isValidWhiteboardAction({
        id: "xss1",
        opcode: "WRITE_TEXT",
        sequence: 1,
        at_ms: 0,
        aria_summary: "Bad payload",
        payload: { text: "<script>alert(1)</script>" },
      })
    ).toBe(false);

    const actions: WhiteboardAction[] = [
      {
        id: "shape-a",
        opcode: "DRAW_SHAPE",
        sequence: 1,
        at_ms: 0,
        aria_summary: "Primary box",
        payload: { shape: "rect", x: 20, y: 20, w: 120, h: 60 },
      },
      {
        id: "move-a",
        opcode: "MOVE",
        sequence: 2,
        at_ms: 100,
        aria_summary: "Move box",
        payload: { target_id: "shape-a", dx: 40, dy: 15 },
      },
      {
        id: "hl-a",
        opcode: "HIGHLIGHT",
        sequence: 3,
        at_ms: 200,
        aria_summary: "Highlight box",
        payload: { target_id: "shape-a", color: "#f59e0b" },
      },
    ];
    const reduced = reduceWhiteboardActions(actions);
    expect(reduced).toHaveLength(1);
    expect(reduced[0].dx).toBe(40);
    expect(reduced[0].dy).toBe(15);
    expect(reduced[0].highlighted).toBe(true);
  });

  it("renders SVG + KaTeX opcodes and accessible aria_summary list on WhiteboardCanvas", () => {
    render(
      <WhiteboardCanvas
        canUndo={true}
        canRedo={false}
        actions={[
          {
            id: "s1_text",
            opcode: "WRITE_TEXT",
            sequence: 1,
            at_ms: 0,
            aria_summary: "Heading for Parabola Lesson",
            payload: { x: 40, y: 40, text: "Parabola Symmetry" },
          },
          {
            id: "s2_formula",
            opcode: "INSERT_FORMULA",
            sequence: 2,
            at_ms: 0,
            aria_summary: "Formula y equals 0.5 x squared",
            payload: { x: 40, y: 120, latex: "y = 0.5x^2" },
          },
        ]}
      />
    );
    expect(screen.getByText("Parabola Symmetry")).toBeInTheDocument();
    expect(screen.getByText(/Heading for Parabola Lesson/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Undo" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Redo" })).toBeDisabled();
  });

});
