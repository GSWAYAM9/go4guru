/** Whiteboard classroom: SAT/ACT track (ADR-040). */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  WhiteboardLaunchCard,
  subjectsForTrack,
} from "@/components/whiteboard/whiteboard-launch-card";
import { buildLessonPrompt } from "@/lib/lesson-generator";
import {
  isSatActTrack,
  satActExamFromLabels,
  satActGuideline,
} from "@/lib/sat-act";

afterEach(() => cleanup());

function renderCard(props: Partial<Parameters<typeof WhiteboardLaunchCard>[0]> = {}) {
  const onStartTopic = vi.fn();
  render(
    <WhiteboardLaunchCard
      studentName="Swayam Gupta"
      initialTopic=""
      starterTopics={[{ topic: "Laws of Motion", subject: "Physics", badge: "Class 9" }]}
      activeSession={null}
      recentSessions={[]}
      onStartTopic={onStartTopic}
      onResumeSaved={() => {}}
      {...props}
    />
  );
  return onStartTopic;
}

function subjectOptions(): string[] {
  return Array.from((screen.getByLabelText(/section:|Subject:/) as HTMLSelectElement).options).map(
    (o) => o.value
  );
}

describe("Whiteboard SAT/ACT track", () => {
  it("starts a typed SAT topic with SAT framing and keeps the chosen section", () => {
    const onStart = renderCard();
    fireEvent.click(screen.getByRole("button", { name: "SAT" }));
    expect(subjectOptions()).toEqual(["Mathematics", "Reading and Writing"]);
    expect(screen.getByText("Popular SAT Topics:")).toBeTruthy();
    expect(screen.getByText("Words in context")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("SAT section:"), {
      target: { value: "Reading and Writing" },
    });
    // "history" would normally be read as Social Science; SAT keeps the chosen section.
    fireEvent.change(screen.getByLabelText("Enter Chapter or Topic:"), {
      target: { value: "Command of evidence in history passages" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Start Interactive Lesson/ }));
    expect(onStart).toHaveBeenCalledWith(
      "Command of evidence in history passages",
      "guided_ai",
      expect.objectContaining({
        targetClass: "SAT",
        difficultyLevel: "college_admission_sat",
        subject: "Reading and Writing",
      })
    );
  });

  it("offers the four ACT sections and ACT starter topics", () => {
    const onStart = renderCard();
    fireEvent.click(screen.getByRole("button", { name: "ACT" }));
    expect(subjectOptions()).toEqual(["Mathematics", "English", "Reading", "Science"]);
    fireEvent.click(screen.getByRole("button", { name: /Reading graphs and data tables/ }));
    expect(onStart).toHaveBeenCalledWith(
      "Reading graphs and data tables",
      "guided_ai",
      expect.objectContaining({ targetClass: "ACT", subject: "Science" })
    );
  });

  it("can open straight on a track from the URL", () => {
    renderCard({ initialTrack: "ACT", initialSubject: "English" });
    expect((screen.getByLabelText("ACT section:") as HTMLSelectElement).value).toBe("English");
  });

  it("keeps the school subjects for class tracks", () => {
    expect(subjectsForTrack("Class 10")).toEqual(["Physics", "Mathematics", "Chemistry", "Biology"]);
  });
});

describe("SAT/ACT lesson prompts", () => {
  it("recognises SAT and ACT labels but not words that contain them", () => {
    expect(isSatActTrack("SAT")).toBe(true);
    expect(satActExamFromLabels("Class 10", "ACT · English, Math, Reading, Science")).toBe("ACT");
    expect(isSatActTrack("Saturday batch", "Actual practice")).toBe(false);
  });

  it("writes SAT guidance without CBSE framing", () => {
    const guideline = satActGuideline("SAT", "Mathematics");
    expect(guideline).toMatch(/digital SAT/);
    expect(guideline).toMatch(/original/);
    const prompt = buildLessonPrompt({
      topic: "Systems of linear equations",
      subject: "Mathematics",
      targetClass: "SAT",
      curriculum: "Digital SAT · College Board",
      difficultyGuideline: guideline,
      language: "English",
      proficiency: "intermediate",
      durationMinutes: 30,
    });
    expect(prompt).toContain("students preparing for the SAT and ACT");
    expect(prompt).toContain("American spelling");
    expect(prompt).not.toContain("CBSE/NCERT");
  });
});
