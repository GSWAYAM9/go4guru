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
import { IntroVideo } from "@/components/landing/intro-video";
import { Reveal } from "@/components/landing/reveal";
import { RotatingSubject } from "@/components/landing/rotating-subject";
import { TopicMarquee } from "@/components/landing/topic-marquee";
import { BrandLogo, BrandName } from "@/components/brand/brand";

const SECTION_LABEL = "text-xs font-semibold uppercase tracking-[0.14em] text-[#1D4ED8]";
const SECTION_TITLE = "text-3xl font-extrabold tracking-tight text-[#0A48CD] text-balance";

export function LandingPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <LandingHeader />

      <main id="main-content">
        {/* Hero: what Nilaa AI covers, with a real practice question */}
        <section className="relative isolate overflow-hidden border-b border-slate-200 bg-[#F5F7FC]">
          {/* Decorative backdrop: fading grid and two soft colour glows */}
          <div aria-hidden="true" className="g4g-hero-grid pointer-events-none absolute inset-0 -z-10" />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-32 -top-40 -z-10 h-[28rem] w-[28rem] rounded-full bg-[#1D4ED8]/15 blur-3xl"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-40 right-0 -z-10 h-[24rem] w-[24rem] rounded-full bg-[#84CC16]/20 blur-3xl"
          />

          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1.2fr_1fr] lg:py-20">
            <div className="space-y-6">
              <p className="inline-flex flex-wrap items-center gap-2 rounded-full border border-[#1565E8]/10 bg-white/80 px-3 py-1.5 text-xs font-semibold text-[#0A48CD] shadow-sm backdrop-blur">
                <span className="flex h-2 w-2 rounded-full bg-[#16A34A]" aria-hidden="true" />
                NCERT Class 6–12
                <span className="text-slate-300" aria-hidden="true">|</span>
                <span className="font-medium text-slate-600">CBSE · JEE · NEET</span>
              </p>

              <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-lg font-semibold text-slate-600">
                <span>Meet</span>
                <BrandName className="text-[2.6rem] sm:text-[3.1rem]" />
                <span>— your AI teacher.</span>
              </p>

              <h1 className="text-[2.5rem] font-extrabold leading-[1.06] tracking-tight text-[#0A48CD] sm:text-5xl lg:text-[3.35rem]">
                <span className="sr-only">
                  Master every subject one chapter at a time, with every step checked.
                </span>
                <span aria-hidden="true" className="block">Master</span>
                <RotatingSubject />
                <span aria-hidden="true" className="block">one chapter at&nbsp;a&nbsp;time,</span>
                <span aria-hidden="true" className="mt-1 flex items-center gap-3 text-[0.62em] font-bold text-slate-700">
                  <svg viewBox="0 0 24 24" className="h-[1.1em] w-[1.1em] shrink-0" fill="none">
                    <circle cx="12" cy="12" r="11" fill="#DCFCE7" />
                    <path
                      d="M7 12.5l3.2 3.2L17 9"
                      stroke="#16A34A"
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="g4g-tick-draw"
                    />
                  </svg>
                  with every step checked.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                {TOTAL_CHAPTERS} NCERT chapters and{" "}
                {PRACTICE_QUESTION_COUNT.toLocaleString("en-IN")} auto-marked questions. Get hints
                instead of spoilers on homework, sit timed tests for CBSE boards, JEE and NEET, and
                let parents and teachers follow progress without reading private questions.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 rounded-md bg-[#1565E8] px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_24px_-12px_rgba(10,72,205,0.7)] transition-all hover:-translate-y-0.5 hover:bg-[#0A48CD]"
                >
                  Create a free account
                  <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">→</span>
                </Link>
                <Link
                  href="/curriculum"
                  className="rounded-md border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-[#0A48CD] transition-colors hover:border-[#1565E8]"
                >
                  Browse chapters
                </Link>
              </div>
              <p className="text-xs text-slate-500">
                Nilaa AI · India and the USA · Free monthly credits, no payment
                details asked at sign-up
              </p>
            </div>

            <IntroVideo />
          </div>
        </section>

        {/* Endless two-row topic strip: each pill opens a whiteboard lesson on that topic */}
        <TopicMarquee />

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
            <Reveal className="overflow-hidden rounded-xl border border-slate-200 shadow-[0_20px_45px_-30px_rgb(10_72_205/0.35)]">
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
                      <th scope="row" className="px-4 py-3 font-medium text-[#0A48CD]">
                        {row.subject}
                      </th>
                      <td className="px-4 py-3 text-slate-600">{row.classes}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-700">{row.chapters}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Reveal>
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
              {TOOL_CARDS.map((tool, index) => (
                <li key={tool.id}>
                  <Reveal
                    delayMs={(index % 3) * 90}
                    className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-[#1D4ED8]/30 hover:shadow-[0_22px_45px_-28px_rgb(29_78_216/0.55)]"
                  >
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 top-0 h-1 origin-left scale-x-0 bg-gradient-to-r from-[#1D4ED8] via-[#4F46E5] to-[#16A34A] transition-transform duration-500 group-hover:scale-x-100"
                    />
                    <h3 className="text-lg font-bold text-[#0A48CD]">{tool.title}</h3>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-slate-600">{tool.body}</p>
                    <Link href={tool.href} className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#1D4ED8] hover:underline">
                      {tool.linkLabel}
                      <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
                    </Link>
                  </Reveal>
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
                <li key={stage.id}>
                  <Reveal
                    delayMs={index * 110}
                    className="group relative h-full rounded-xl border border-slate-200 bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_18px_40px_-28px_rgb(10_72_205/0.5)]"
                  >
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#1565E8] text-sm font-bold text-white transition-colors duration-300 group-hover:bg-[#1D4ED8]">
                      {index + 1}
                    </span>
                    <h3 className="mt-3 text-base font-bold text-[#0A48CD]">{stage.title}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">{stage.body}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Exams */}
        <section id="exams" aria-labelledby="exams-title" className="relative scroll-mt-20 overflow-hidden border-y border-[#1565E8]/20 bg-gradient-to-br from-[#0A48CD] via-[#1565E8] to-[#1E90FF] py-16 text-white sm:py-20">
          <div aria-hidden="true" className="pointer-events-none absolute -left-24 bottom-0 h-40 w-[28rem] rounded-full bg-white/15 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 top-6 h-32 w-[24rem] rounded-full bg-white/10 blur-3xl" />
          <div className="relative mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-3">
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-cyan-100">Board, entrance and admission exams</p>
                <h2 id="exams-title" className="text-3xl font-extrabold tracking-tight text-balance">
                  Seven exam tracks, each with its own format.
                </h2>
              </div>
              <Link
                href="/exams"
                className="rounded-md bg-white px-5 py-2.5 text-sm font-semibold text-[#0A48CD] shadow-sm transition-colors hover:bg-sky-50"
              >
                Open exam tracks
              </Link>
            </div>
            <Reveal>
            <ul className="divide-y divide-white/20 rounded-xl border border-white/25 bg-white/[0.06] backdrop-blur-sm">
              {EXAM_TRACKS.map((exam) => (
                <li key={exam.id} className="grid gap-1 px-5 py-4 transition-colors duration-200 hover:bg-white/[0.1] sm:grid-cols-[180px_1fr_1.3fr] sm:items-center sm:gap-6">
                  <span className="font-bold">{exam.title}</span>
                  <span className="text-sm text-sky-100">{exam.papers}</span>
                  <span className="text-sm text-white/90">{exam.focus}</span>
                </li>
              ))}
            </ul>
            </Reveal>
            <p className="text-xs text-sky-100">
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
                Nilaa AI has separate portals for parents, teachers, mentors and school
                administrators. Each one shows only what that role is allowed to see.
              </p>
            </div>
            <div className="grid gap-5 md:grid-cols-3">
              {AUDIENCES.map((group, index) => (
                <Reveal
                  key={group.id}
                  delayMs={index * 100}
                  className="flex flex-col rounded-xl border-t-4 border-[#1D4ED8] bg-[#F5F7FC] p-6 transition-all duration-300 hover:-translate-y-1 hover:bg-white hover:shadow-[0_22px_45px_-30px_rgb(29_78_216/0.55)]"
                >
                  <h3 className="text-lg font-bold text-[#0A48CD]">{group.title}</h3>
                  <ul className="mt-3 flex-1 list-disc space-y-2 pl-5 text-sm text-slate-600">
                    {group.points.map((point) => (
                      <li key={point}>{point}</li>
                    ))}
                  </ul>
                  <Link href={group.href} className="mt-5 text-sm font-semibold text-[#1D4ED8] hover:underline">
                    {group.linkLabel}
                  </Link>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Educational tours: specific to GO4GURU Inc. */}
        <section aria-labelledby="tours-title" className="border-y border-slate-200 bg-[#ECFCCB]/60 py-14">
          <div className="mx-auto flex max-w-6xl flex-col justify-between gap-6 px-4 sm:flex-row sm:items-center sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className={SECTION_LABEL}>Beyond the screen</p>
              <h2 id="tours-title" className="text-2xl font-extrabold tracking-tight text-[#0A48CD]">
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
              className="shrink-0 rounded-md bg-[#1565E8] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A48CD]"
            >
              Tours at go4guru.com ↗
            </a>
          </div>
        </section>

        {/* Plans */}
        <section id="plans" aria-labelledby="plans-title" className="scroll-mt-20 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-3xl space-y-3">
              <p className={SECTION_LABEL}>Nilaa AI Teacher plans</p>
              <h2 id="plans-title" className={SECTION_TITLE}>
                Your personal AI teacher, anytime, anywhere.
              </h2>
              <p className="text-base leading-relaxed text-slate-600">
                All plans include chapter practice, revision cards and homework hints. Higher
                plans add more tutoring time, parent summaries and full mock papers.
              </p>
              <ul aria-label="What every plan includes" className="flex flex-wrap gap-2 pt-1">
                {["Interactive AI teacher", "Digital whiteboard", "Voice learning", "Homework assistance"].map(
                  (item) => (
                    <li
                      key={item}
                      className="rounded-full border border-[#1565E8]/20 bg-[#1565E8]/[0.06] px-3 py-1 text-xs font-semibold text-[#0A48CD]"
                    >
                      {item}
                    </li>
                  )
                )}
              </ul>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-500">
                NCERT · NEET · IIT-JEE <span aria-hidden="true">·</span> A Go4Guru initiative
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
          <div className="grid gap-10 sm:grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_1fr_1fr]">
            <div className="space-y-4">
              <Link href="/" className="inline-flex items-center gap-3 whitespace-nowrap">
                <BrandLogo className="h-11" />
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
            <FooterColumn
              title="Policies"
              links={[
                { href: "/contact", label: "Contact us" },
                { href: "/refund-policy", label: "Refund & cancellation" },
                { href: "/terms", label: "Terms & conditions" },
                { href: "/privacy", label: "Privacy policy" },
              ]}
            />
          </div>

          <div className="mt-12 flex flex-col justify-between gap-3 border-t border-slate-200 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
            <p>
              Nilaa AI is a product of GO4GURU Inc. (USA &amp; India). Independent educational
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
              <a href={link.href} className="hover:text-[#0A48CD]">
                {link.label}
              </a>
            ) : (
              <Link href={link.href} className="hover:text-[#0A48CD]">
                {link.label}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
