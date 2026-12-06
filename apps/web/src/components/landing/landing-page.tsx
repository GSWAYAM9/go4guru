import Link from "next/link";
import {
  AUDIENCES,
  COVERAGE,
  EXAM_TRACKS,
  PRACTICE_QUESTION_COUNT,
  PROGRESS_STAGES,
  TOOL_CARDS,
  TOTAL_CHAPTERS,
} from "@/lib/landing-data";
import { FaqAccordion, PricingSection } from "@/components/landing/interactive-sections";
import { LandingHeader } from "@/components/landing/landing-header";
import { PracticePreview } from "@/components/landing/practice-preview";

const SECTION_LABEL = "text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]";
const SECTION_TITLE = "text-3xl font-extrabold tracking-tight text-[#0B104A] text-balance";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingHeader />

      <main id="main-content">
        {/* Hero: what Go4Guru covers, with a real practice question */}
        <section className="border-b border-slate-200 bg-[#F5F7FC]">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:py-20">
            <div className="space-y-6">
              <p className="text-sm font-medium text-slate-600">
                Go4Guru by GO4GURU Inc. · Tutoring for Classes 6–12 in India and the USA
              </p>
              <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-[#0B104A] text-balance sm:text-5xl">
                Every NCERT chapter from Class 6 to 12, with practice that checks your working.
              </h1>
              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Practise chapter by chapter, get hints instead of spoilers on homework, and
                prepare for CBSE boards, JEE and NEET with timed tests. Parents and teachers
                can follow progress without reading a student&rsquo;s private questions.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="rounded-md bg-[#0B104A] px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-[#17217A]"
                >
                  Create a free account
                </Link>
                <Link
                  href="/curriculum"
                  className="rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0B104A] transition-colors hover:border-[#0B104A]"
                >
                  Browse chapters
                </Link>
              </div>
              <p className="text-xs text-slate-500">
                Free monthly credits to try it · No payment details asked at sign-up
              </p>
            </div>

            <PracticePreview />
          </div>
        </section>

        {/* Coverage: real numbers from the seeded curriculum and question pack */}
        <section aria-labelledby="coverage-title" className="py-16 sm:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
            <div className="space-y-4">
              <p className={SECTION_LABEL}>Syllabus coverage</p>
              <h2 id="coverage-title" className={SECTION_TITLE}>
                {TOTAL_CHAPTERS} chapters. {PRACTICE_QUESTION_COUNT.toLocaleString("en-IN")} practice
                questions.
              </h2>
              <p className="text-base leading-relaxed text-slate-600">
                Every chapter has at least 100 auto-marked questions across easy, medium and
                hard levels. Questions are filed under their NCERT chapter so your results
                build a picture of each chapter, not just a total score.
              </p>
              <Link href="/curriculum" className="inline-block text-sm font-semibold text-[#1D4ED8] hover:underline">
                See the full chapter list
              </Link>
            </div>
            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Chapters covered by subject</caption>
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Subject</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Classes</th>
                    <th scope="col" className="px-4 py-3 text-right font-semibold">Chapters</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {COVERAGE.map((row) => (
                    <tr key={row.subject}>
                      <th scope="row" className="px-4 py-3 font-medium text-[#0B104A]">
                        {row.subject}
                      </th>
                      <td className="px-4 py-3 text-slate-600">{row.classes}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">{row.chapters}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* Tools */}
        <section id="tools" aria-labelledby="tools-title" className="scroll-mt-20 border-y border-slate-200 bg-[#F5F7FC] py-16 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className={SECTION_LABEL}>What you can use</p>
              <h2 id="tools-title" className={SECTION_TITLE}>
                Six study tools that share one record of your progress.
              </h2>
            </div>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {TOOL_CARDS.map((tool) => (
                <li key={tool.id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-6">
                  <h3 className="text-lg font-bold text-[#0B104A]">{tool.title}</h3>
                  <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{tool.body}</p>
                  <Link href={tool.href} className="mt-4 text-sm font-semibold text-[#1D4ED8] hover:underline">
                    {tool.linkLabel}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* How progress is tracked: describes the real mastery engine */}
        <section aria-labelledby="progress-title" className="py-16 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className={SECTION_LABEL}>How progress is tracked</p>
              <h2 id="progress-title" className={SECTION_TITLE}>
                Your answers decide what you study next.
              </h2>
            </div>
            <ol className="grid gap-4 md:grid-cols-5">
              {PROGRESS_STAGES.map((stage, index) => (
                <li key={stage.id} className="relative rounded-xl border border-slate-200 bg-white p-5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0B104A] text-sm font-bold text-white">
                    {index + 1}
                  </span>
                  <h3 className="mt-3 text-base font-bold text-[#0B104A]">{stage.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-slate-600">{stage.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Exams */}
        <section id="exams" aria-labelledby="exams-title" className="scroll-mt-20 border-y border-slate-200 bg-[#0B104A] py-16 text-white sm:py-20">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A6F038]">Board and entrance exams</p>
                <h2 id="exams-title" className="text-3xl font-extrabold tracking-tight text-balance">
                  Five exam tracks, each with its own marking scheme.
                </h2>
              </div>
              <Link
                href="/exams"
                className="rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-[#0B104A] transition-colors hover:bg-[#ECFCCB]"
              >
                Open exam tracks
              </Link>
            </div>
            <ul className="divide-y divide-white/15 rounded-xl border border-white/15">
              {EXAM_TRACKS.map((exam) => (
                <li key={exam.id} className="grid gap-1 px-5 py-4 sm:grid-cols-[180px_1fr_1.3fr] sm:items-center sm:gap-6">
                  <span className="font-bold">{exam.title}</span>
                  <span className="text-sm text-slate-300">{exam.papers}</span>
                  <span className="text-sm text-slate-200">{exam.focus}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-slate-300">
              Previous-year questions are labelled only when the exam, year and source have been
              verified. Practice questions written with AI help are never labelled as past papers.
            </p>
          </div>
        </section>

        {/* Parents, teachers, schools */}
        <section id="families" aria-labelledby="families-title" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className={SECTION_LABEL}>Parents, teachers and schools</p>
              <h2 id="families-title" className={SECTION_TITLE}>
                The adults around a student each get their own view.
              </h2>
              <p className="text-base leading-relaxed text-slate-600">
                Go4Guru has separate portals for parents, teachers, mentors and school
                administrators. Each one shows only what that role is allowed to see.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {AUDIENCES.map((group) => (
                <div key={group.id} className="flex flex-col rounded-xl border-t-4 border-[#1D4ED8] bg-[#F5F7FC] p-6">
                  <h3 className="text-lg font-bold text-[#0B104A]">{group.title}</h3>
                  <ul className="mt-3 flex-1 list-disc space-y-2 pl-5 text-sm text-slate-600">
                    {group.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  <Link href={group.href} className="mt-5 text-sm font-semibold text-[#1D4ED8] hover:underline">
                    {group.linkLabel}
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Educational tours: specific to GO4GURU Inc. */}
        <section aria-labelledby="tours-title" className="border-y border-slate-200 bg-[#ECFCCB]/60 py-14">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className={SECTION_LABEL}>Beyond the screen</p>
              <h2 id="tours-title" className="text-2xl font-extrabold tracking-tight text-[#0B104A]">
                GO4GURU Inc. also runs international educational tours.
              </h2>
              <p className="text-sm leading-relaxed text-slate-700">
                School groups and families can join STEM and university tours, including NASA
                Space Camp programmes. Tour dates and details are on our main website.
              </p>
            </div>
            <a
              href="https://www.go4guru.com"
              target="_blank"
              rel="noreferrer"
              className="shrink-0 rounded-md bg-[#0B104A] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#17217A]"
            >
              Tours at go4guru.com ↗
            </a>
          </div>
        </section>

        {/* Plans */}
        <section id="plans" aria-labelledby="plans-title" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-3">
              <p className={SECTION_LABEL}>Plans in USD and INR</p>
              <h2 id="plans-title" className={SECTION_TITLE}>
                Pick a plan by how often you study.
              </h2>
              <p className="text-base leading-relaxed text-slate-600">
                All plans include chapter practice, revision cards and homework hints. Higher
                plans add more tutoring time, parent summaries and full mock papers.
              </p>
            </div>
            <PricingSection />
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" aria-labelledby="faq-title" className="scroll-mt-20 border-t border-slate-200 bg-[#F5F7FC] py-16 sm:py-20">
          <div className="mx-auto max-w-4xl space-y-8 px-4 sm:px-6">
            <div className="space-y-2">
              <p className={SECTION_LABEL}>Questions</p>
              <h2 id="faq-title" className={SECTION_TITLE}>
                Common questions
              </h2>
            </div>
            <FaqAccordion />
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-white pb-10 pt-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div className="space-y-4">
              <Link href="/" className="inline-flex items-center gap-3 whitespace-nowrap">
                <img
                  src="/assets/aistudio/image_2e20d262.png"
                  alt="Go4Guru logo"
                  referrerPolicy="no-referrer"
                  className="h-9 w-[84px] rounded-lg bg-[#090B46] object-cover object-center"
                />
                <span className="text-xl font-extrabold text-[#0B104A]">Go4Guru</span>
              </Link>
              <p className="max-w-xs text-sm leading-relaxed text-slate-600">
                Online tutoring and international educational tours by GO4GURU Inc., for
                students and schools in the USA and India.
              </p>
              <p className="text-xs font-medium text-slate-500">
                Main website:{" "}
                <a
                  href="https://www.go4guru.com"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#1D4ED8] underline-offset-4 hover:underline"
                >
                  www.go4guru.com
                </a>
              </p>
            </div>

            <FooterColumn
              title="Study"
              links={[
                { href: "/practice", label: "Chapter practice" },
                { href: "/pyq", label: "Question bank" },
                { href: "/homework", label: "Homework help" },
                { href: "/tutor", label: "AI tutor" },
                { href: "/exams", label: "Exam tracks" },
              ]}
            />
            <FooterColumn
              title="Portals"
              links={[
                { href: "/parent", label: "Parents" },
                { href: "/teacher", label: "Teachers" },
                { href: "/mentor", label: "Mentors" },
                { href: "/institution", label: "Schools" },
                { href: "/languages", label: "Language settings" },
              ]}
            />
            <FooterColumn
              title="Account"
              links={[
                { href: "/register", label: "Create an account" },
                { href: "/login", label: "Log in" },
                { href: "/dashboard", label: "Dashboard" },
                { href: "#faq", label: "FAQ" },
              ]}
            />
          </div>

          <div className="mt-12 flex flex-col justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
            <p>
              Go4Guru is a product of GO4GURU Inc. (USA &amp; India). Independent educational
              platform; not endorsed by or affiliated with NCERT, CBSE, NTA, or College Board.
            </p>
            <p className="shrink-0">© {new Date().getFullYear()} GO4GURU Inc. All rights reserved.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly { href: string; label: string }[];
}) {
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
      <ul className="space-y-2.5 text-slate-700">
        {links.map((link) => (
          <li key={link.href}>
            {link.href.startsWith("#") ? (
              <a href={link.href} className="hover:text-[#0B104A]">
                {link.label}
              </a>
            ) : (
              <Link href={link.href} className="hover:text-[#0B104A]">
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
