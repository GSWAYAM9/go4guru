import { DatabaseSync } from "node:sqlite";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(__dirname, "..", "data", "pyq_master.db");

try {
  const db = new DatabaseSync(dbPath, { readOnly: true });
  const row = db.prepare("SELECT COUNT(*) AS total FROM questions").get();
  console.log("Database connection successful! Total questions:", row.total);

  const sample = db.prepare("SELECT id, exam_track, subject, chapter, question_text, correct_answer FROM questions LIMIT 1").get();
  console.log("Sample question:", sample);
  db.close();
} catch (err) {
  console.error("node:sqlite error:", err);
}
