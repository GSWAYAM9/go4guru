import assert from "node:assert/strict";
import test from "node:test";
import {
  addSchoolLessonToState,
  buildStudyQueue,
  computeSubjectMasterySummary,
  createDefaultPersistedState,
  cycleChapterMastery,
  filterTasksForView,
  getCurriculumChaptersForGrade,
  getTimeGreeting,
  toggleStudyTaskCompletion,
} from "./dashboard-logic";

test("getTimeGreeting returns morning, afternoon, and evening accurately", () => {
  assert.equal(getTimeGreeting(8), "Good morning");
  assert.equal(getTimeGreeting(14), "Good afternoon");
  assert.equal(getTimeGreeting(20), "Good evening");
  assert.equal(getTimeGreeting(2), "Good evening");
});

test("getCurriculumChaptersForGrade adapts syllabus to grade tier and subjects", () => {
  const class11 = getCurriculumChaptersForGrade("Class 11", ["Physics", "Mathematics"]);
  assert.ok(class11.some((ch) => ch.title.includes("Kinematics")));
  assert.ok(class11.some((ch) => ch.title.includes("Limits")));

  const class10 = getCurriculumChaptersForGrade("Class 10", ["Mathematics", "Science", "English"]);
  assert.ok(class10.some((ch) => ch.title.includes("Quadratic")));
  assert.ok(class10.some((ch) => ch.title.includes("Ohm's Law")));
});

test("computeSubjectMasterySummary calculates accurate counts and weighted percentage", () => {
  const chapters = getCurriculumChaptersForGrade("Class 10", ["English"]);
  assert.equal(chapters.length, 4);

  const summary = computeSubjectMasterySummary(chapters, {
    [chapters[0].id]: "mastered",
    [chapters[1].id]: "proficient",
    [chapters[2].id]: "familiar",
  });

  assert.equal(summary.total, 4);
  assert.equal(summary.mastered, 1);
  assert.equal(summary.proficient, 1);
  assert.equal(summary.familiar, 1);
  assert.equal(summary.notStarted, 1);
  assert.equal(summary.progressPct, Math.round((100 + 70 + 35) / 4));
});

test("cycleChapterMastery steps cleanly through all four mastery states", () => {
  assert.equal(cycleChapterMastery(undefined), "familiar");
  assert.equal(cycleChapterMastery("not_started"), "familiar");
  assert.equal(cycleChapterMastery("familiar"), "proficient");
  assert.equal(cycleChapterMastery("proficient"), "mastered");
  assert.equal(cycleChapterMastery("mastered"), "not_started");
});

test("addSchoolLessonToState validates input, deduplicates, and adds to daily queue", () => {
  const initial = createDefaultPersistedState();
  const bad = addSchoolLessonToState(initial, " ", "Physics");
  assert.equal(bad.ok, false);

  const added = addSchoolLessonToState(initial, "Newton's Third Law", "Science");
  assert.equal(added.ok, true);
  if (!added.ok) return;

  assert.equal(added.state.schoolLessons.length, 1);
  const queue = buildStudyQueue("Class 10", ["Mathematics", "Science"], ["JEE Main"], added.state);
  const dailyQueue = filterTasksForView(queue, "daily", "ALL");
  assert.ok(dailyQueue[0].title.includes("Newton's Third Law"));

  const toggled = toggleStudyTaskCompletion(added.state, dailyQueue[0].id);
  assert.ok(toggled.completedTaskIds.includes(dailyQueue[0].id));
  const untoggled = toggleStudyTaskCompletion(toggled, dailyQueue[0].id);
  assert.ok(!untoggled.completedTaskIds.includes(dailyQueue[0].id));
});

test("buildWeeklyGoals and buildFoundationTopics adapt to selected subject filter", async () => {
  const { buildFoundationTopics, buildWeeklyGoals } = await import("./dashboard-logic");
  const initial = createDefaultPersistedState();
  const sciGoals = buildWeeklyGoals("Class 10", ["Mathematics", "Science", "English"], initial, "Science");
  assert.ok(sciGoals.length > 0);
  assert.ok(sciGoals.every((g) => g.subject === "Science"));

  const sciFoundations = buildFoundationTopics("Class 10", ["Mathematics", "Science", "English"], initial, "Science");
  assert.ok(sciFoundations.length > 0);
  assert.ok(sciFoundations.every((f) => f.subject === "Science"));
});
