import assert from "node:assert/strict";
import test from "node:test";
import { isValidWhiteboardAction } from "@go4guru/whiteboard-schema";
import {
  buildSmoothSvgPath,
  buildWhiteboardDoubtResponse,
  formatLessonNotesMarkdown,
  formatSessionTimer,
  generateWhiteboardLesson,
  getKaraokeCaptionState,
  getStarterTopicsForProfile,
} from "./whiteboard-engine";

test("generateWhiteboardLesson produces schema-valid actions for every built-in and custom topic", () => {
  const topics = [
    "Real Numbers",
    "Quadratic Equations",
    "Chemical Reactions and Equations",
    "Photosynthesis",
    "Ohm's Law & Circuits",
    "English skills",
    "Trigonometric Identities",
  ];

  for (const topic of topics) {
    const lesson = generateWhiteboardLesson(topic, {
      studentName: "Aarav",
      gradeLabel: "Class 10 · CBSE",
      language: "English",
    });

    assert.ok(lesson.segments.length >= 2, `Expected >=2 segments for ${topic}`);
    assert.ok(lesson.displayTitle.length > 0);

    for (const seg of lesson.segments) {
      assert.ok(seg.spokenText.length > 20);
      assert.ok(seg.actions.length > 0);
      for (const action of seg.actions) {
        assert.equal(
          isValidWhiteboardAction(action),
          true,
          `Invalid WhiteboardAction ${action.id} in topic ${topic}`
        );
      }
    }
  }
});

test("generateWhiteboardLesson personalizes greeting by student name and teaching language", () => {
  const hindi = generateWhiteboardLesson("Real Numbers", {
    studentName: "Priya",
    language: "Hindi",
  });
  assert.match(hindi.segments[0].spokenText, /नमस्ते Priya/);

  const hinglish = generateWhiteboardLesson("Photosynthesis", {
    studentName: "Rohan",
    language: "Hinglish",
  });
  assert.match(hinglish.segments[0].spokenText, /Hello Rohan! Aaj hum/);
});

test("getKaraokeCaptionState highlights words proportionally from start to end", () => {
  const text = "Hello, SWAYAM! Today, we're going to explore Real Numbers.";
  const start = getKaraokeCaptionState(text, 0);
  assert.equal(start.words.length, 9);
  assert.equal(start.activeWordIndex, 0);

  const mid = getKaraokeCaptionState(text, 0.5);
  assert.equal(mid.activeWordIndex, 4);

  const end = getKaraokeCaptionState(text, 1.5);
  assert.equal(end.activeWordIndex, 8);

  const empty = getKaraokeCaptionState("   ", 0.5);
  assert.equal(empty.activeWordIndex, -1);
});

test("formatSessionTimer formats mm:ss cleanly and clamps negative values", () => {
  assert.equal(formatSessionTimer(1800), "30:00");
  assert.equal(formatSessionTimer(1777), "29:37");
  assert.equal(formatSessionTimer(5), "00:05");
  assert.equal(formatSessionTimer(-12), "00:00");
});

test("buildWhiteboardDoubtResponse handles explain, example, homework Socratic hint, and custom Q&A", () => {
  const lesson = generateWhiteboardLesson("Real Numbers", {
    studentName: "Swayam",
  });

  const explain = buildWhiteboardDoubtResponse({
    lesson,
    segmentIndex: 1,
    prompt: "",
    mode: "explain_last_step",
    existingCustomCount: 0,
  });
  assert.equal(explain.studentLabel, "Explain the last step");
  assert.equal(isValidWhiteboardAction(explain.boardAction), true);

  const example = buildWhiteboardDoubtResponse({
    lesson,
    segmentIndex: 1,
    prompt: "",
    mode: "show_example",
    existingCustomCount: 1,
  });
  assert.match(example.tutorReply, /HCF/);
  assert.equal(isValidWhiteboardAction(example.boardAction), true);

  const hw = buildWhiteboardDoubtResponse({
    lesson,
    segmentIndex: 0,
    prompt: "Prove that 3 + 2√5 is irrational",
    mode: "homework",
    existingCustomCount: 2,
  });
  assert.match(hw.tutorReply, /Hint 1/);
  assert.equal(isValidWhiteboardAction(hw.boardAction), true);
});

test("buildSmoothSvgPath creates valid SVG path strings for 0, 1, and multi-point strokes", () => {
  assert.equal(buildSmoothSvgPath([]), "");
  assert.match(buildSmoothSvgPath([{ x: 10, y: 20 }]), /^M 10\.0 20\.0 L /);
  const smooth = buildSmoothSvgPath([
    { x: 0, y: 0 },
    { x: 20, y: 10 },
    { x: 40, y: 30 },
  ]);
  assert.match(smooth, /^M 0\.0 0\.0 Q 20\.0 10\.0/);
  assert.match(smooth, /L 40\.0 30\.0$/);
});

test("formatLessonNotesMarkdown exports clean markdown with formulas and metadata", () => {
  const lesson = generateWhiteboardLesson("Quadratic Equations", {
    studentName: "Ananya",
  });
  const md = formatLessonNotesMarkdown(
    lesson,
    [
      {
        id: "n1",
        role: "tutor",
        title: "Shape of a Parabola",
        text: "Roots are x-intercepts.",
        formulaLatex: "x^2 - 2x - 3 = 0",
        createdAt: "2026-11-28T00:00:00.000Z",
      },
      {
        id: "n2",
        role: "student",
        text: "Why is vertex at x = 1?",
        createdAt: "2026-11-28T00:01:00.000Z",
      },
    ],
    "English"
  );

  assert.match(md, /# Nilaa AI Lesson Notes — Quadratic Equations & Parabolas/);
  assert.match(md, /\$\$x\^2 - 2x - 3 = 0\$\$/);
  assert.match(md, /\*\*You asked\*\*/);
});

test("getStarterTopicsForProfile prioritizes matching student subjects", () => {
  const topics = getStarterTopicsForProfile("Class 10 · CBSE", [
    "Science",
    "English",
  ]);
  assert.equal(topics.length, 6);
  assert.equal(topics[0].subject, "Science");
});
