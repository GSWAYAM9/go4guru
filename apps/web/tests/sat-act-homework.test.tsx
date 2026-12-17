/** Homework AI: SAT/ACT choice (ADR-040). */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeworkUploaderPanel } from "@/components/homework/homework-uploader-panel";

afterEach(() => cleanup());

function subjectValues(): string[] {
  return Array.from((screen.getByLabelText("Subject") as HTMLSelectElement).options).map(
    (o) => o.value
  );
}

describe("Homework AI SAT/ACT", () => {
  it("narrows subjects to the test's sections and sends the exam track", async () => {
    const onSubmit = vi.fn<(payload: Record<string, unknown>) => Promise<boolean>>(async () => true);
    render(<HomeworkUploaderPanel submitting={false} onSubmit={onSubmit} />);
    expect(subjectValues()).toContain("social_science");

    fireEvent.change(screen.getByLabelText("Subject"), { target: { value: "physics" } });
    fireEvent.change(screen.getByLabelText("Preparing for"), { target: { value: "SAT" } });
    expect(subjectValues()).toEqual(["auto", "mathematics", "english"]);
    // Physics is not an SAT section, so the choice falls back to auto-detect.
    expect((screen.getByLabelText("Subject") as HTMLSelectElement).value).toBe("auto");

    fireEvent.change(screen.getByLabelText("Preparing for"), { target: { value: "ACT" } });
    expect(subjectValues()).toEqual(["auto", "mathematics", "physics", "chemistry", "english"]);

    const file = new File(["Question: 2x = 6\nx = 3"], "q.txt", { type: "text/plain" });
    fireEvent.change(document.getElementById("homework-file-input")!, { target: { files: [file] } });
    fireEvent.click(screen.getByRole("button", { name: "Upload & Check Every Question" }));
    await waitFor(() => expect(onSubmit).toHaveBeenCalled());
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ exam_track: "ACT", selected_subject: "auto" });
  });
});
