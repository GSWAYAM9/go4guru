import Link from "next/link";
import { TOPIC_ROWS, topicLessonHref, type TopicSubject } from "@/lib/landing-data";

const SUBJECT_DOT: Record<TopicSubject, string> = {
  maths: "bg-[#1D4ED8]",
  physics: "bg-[#7C3AED]",
  chemistry: "bg-[#F59E0B]",
  biology: "bg-[#16A34A]",
  social: "bg-[#E11D48]",
};

const SUBJECT_NAME: Record<TopicSubject, string> = {
  maths: "Mathematics",
  physics: "Physics",
  chemistry: "Chemistry",
  biology: "Biology",
  social: "Social Science",
};

/* Faint formulas drifting behind the strip (decoration only; hidden from screen readers). */
const FORMULAS: readonly { text: string; className: string }[] = [
  { text: "F = ma", className: "left-[4%] top-5" },
  { text: "sin²θ + cos²θ = 1", className: "right-[6%] top-6 hidden sm:block" },
  { text: "PV = nRT", className: "right-[8%] bottom-3 sm:left-[38%] sm:right-auto" },
  { text: "x = (−b ± √(b² − 4ac)) / 2a", className: "right-[3%] bottom-2 hidden sm:block" },
];

/**
 * Two rows of topic pills that slide endlessly in opposite directions, fading out at the
 * edges. Pure CSS (no JavaScript): the row's pills are rendered twice and the track moves by
 * exactly half its width, so the loop is seamless. Hovering or focusing pauses it, and with
 * "reduce motion" switched on the pills simply wrap and stay still.
 */
export function TopicMarquee() {
  return (
    <section
      aria-labelledby="topics-title"
      className="relative overflow-hidden border-b border-slate-200 bg-white py-12 sm:py-14"
    >
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        {FORMULAS.map((formula) => (
          <span
            key={formula.text}
            className={`g4g-formula absolute select-none font-serif text-lg italic text-[#0A48CD]/[0.09] sm:text-xl ${formula.className}`}
          >
            {formula.text}
          </span>
        ))}
      </div>

      <div className="relative mx-auto mb-7 max-w-6xl px-4 text-center sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]">
          Learn any chapter
        </p>
        <h2
          id="topics-title"
          className="mt-2 text-2xl font-extrabold tracking-tight text-[#0A48CD] text-balance sm:text-3xl"
        >
          Pick a topic. Your AI teacher explains it on the whiteboard.
        </h2>
      </div>

      <div className="relative space-y-3.5">
        {TOPIC_ROWS.map((row, rowIndex) => (
          <div key={rowIndex} className="g4g-marquee" data-testid="topic-marquee-row">
            <ul
              className={`g4g-marquee-track ${rowIndex % 2 === 1 ? "g4g-marquee-reverse" : ""}`}
              style={{ animationDuration: `${42 + rowIndex * 6}s` }}
            >
              {[0, 1].map((copy) =>
                row.map((topic) => (
                  <li key={`${copy}-${topic.label}`} aria-hidden={copy === 1 ? true : undefined}>
                    <Link
                      href={topicLessonHref(topic.label)}
                      tabIndex={copy === 1 ? -1 : undefined}
                      title={`${SUBJECT_NAME[topic.subject]}: open a whiteboard lesson`}
                      className="group inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-slate-200 bg-white px-5 py-2.5 text-[15px] font-medium text-slate-700 shadow-[0_1px_2px_rgb(15_23_42/0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#1D4ED8]/40 hover:text-[#0A48CD] hover:shadow-[0_8px_20px_-10px_rgb(29_78_216/0.45)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
                    >
                      <span
                        aria-hidden="true"
                        className={`h-2 w-2 shrink-0 rounded-full ${SUBJECT_DOT[topic.subject]}`}
                      />
                      {topic.label}
                      <span
                        aria-hidden="true"
                        className="-ml-1 w-0 overflow-hidden text-[#1D4ED8] opacity-0 transition-all duration-200 group-hover:ml-0 group-hover:w-4 group-hover:opacity-100"
                      >
                        →
                      </span>
                    </Link>
                  </li>
                ))
              )}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
