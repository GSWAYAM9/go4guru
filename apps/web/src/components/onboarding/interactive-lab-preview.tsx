"use client";

import { useMemo, useState } from "react";
import {
  getRecommendedLabMode,
  LANGUAGE_OPTIONS,
} from "@/lib/onboarding-logic";

interface InteractiveLabPreviewProps {
  gradeLabel: string;
  board: string;
  exams: string[];
  subjects: string[];
  schoolName: string;
  city: string;
  languages: string[];
}

export function InteractiveLabPreview({
  gradeLabel,
  board,
  exams,
  subjects,
  schoolName,
  city,
  languages,
}: InteractiveLabPreviewProps) {
  const recommended = getRecommendedLabMode(gradeLabel, subjects);
  const [manualLab, setManualLab] = useState<"projectile" | "geometry" | null>(
    null
  );
  const activeLab = manualLab ?? recommended;

  // Projectile motion interactive parameters
  const [angleDeg, setAngleDeg] = useState(45);
  const [speedMs, setSpeedMs] = useState(22);
  const [physicsGuess, setPhysicsGuess] = useState<number | null>(null);

  // Geometry interactive parameters
  const [sideA, setSideA] = useState(6);
  const [sideB, setSideB] = useState(8);
  const [mathGuess, setMathGuess] = useState<number | null>(null);

  // Compute projectile trajectory coordinates in SVG viewBox (0..420 x 0..195)
  const projectile = useMemo(() => {
    const g = 9.81;
    const rad = (angleDeg * Math.PI) / 180;
    const vx = speedMs * Math.cos(rad);
    const vy = speedMs * Math.sin(rad);
    const flightTime = (2 * vy) / g;
    const range = (speedMs * speedMs * Math.sin(2 * rad)) / g;
    const maxHeight = (vy * vy) / (2 * g);

    // Fixed world scale so changing sliders visibly shifts the arc while filling the board crisply
    const maxWorldX = 85;
    const maxWorldY = 34;
    const originX = 36;
    const groundY = 166;
    const plotW = 356;
    const plotH = 136;

    const points: string[] = [];
    const steps = 40;
    for (let i = 0; i <= steps; i += 1) {
      const t = (flightTime * i) / steps;
      const wx = vx * t;
      const wy = Math.max(0, vy * t - 0.5 * g * t * t);
      const sx = originX + Math.min(1, wx / maxWorldX) * plotW;
      const sy = groundY - Math.min(1, wy / maxWorldY) * plotH;
      points.push(`${sx.toFixed(1)},${sy.toFixed(1)}`);
    }

    const peakX = originX + Math.min(1, (range / 2) / maxWorldX) * plotW;
    const peakY = groundY - Math.min(1, maxHeight / maxWorldY) * plotH;
    const landX = originX + Math.min(1, range / maxWorldX) * plotW;

    const arrowLen = 38;
    const vecEndX = originX + Math.cos(rad) * arrowLen;
    const vecEndY = groundY - Math.sin(rad) * arrowLen;

    return {
      range,
      maxHeight,
      flightTime,
      pathD: `M ${points.join(" L ")}`,
      originX,
      groundY,
      peakX,
      peakY,
      landX,
      vecEndX,
      vecEndY,
    };
  }, [angleDeg, speedMs]);

  const geometry = useMemo(() => {
    const c = Math.sqrt(sideA * sideA + sideB * sideB);
    const scale = 9.5;
    const originX = 135;
    const originY = 154;
    const basePx = sideA * scale;
    const heightPx = sideB * scale;
    return {
      c,
      areaA: sideA * sideA,
      areaB: sideB * sideB,
      areaC: sideA * sideA + sideB * sideB,
      originX,
      originY,
      basePx,
      heightPx,
    };
  }, [sideA, sideB]);

  const primaryLangTitle =
    LANGUAGE_OPTIONS.find((l) => l.code === languages[0])?.title ?? "English";

  const summaryParts = [
    gradeLabel || "Grades 3–12",
    board || "CBSE · ICSE · US & IB",
    exams.length > 0 ? exams.slice(0, 2).join(", ") : null,
    subjects.length > 0
      ? subjects.slice(0, 3).join(", ") +
        (subjects.length > 3 ? ` +${subjects.length - 3}` : "")
      : null,
    schoolName ? (city ? `${schoolName}, ${city}` : schoolName) : null,
    primaryLangTitle,
  ].filter(Boolean) as string[];

  return (
    <aside
      aria-label="Interactive Nilaa AI Whiteboard Preview"
      className="relative flex flex-col justify-between bg-[#EEF3FF] px-6 py-8 sm:px-10 lg:min-h-screen lg:px-12 lg:py-10"
      style={{
        backgroundImage:
          "radial-gradient(rgba(10, 72, 205, 0.08) 1px, transparent 1px)",
        backgroundSize: "20px 20px",
      }}
    >
      <div className="mx-auto w-full max-w-xl">
        <p className="text-xs font-semibold tracking-wide text-[#1D4ED8]">
          Grades 3 to 12 · India &amp; USA · Live Interactive Whiteboard
        </p>

        <h2
          className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-[#0A48CD] sm:text-4xl"
          style={{ textWrap: "balance" }}
        >
          Learn interactively,{" "}
          <span className="italic text-[#1D4ED8]">step by step.</span>
        </h2>

        <p className="mt-3 max-w-lg text-sm leading-relaxed text-slate-600 sm:text-base">
          Nilaa AI sketches live models on a shared whiteboard, explains in your
          preferred language, and checks understanding before moving ahead. Try
          the mini-board below while you set up your workspace.
        </p>

        {/* Interactive Lab Switcher */}
        <div className="mt-6 flex items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Choose interactive preview lab"
            className="inline-flex rounded-lg bg-white/80 p-1 shadow-xs ring-1 ring-slate-200/80"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeLab === "projectile"}
              onClick={() => setManualLab("projectile")}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeLab === "projectile"
                  ? "bg-[#1565E8] text-white"
                  : "text-slate-600 hover:text-[#0A48CD]"
              }`}
            >
              Physics: Motion Lab
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeLab === "geometry"}
              onClick={() => setManualLab("geometry")}
              className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                activeLab === "geometry"
                  ? "bg-[#1565E8] text-white"
                  : "text-slate-600 hover:text-[#0A48CD]"
              }`}
            >
              Math: Pythagoras Board
            </button>
          </div>
          <span className="text-xs font-medium text-slate-500">
            Interactive sandbox
          </span>
        </div>

        {/* Whiteboard Card */}
        <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
            <div>
              <p className="text-sm font-semibold text-[#0A48CD]">
                {activeLab === "projectile"
                  ? "How launch angle changes projectile range"
                  : "Visualizing right triangles & area squares"}
              </p>
              <p className="text-xs text-slate-500">
                {activeLab === "projectile"
                  ? `${gradeLabel || "Class 9–12"} · Physics · Interactive Board`
                  : `${gradeLabel || "Class 6–10"} · Mathematics · Interactive Board`}
              </p>
            </div>
            <span className="font-mono text-xs font-medium text-[#1D4ED8] tabular-nums">
              {activeLab === "projectile" ? "g = 9.81 m/s²" : "a² + b² = c²"}
            </span>
          </div>

          {/* Live SVG Canvas */}
          <div className="bg-[#FAFBFD] px-4 py-3">
            {activeLab === "projectile" ? (
              <svg
                viewBox="0 0 420 195"
                className="h-44 w-full select-none"
                role="img"
                aria-label={`Projectile motion arc launched at ${angleDeg} degrees and ${speedMs} meters per second`}
              >
                {/* Coordinate grid lines */}
                {[40, 82, 124].map((y) => (
                  <line
                    key={y}
                    x1="36"
                    y1={y}
                    x2="396"
                    y2={y}
                    stroke="#E2E8F0"
                    strokeDasharray="3 4"
                  />
                ))}
                {/* Axes */}
                <line
                  x1="36"
                  y1="22"
                  x2="36"
                  y2="166"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                />
                <line
                  x1="36"
                  y1="166"
                  x2="398"
                  y2="166"
                  stroke="#94A3B8"
                  strokeWidth="1.5"
                />
                <text
                  x="10"
                  y="32"
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  y(m)
                </text>
                <text
                  x="374"
                  y="182"
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="monospace"
                >
                  x(m)
                </text>

                {/* Peak height guide */}
                <line
                  x1={projectile.peakX}
                  y1={projectile.peakY}
                  x2={projectile.peakX}
                  y2={projectile.groundY}
                  stroke="#D97706"
                  strokeDasharray="4 3"
                  strokeWidth="1.25"
                />

                {/* Trajectory path */}
                <path
                  d={projectile.pathD}
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="3"
                  strokeLinecap="round"
                />

                {/* Launch velocity vector */}
                <line
                  x1={projectile.originX}
                  y1={projectile.groundY}
                  x2={projectile.vecEndX}
                  y2={projectile.vecEndY}
                  stroke="#D97706"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                />
                <circle
                  cx={projectile.originX}
                  cy={projectile.groundY}
                  r="4.5"
                  fill="#0A48CD"
                />

                {/* Peak marker */}
                <circle
                  cx={projectile.peakX}
                  cy={projectile.peakY}
                  r="4.5"
                  fill="#D97706"
                />
                <text
                  x={Math.min(320, Math.max(44, projectile.peakX - 24))}
                  y={Math.max(18, projectile.peakY - 10)}
                  fill="#92400E"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  H = {projectile.maxHeight.toFixed(1)}m
                </text>

                {/* Landing marker */}
                <circle
                  cx={projectile.landX}
                  cy={projectile.groundY}
                  r="4.5"
                  fill="#059669"
                />
                <text
                  x={Math.min(325, Math.max(55, projectile.landX - 30))}
                  y="183"
                  fill="#065F46"
                  fontSize="10.5"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  R = {projectile.range.toFixed(1)}m
                </text>
              </svg>
            ) : (
              <svg
                viewBox="0 0 420 195"
                className="h-44 w-full select-none"
                role="img"
                aria-label={`Right triangle with base ${sideA}, height ${sideB}, and hypotenuse ${geometry.c.toFixed(2)}`}
              >
                {/* Area square on height (side B) */}
                <rect
                  x={geometry.originX - geometry.heightPx}
                  y={geometry.originY - geometry.heightPx}
                  width={geometry.heightPx}
                  height={geometry.heightPx}
                  fill="#FEF3C7"
                  stroke="#D97706"
                  strokeWidth="1.5"
                />
                <text
                  x={geometry.originX - geometry.heightPx / 2}
                  y={geometry.originY - geometry.heightPx / 2 + 4}
                  textAnchor="middle"
                  fill="#92400E"
                  fontSize="11"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  b²={geometry.areaB}
                </text>

                {/* Right triangle */}
                <polygon
                  points={`${geometry.originX},${geometry.originY} ${geometry.originX + geometry.basePx},${geometry.originY} ${geometry.originX},${geometry.originY - geometry.heightPx}`}
                  fill="#DBEAFE"
                  stroke="#1D4ED8"
                  strokeWidth="2.5"
                  strokeLinejoin="round"
                />

                {/* Right angle box */}
                <rect
                  x={geometry.originX}
                  y={geometry.originY - 12}
                  width="12"
                  height="12"
                  fill="none"
                  stroke="#0A48CD"
                  strokeWidth="1.25"
                />

                {/* Labels */}
                <text
                  x={geometry.originX + geometry.basePx / 2}
                  y={geometry.originY + 18}
                  textAnchor="middle"
                  fill="#0A48CD"
                  fontSize="11.5"
                  fontWeight="600"
                  fontFamily="monospace"
                >
                  a = {sideA} (a² = {geometry.areaA})
                </text>
                <text
                  x={geometry.originX + geometry.basePx / 2 + 26}
                  y={geometry.originY - geometry.heightPx / 2 - 6}
                  fill="#1D4ED8"
                  fontSize="12"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  c = {geometry.c.toFixed(2)}
                </text>
                <text
                  x="290"
                  y="44"
                  fill="#334155"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  c² = {geometry.areaA} + {geometry.areaB}
                </text>
                <text
                  x="290"
                  y="62"
                  fill="#0A48CD"
                  fontSize="11.5"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  c² = {geometry.areaC}
                </text>
              </svg>
            )}
          </div>

          {/* Interactive Sliders */}
          <div className="grid grid-cols-2 gap-4 border-t border-slate-100 bg-white px-5 py-3.5">
            {activeLab === "projectile" ? (
              <>
                <label className="block">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>Launch Angle</span>
                    <span className="font-mono font-semibold text-[#0A48CD] tabular-nums">
                      {angleDeg}°
                    </span>
                  </div>
                  <input
                    type="range"
                    min={15}
                    max={75}
                    step={1}
                    value={angleDeg}
                    onChange={(e) => setAngleDeg(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#1D4ED8]"
                    aria-label="Launch angle in degrees"
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>Initial Speed</span>
                    <span className="font-mono font-semibold text-[#0A48CD] tabular-nums">
                      {speedMs} m/s
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={32}
                    step={1}
                    value={speedMs}
                    onChange={(e) => setSpeedMs(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#1D4ED8]"
                    aria-label="Initial speed in meters per second"
                  />
                </label>
              </>
            ) : (
              <>
                <label className="block">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>Base (a)</span>
                    <span className="font-mono font-semibold text-[#0A48CD] tabular-nums">
                      {sideA} units
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={12}
                    step={1}
                    value={sideA}
                    onChange={(e) => setSideA(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#1D4ED8]"
                    aria-label="Triangle base a"
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>Height (b)</span>
                    <span className="font-mono font-semibold text-[#0A48CD] tabular-nums">
                      {sideB} units
                    </span>
                  </div>
                  <input
                    type="range"
                    min={3}
                    max={11}
                    step={1}
                    value={sideB}
                    onChange={(e) => setSideB(Number(e.target.value))}
                    className="mt-1.5 w-full accent-[#1D4ED8]"
                    aria-label="Triangle height b"
                  />
                </label>
              </>
            )}
          </div>

          {/* Interactive Tutor Quick-Check */}
          <div className="border-t border-slate-100 bg-slate-50/70 px-5 py-3.5">
            <p className="text-xs font-semibold text-[#0A48CD]">
              Nilaa AI Tutor Check-In
            </p>
            {activeLab === "projectile" ? (
              <>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  &ldquo;Which launch angle gives the maximum horizontal range on
                  flat ground? Test it with the slider, then pick below.&rdquo;
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[30, 45, 60].map((opt) => {
                    const selected = physicsGuess === opt;
                    const correct = opt === 45;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setPhysicsGuess(opt);
                          setAngleDeg(opt);
                        }}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition tabular-nums ${
                          selected
                            ? correct
                              ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                              : "border-amber-600 bg-amber-50 text-amber-900"
                            : "border-slate-200 bg-white text-slate-700 hover:border-[#1D4ED8] hover:text-[#0A48CD]"
                        }`}
                      >
                        {opt}°
                      </button>
                    );
                  })}
                </div>
                {physicsGuess !== null ? (
                  <p
                    role="status"
                    className={`mt-2 text-xs font-medium ${
                      physicsGuess === 45
                        ? "text-emerald-800"
                        : "text-amber-800"
                    }`}
                  >
                    {physicsGuess === 45
                      ? "Correct — sin(2θ) peaks at 90°, giving maximum range at 45°."
                      : `Notice at ${physicsGuess}°, range is ${projectile.range.toFixed(1)}m. Try 45° to compare!`}
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p className="mt-1 text-xs leading-relaxed text-slate-700">
                  &ldquo;When base a = 6 and height b = 8, what is the hypotenuse
                  c?&rdquo;
                </p>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {[10, 12, 14].map((opt) => {
                    const selected = mathGuess === opt;
                    const correct = opt === 10;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => {
                          setMathGuess(opt);
                          setSideA(6);
                          setSideB(8);
                        }}
                        className={`rounded-lg border px-3 py-1.5 font-mono text-xs font-semibold transition tabular-nums ${
                          selected
                            ? correct
                              ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                              : "border-amber-600 bg-amber-50 text-amber-900"
                            : "border-slate-200 bg-white text-slate-700 hover:border-[#1D4ED8] hover:text-[#0A48CD]"
                        }`}
                      >
                        c = {opt}
                      </button>
                    );
                  })}
                </div>
                {mathGuess !== null ? (
                  <p
                    role="status"
                    className={`mt-2 text-xs font-medium ${
                      mathGuess === 10 ? "text-emerald-800" : "text-amber-800"
                    }`}
                  >
                    {mathGuess === 10
                      ? "Exact — 6² + 8² = 36 + 64 = 100, and √100 = 10."
                      : "Hint: add the two area squares (36 + 64 = 100), then take the square root."}
                  </p>
                ) : null}
              </>
            )}
          </div>
        </div>

        {/* Live Personalized Plan Summary (Zero-pill clean metadata) */}
        <div className="mt-6 border-t border-[#1565E8]/10 pt-4">
          <p className="text-xs font-semibold text-[#0A48CD]">
            Your personalized Nilaa AI learning track
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
            {summaryParts.join(" · ")}
          </p>
        </div>
      </div>
    </aside>
  );
}
