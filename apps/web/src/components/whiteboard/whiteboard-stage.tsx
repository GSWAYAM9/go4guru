"use client";

import {
  reduceWhiteboardActions,
  type WhiteboardAction,
  type WhiteboardSceneElement,
} from "@go4guru/whiteboard-schema";
import katex from "katex";
import { useMemo, useRef, useState, type PointerEvent } from "react";
import {
  buildSmoothSvgPath,
  type StudentBoardAnnotation,
  type StudentStrokePoint,
  type WhiteboardCheckpoint,
} from "@/lib/whiteboard-engine";

export type DrawTool =
  | "pen"
  | "highlighter"
  | "arrow"
  | "rect"
  | "circle"
  | "note"
  | "eraser";

interface WhiteboardStageProps {
  lessonActions: WhiteboardAction[];
  customActions: WhiteboardAction[];
  playheadMs: number;
  writeMode: boolean;
  studentAnnotations: StudentBoardAnnotation[];
  canUndo: boolean;
  canRedo: boolean;
  pinnedHomework?: {
    promptText: string;
    imageDataUrl?: string;
  } | null;
  checkpoint?: WhiteboardCheckpoint;
  onAddAnnotation: (annotation: StudentBoardAnnotation) => void;
  onRemoveAnnotation: (id: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClearInk: () => void;
  onDismissHomework?: () => void;
}

const INK_COLORS = [
  { id: "#0A48CD", label: "Indigo" },
  { id: "#1D4ED8", label: "Cobalt" },
  { id: "#C2410C", label: "Terracotta" },
  { id: "#059669", label: "Emerald" },
  { id: "#D97706", label: "Amber" },
];

function renderLatexSafe(latex: string): string {
  try {
    return katex.renderToString(latex, {
      throwOnError: false,
      displayMode: false,
      strict: "ignore",
      trust: false,
    });
  } catch {
    return latex;
  }
}

export function WhiteboardStage({
  lessonActions,
  customActions,
  playheadMs,
  writeMode,
  studentAnnotations,
  canUndo,
  canRedo,
  pinnedHomework,
  checkpoint,
  onAddAnnotation,
  onRemoveAnnotation,
  onUndo,
  onRedo,
  onClearInk,
  onDismissHomework,
}: WhiteboardStageProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [tool, setTool] = useState<DrawTool>("pen");
  const [inkColor, setInkColor] = useState<string>("#1D4ED8");
  const [strokeWidth, setStrokeWidth] = useState<number>(3);
  const [draftStroke, setDraftStroke] = useState<StudentBoardAnnotation | null>(
    null
  );
  const [pendingNotePos, setPendingNotePos] = useState<StudentStrokePoint | null>(
    null
  );
  const [noteDraftText, setNoteDraftText] = useState("");
  const [selectedElementId, setSelectedElementId] = useState<string | null>(
    null
  );
  const [checkpointOpen, setCheckpointOpen] = useState(false);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  const visibleScene = useMemo(
    () => reduceWhiteboardActions(lessonActions, playheadMs),
    [lessonActions, playheadMs]
  );

  const latestCallout = useMemo(() => {
    if (customActions.length === 0) return null;
    const latest = customActions[customActions.length - 1];
    if (!latest || typeof latest.payload?.text !== "string") return null;
    return {
      id: latest.id,
      text: latest.payload.text,
      color:
        typeof latest.payload.color === "string"
          ? latest.payload.color
          : "#1D4ED8",
      aria: latest.aria_summary,
    };
  }, [customActions]);

  function getSvgPoint(e: PointerEvent<SVGSVGElement>): StudentStrokePoint {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 960;
    const y = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 460;
    return {
      x: Math.max(0, Math.min(960, x)),
      y: Math.max(0, Math.min(460, y)),
    };
  }

  function handlePointerDown(e: PointerEvent<SVGSVGElement>) {
    if (!writeMode) return;
    const pt = getSvgPoint(e);
    if (tool === "eraser") return;
    if (tool === "note") {
      setPendingNotePos(pt);
      setNoteDraftText("");
      return;
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    const created: StudentBoardAnnotation = {
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: tool,
      color: inkColor,
      strokeWidth: tool === "highlighter" ? strokeWidth * 4 : strokeWidth,
      points: [pt],
      createdAt: new Date().toISOString(),
    };
    setDraftStroke(created);
  }

  function handlePointerMove(e: PointerEvent<SVGSVGElement>) {
    if (!draftStroke) return;
    const pt = getSvgPoint(e);
    setDraftStroke((prev) => {
      if (!prev) return null;
      if (prev.kind === "pen" || prev.kind === "highlighter") {
        return { ...prev, points: [...prev.points, pt] };
      }
      return { ...prev, points: [prev.points[0], pt] };
    });
  }

  function handlePointerUp() {
    if (!draftStroke) return;
    if (draftStroke.points.length >= 1) {
      onAddAnnotation(draftStroke);
    }
    setDraftStroke(null);
  }

  function commitStickyNote() {
    if (!pendingNotePos || !noteDraftText.trim()) {
      setPendingNotePos(null);
      return;
    }
    onAddAnnotation({
      id: `note-${Date.now()}`,
      kind: "note",
      color: inkColor,
      strokeWidth: 2,
      points: [pendingNotePos],
      text: noteDraftText.trim(),
      createdAt: new Date().toISOString(),
    });
    setPendingNotePos(null);
    setNoteDraftText("");
  }

  function exportBoardSvg() {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const raw = serializer.serializeToString(svgRef.current);
    const blob = new Blob([raw], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "go4guru-whiteboard.svg";
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderSceneElement(el: WhiteboardSceneElement) {
    const p = el.payload;
    const isFocused = selectedElementId === el.id;
    const dx = el.dx ?? 0;
    const dy = el.dy ?? 0;
    const transform =
      dx !== 0 || dy !== 0 ? `translate(${dx} ${dy})` : undefined;

    if (el.opcode === "WRITE_TEXT") {
      const x = Number(p.x ?? 56);
      const y = Number(p.y ?? 64);
      const fontSize = Number(p.fontSize ?? 18);
      const fontWeight = String(p.fontWeight ?? "normal");
      const color = String(p.color ?? "#0A48CD");
      const rawText = String(p.text ?? "");

      // Split multiline or long text gracefully so board notes wrap naturally
      const rawLines = rawText.split("\n");
      const wrappedLines: string[] = [];
      const charsPerLine = Math.max(30, Math.floor((920 - x) / (fontSize * 0.58)));

      for (const line of rawLines) {
        if (line.length <= charsPerLine) {
          wrappedLines.push(line);
        } else {
          const words = line.split(" ");
          let cur = "";
          for (const w of words) {
            if ((cur ? cur + " " + w : w).length <= charsPerLine) {
              cur = cur ? cur + " " + w : w;
            } else {
              if (cur) wrappedLines.push(cur);
              cur = w;
            }
          }
          if (cur) wrappedLines.push(cur);
        }
      }

      const maxLineLen = Math.max(...wrappedLines.map((l) => l.length), 10);
      const totalHeight = fontSize * 1.35 * wrappedLines.length + 8;

      return (
        <g
          key={el.id}
          transform={transform}
          onClick={() => !writeMode && setSelectedElementId(el.id)}
          className={writeMode ? "" : "cursor-pointer"}
        >
          {el.highlighted || isFocused ? (
            <rect
              x={x - 10}
              y={y - fontSize - 2}
              width={Math.min(880, Math.max(160, maxLineLen * fontSize * 0.58 + 20))}
              height={totalHeight}
              rx={8}
              fill={el.highlight_color ?? "#FEF3C7"}
              fillOpacity={0.28}
              stroke={el.highlight_color ?? "#D97706"}
              strokeWidth={1.5}
              strokeDasharray="4 3"
            />
          ) : null}
          <text
            x={x}
            y={y}
            fontSize={fontSize}
            fontWeight={fontWeight}
            fill={color}
            fontFamily="var(--font-display), system-ui, sans-serif"
          >
            {wrappedLines.map((line, lIdx) => (
              <tspan key={lIdx} x={x} dy={lIdx === 0 ? 0 : fontSize * 1.35}>
                {line}
              </tspan>
            ))}
          </text>
        </g>
      );
    }

    if (el.opcode === "INSERT_FORMULA") {
      const x = Number(p.x ?? 64);
      const y = Number(p.y ?? 120);
      const latex = String(p.latex ?? "");
      return (
        <g
          key={el.id}
          transform={transform}
          onClick={() => !writeMode && setSelectedElementId(el.id)}
          className={writeMode ? "" : "cursor-pointer"}
        >
          <foreignObject x={x} y={y} width={780} height={74}>
            <div
              className={`inline-block max-w-full rounded-xl border px-3.5 py-2 text-base text-[#0A48CD] shadow-xs transition ${
                el.highlighted || isFocused
                  ? "border-[#D97706] bg-[#FFFBEB]"
                  : "border-slate-200/90 bg-white/95"
              }`}
              dangerouslySetInnerHTML={{ __html: renderLatexSafe(latex) }}
            />
          </foreignObject>
        </g>
      );
    }

    if (el.opcode === "DRAW_LINE" || el.opcode === "DRAW_ARROW") {
      return (
        <line
          key={el.id}
          transform={transform}
          x1={Number(p.x1 ?? 0)}
          y1={Number(p.y1 ?? 0)}
          x2={Number(p.x2 ?? 100)}
          y2={Number(p.y2 ?? 100)}
          stroke={String(p.color ?? "#1D4ED8")}
          strokeWidth={Number(p.strokeWidth ?? 2.5)}
          strokeLinecap="round"
          markerEnd={
            el.opcode === "DRAW_ARROW" ? "url(#wb-arrowhead)" : undefined
          }
        />
      );
    }

    if (el.opcode === "DRAW_SHAPE") {
      const shape = String(p.shape ?? "rect");
      if (shape === "circle") {
        return (
          <circle
            key={el.id}
            transform={transform}
            cx={Number(p.cx ?? 200)}
            cy={Number(p.cy ?? 200)}
            r={Number(p.r ?? 44)}
            fill={String(p.fill ?? "none")}
            stroke={String(p.stroke ?? "#1D4ED8")}
            strokeWidth={Number(p.strokeWidth ?? 2)}
          />
        );
      }
      return (
        <rect
          key={el.id}
          transform={transform}
          x={Number(p.x ?? 80)}
          y={Number(p.y ?? 80)}
          width={Number(p.width ?? 180)}
          height={Number(p.height ?? 100)}
          rx={Number(p.rx ?? 12)}
          fill={String(p.fill ?? "#FFFFFF")}
          stroke={String(p.stroke ?? "#1D4ED8")}
          strokeWidth={Number(p.strokeWidth ?? 2)}
        />
      );
    }

    if (el.opcode === "DRAW_GRAPH") {
      const gx = Number(p.x ?? 60);
      const gy = Number(p.y ?? 100);
      const gw = Number(p.width ?? 440);
      const gh = Number(p.height ?? 280);
      const xMin = Number(p.xMin ?? -4);
      const xMax = Number(p.xMax ?? 6);
      const yMin = Number(p.yMin ?? -5);
      const yMax = Number(p.yMax ?? 6);
      const pts = Array.isArray(p.points)
        ? (p.points as Array<{ x: number; y: number }>)
        : [];
      const highlights = Array.isArray(p.highlights)
        ? (p.highlights as Array<{
            x: number;
            y: number;
            label: string;
            color?: string;
          }>)
        : [];

      const mapX = (vx: number) =>
        gx + 34 + ((vx - xMin) / Math.max(0.001, xMax - xMin)) * (gw - 54);
      const mapY = (vy: number) =>
        gy + gh - 30 - ((vy - yMin) / Math.max(0.001, yMax - yMin)) * (gh - 52);

      const zeroX = mapX(Math.max(xMin, Math.min(xMax, 0)));
      const zeroY = mapY(Math.max(yMin, Math.min(yMax, 0)));
      const polyline = pts.map((pt) => `${mapX(pt.x)},${mapY(pt.y)}`).join(" ");

      return (
        <g key={el.id} transform={transform}>
          <rect
            x={gx}
            y={gy}
            width={gw}
            height={gh}
            rx={14}
            fill="#FFFFFF"
            stroke="#CBD5E1"
            strokeWidth={1.5}
          />
          {/* Axes */}
          <line
            x1={gx + 28}
            y1={zeroY}
            x2={gx + gw - 16}
            y2={zeroY}
            stroke="#94A3B8"
            strokeWidth={1.4}
          />
          <line
            x1={zeroX}
            y1={gy + 16}
            x2={zeroX}
            y2={gy + gh - 24}
            stroke="#94A3B8"
            strokeWidth={1.4}
          />
          <text x={gx + gw - 24} y={zeroY - 6} fontSize={12} fill="#475569">
            {String(p.xLabel ?? "x")}
          </text>
          <text x={zeroX + 8} y={gy + 26} fontSize={12} fill="#475569">
            {String(p.yLabel ?? "y")}
          </text>
          {polyline ? (
            <polyline
              points={polyline}
              fill="none"
              stroke={String(p.stroke ?? "#1D4ED8")}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : null}
          {highlights.map((hl, idx) => {
            const cx = mapX(hl.x);
            const cy = mapY(hl.y);
            return (
              <g key={`${el.id}-hl-${idx}`}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={5.5}
                  fill={hl.color ?? "#059669"}
                  stroke="#FFFFFF"
                  strokeWidth={2}
                />
                <text
                  x={cx + 8}
                  y={cy - 8}
                  fontSize={12}
                  fontWeight="bold"
                  fill={hl.color ?? "#059669"}
                >
                  {hl.label}
                </text>
              </g>
            );
          })}
        </g>
      );
    }

    if (el.opcode === "DRAW_DIAGRAM") {
      const nodes = Array.isArray(p.nodes)
        ? (p.nodes as Array<{
            id: string;
            label: string;
            x: number;
            y: number;
            width?: number;
            height?: number;
            fill?: string;
            stroke?: string;
          }>)
        : [];
      const edges = Array.isArray(p.edges)
        ? (p.edges as Array<{ from: string; to: string; label?: string }>)
        : [];
      const byId = new Map(nodes.map((n) => [n.id, n]));

      return (
        <g key={el.id} transform={transform}>
          {edges.map((edge, idx) => {
            const from = byId.get(edge.from);
            const to = byId.get(edge.to);
            if (!from || !to) return null;
            const x1 = from.x + (from.width ?? 160) / 2;
            const y1 = from.y + (from.height ?? 48) / 2;
            const x2 = to.x + (to.width ?? 160) / 2;
            const y2 = to.y + (to.height ?? 48) / 2;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            return (
              <g key={`${el.id}-edge-${idx}`}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke="#64748B"
                  strokeWidth={2}
                  markerEnd="url(#wb-arrowhead-slate)"
                />
                {edge.label ? (
                  <g>
                    {(() => {
                      const pillW = Math.max(66, Math.round(edge.label.length * 6.8 + 20));
                      return (
                        <rect
                          x={mx - pillW / 2}
                          y={my - 11}
                          width={pillW}
                          height={20}
                          rx={6}
                          fill="#FDFBF7"
                          stroke="#E2E8F0"
                        />
                      );
                    })()}
                    <text
                      x={mx}
                      y={my + 3}
                      textAnchor="middle"
                      fontSize={11}
                      fontWeight="600"
                      fill="#475569"
                    >
                      {edge.label}
                    </text>
                  </g>
                ) : null}
              </g>
            );
          })}
          {nodes.map((node) => {
            const w = node.width ?? 160;
            const h = node.height ?? 48;
            const lines = String(node.label).split("\n");
            return (
              <g
                key={`${el.id}-node-${node.id}`}
                onClick={() => !writeMode && setSelectedElementId(el.id)}
                className={writeMode ? "" : "cursor-pointer"}
              >
                <rect
                  x={node.x}
                  y={node.y}
                  width={w}
                  height={h}
                  rx={12}
                  fill={node.fill ?? "#FFFFFF"}
                  stroke={node.stroke ?? "#1D4ED8"}
                  strokeWidth={2}
                />
                {lines.map((ln, lineIdx) => (
                  <text
                    key={lineIdx}
                    x={node.x + w / 2}
                    y={
                      node.y +
                      h / 2 +
                      (lineIdx - (lines.length - 1) / 2) * 18 +
                      5
                    }
                    textAnchor="middle"
                    fontSize={13.5}
                    fontWeight="bold"
                    fill="#0A48CD"
                  >
                    {ln}
                  </text>
                ))}
              </g>
            );
          })}
        </g>
      );
    }

    return null;
  }

  function renderStudentAnnotation(ann: StudentBoardAnnotation) {
    const eraserProps =
      writeMode && tool === "eraser"
        ? {
            onClick: () => onRemoveAnnotation(ann.id),
            className: "cursor-pointer hover:opacity-45",
          }
        : {};

    if (ann.kind === "pen" || ann.kind === "highlighter") {
      const d = buildSmoothSvgPath(ann.points);
      if (!d) return null;
      return (
        <path
          key={ann.id}
          d={d}
          fill="none"
          stroke={ann.color}
          strokeWidth={ann.strokeWidth}
          strokeOpacity={ann.kind === "highlighter" ? 0.34 : 0.95}
          strokeLinecap="round"
          strokeLinejoin="round"
          {...eraserProps}
        />
      );
    }

    if (ann.kind === "note" && ann.points[0]) {
      const p = ann.points[0];
      return (
        <g key={ann.id} {...eraserProps}>
          <rect
            x={p.x}
            y={p.y}
            width={185}
            height={54}
            rx={10}
            fill="#FFFBEB"
            stroke={ann.color}
            strokeWidth={1.8}
          />
          <text
            x={p.x + 12}
            y={p.y + 31}
            fontSize={13}
            fontWeight="600"
            fill="#0A48CD"
          >
            {(ann.text ?? "").slice(0, 26)}
          </text>
        </g>
      );
    }

    if (ann.points.length >= 2) {
      const [start, end] = [ann.points[0], ann.points[ann.points.length - 1]];
      if (ann.kind === "arrow" || ann.kind === "line") {
        return (
          <line
            key={ann.id}
            x1={start.x}
            y1={start.y}
            x2={end.x}
            y2={end.y}
            stroke={ann.color}
            strokeWidth={ann.strokeWidth}
            strokeLinecap="round"
            markerEnd={ann.kind === "arrow" ? "url(#wb-arrowhead)" : undefined}
            {...eraserProps}
          />
        );
      }
      if (ann.kind === "rect") {
        return (
          <rect
            key={ann.id}
            x={Math.min(start.x, end.x)}
            y={Math.min(start.y, end.y)}
            width={Math.max(4, Math.abs(end.x - start.x))}
            height={Math.max(4, Math.abs(end.y - start.y))}
            rx={8}
            fill="none"
            stroke={ann.color}
            strokeWidth={ann.strokeWidth}
            {...eraserProps}
          />
        );
      }
      if (ann.kind === "circle") {
        const r = Math.hypot(end.x - start.x, end.y - start.y);
        return (
          <circle
            key={ann.id}
            cx={start.x}
            cy={start.y}
            r={Math.max(4, r)}
            fill="none"
            stroke={ann.color}
            strokeWidth={ann.strokeWidth}
            {...eraserProps}
          />
        );
      }
    }

    return null;
  }

  return (
    <div className="relative flex flex-1 flex-col items-center justify-start overflow-y-auto px-3 py-4 sm:px-6 sm:py-6 pb-24">
      {/* Write Mode Interactive Toolbar — sleek single horizontal strip */}
      {writeMode ? (
        <div
          role="toolbar"
          aria-label="Whiteboard drawing tools"
          className="mb-2.5 flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-slate-200/90 bg-white/95 px-2.5 py-1.5 shadow-[0_10px_28px_-10px_rgba(10,72,205,0.16)] backdrop-blur"
        >
          {(
            [
              { id: "pen", label: "Pen" },
              { id: "highlighter", label: "Highlight" },
              { id: "arrow", label: "Arrow" },
              { id: "rect", label: "Box" },
              { id: "circle", label: "Circle" },
              { id: "note", label: "Note" },
              { id: "eraser", label: "Eraser" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTool(item.id)}
              aria-pressed={tool === item.id}
              className={`shrink-0 rounded-xl px-2.5 py-1 text-xs font-semibold whitespace-nowrap transition ${
                tool === item.id
                  ? "bg-[#1565E8] text-white"
                  : "text-slate-700 hover:bg-slate-100"
              }`}
            >
              {item.label}
            </button>
          ))}

          <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-1.5" role="group" aria-label="Ink colors">
            {INK_COLORS.map((c) => (
              <button
                key={c.id}
                type="button"
                aria-label={`Ink color ${c.label}`}
                onClick={() => setInkColor(c.id)}
                className={`h-4 w-4 rounded-full transition ${
                  inkColor === c.id
                    ? "ring-2 ring-[#1565E8] ring-offset-2"
                    : "hover:scale-110"
                }`}
                style={{ backgroundColor: c.id }}
              />
            ))}
          </div>

          <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden="true" />

          <div className="flex shrink-0 items-center gap-0.5">
            {[
              { size: 2, label: "S" },
              { size: 4, label: "M" },
              { size: 7, label: "L" },
            ].map((w) => (
              <button
                key={w.size}
                type="button"
                aria-label={`Stroke width ${w.label}`}
                onClick={() => setStrokeWidth(w.size)}
                className={`rounded-lg px-1.5 py-1 text-[11px] font-bold ${
                  strokeWidth === w.size
                    ? "bg-[#EEF2FF] text-[#1D4ED8]"
                    : "text-slate-500 hover:bg-slate-100"
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          <span className="mx-0.5 h-5 w-px shrink-0 bg-slate-200" aria-hidden="true" />

          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            Undo
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            Redo
          </button>
          <button
            type="button"
            onClick={onClearInk}
            disabled={studentAnnotations.length === 0}
            className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold whitespace-nowrap text-[#C2410C] hover:bg-[#FFF7ED] disabled:opacity-40"
          >
            Clear
          </button>
          <button
            type="button"
            onClick={exportBoardSvg}
            className="shrink-0 rounded-lg border border-slate-200 px-2 py-1 text-xs font-semibold whitespace-nowrap text-slate-700 hover:bg-slate-50"
          >
            SVG
          </button>
        </div>
      ) : null}

      {/* Main Interactive SVG Whiteboard Canvas */}
      <div className="relative w-full max-w-[960px] rounded-3xl border border-slate-200/80 bg-white/70 p-2 shadow-xs sm:p-4 backdrop-blur-xs">
        <svg
          ref={svgRef}
          viewBox="0 0 960 480"
          data-testid="whiteboard-stage-svg"
          data-write-mode={writeMode ? "on" : "off"}
          data-annotation-count={studentAnnotations.length}
          aria-label="Nilaa AI Interactive Whiteboard Canvas"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`h-auto w-full touch-none select-none rounded-3xl ${
            writeMode
              ? tool === "eraser"
                ? "cursor-cell ring-2 ring-[#C2410C]/35"
                : "cursor-crosshair ring-2 ring-[#1D4ED8]/35"
              : ""
          }`}
        >
          <defs>
            <pattern
              id="wb-grid-dots"
              x="0"
              y="0"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <circle cx="2" cy="2" r="1.1" fill="#E2E8F0" />
            </pattern>
            <marker
              id="wb-arrowhead"
              markerWidth="10"
              markerHeight="7"
              refX="8"
              refY="3.5"
              orient="auto"
            >
              <polygon points="0 0, 10 3.5, 0 7" fill="#1D4ED8" />
            </marker>
            <marker
              id="wb-arrowhead-slate"
              markerWidth="9"
              markerHeight="6"
              refX="8"
              refY="3"
              orient="auto"
            >
              <polygon points="0 0, 9 3, 0 6" fill="#64748B" />
            </marker>
          </defs>

          {/* Canvas Background Surface */}
          <rect width="960" height="480" fill="#FDFBF7" rx="20" />
          <rect width="960" height="480" fill="url(#wb-grid-dots)" rx="20" />

          {/* Deterministic Lesson Elements */}
          {visibleScene.map((el) => renderSceneElement(el))}

          {/* Student Interactive Annotations */}
          {studentAnnotations.map((ann) => renderStudentAnnotation(ann))}
          {draftStroke ? renderStudentAnnotation(draftStroke) : null}
        </svg>

        {/* Inline Sticky Note Input Overlay */}
        {pendingNotePos ? (
          <div className="absolute left-1/2 top-1/2 z-30 w-72 -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#1D4ED8]/35 bg-white p-3.5 shadow-xl">
            <label
              htmlFor="sticky-note-input"
              className="block text-xs font-bold text-[#0A48CD]"
            >
              Pin a note on the board
            </label>
            <input
              id="sticky-note-input"
              type="text"
              autoFocus
              value={noteDraftText}
              onChange={(e) => setNoteDraftText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitStickyNote();
                if (e.key === "Escape") setPendingNotePos(null);
              }}
              placeholder="e.g. Check sign of b² - 4ac"
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
            <div className="mt-2.5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingNotePos(null)}
                className="rounded-lg px-2.5 py-1 text-xs text-slate-500 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={commitStickyNote}
                className="rounded-lg bg-[#1565E8] px-3 py-1 text-xs font-semibold text-white hover:bg-[#0A48CD]"
              >
                Pin note
              </button>
            </div>
          </div>
        ) : null}

        {/* Pinned Homework Overlay (inline above board on mobile, floating card on desktop) */}
        {pinnedHomework ? (
          <div className="mb-2.5 w-full rounded-2xl border border-[#1D4ED8]/30 bg-white/95 p-3 shadow-md backdrop-blur sm:absolute sm:right-3 sm:top-3 sm:z-20 sm:mb-0 sm:w-60 sm:shadow-lg">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D4ED8]">
                Pinned Homework
              </span>
              {onDismissHomework ? (
                <button
                  type="button"
                  onClick={onDismissHomework}
                  aria-label="Remove pinned homework"
                  className="text-xs text-slate-400 hover:text-slate-700"
                >
                  ✕
                </button>
              ) : null}
            </div>
            {pinnedHomework.imageDataUrl ? (
              <img
                src={pinnedHomework.imageDataUrl}
                alt="Pinned student homework"
                className="mt-2 h-24 w-full rounded-lg border border-slate-200 object-cover"
              />
            ) : null}
            <p className="mt-1.5 line-clamp-3 text-xs text-slate-700">
              {pinnedHomework.promptText}
            </p>
          </div>
        ) : null}

        {/* Non-overlapping Live Board Callout Pill (from Hand up / Q&A / Homework) */}
        {latestCallout ? (
          <div
            role="status"
            className="mt-2 flex items-center justify-center"
          >
            <p
              className="max-w-2xl rounded-xl border bg-white/95 px-3.5 py-1.5 text-xs font-semibold shadow-xs"
              style={{
                borderColor: `${latestCallout.color}40`,
                color: latestCallout.color,
              }}
            >
              {latestCallout.text}
            </p>
          </div>
        ) : null}

        {/* Inline Interactive Checkpoint Trigger & Card */}
        {checkpoint ? (
          <div className="mt-2 flex justify-center">
            {!checkpointOpen ? (
              <button
                type="button"
                onClick={() => {
                  setCheckpointOpen(true);
                  setSelectedOption(null);
                }}
                className="inline-flex items-center gap-2 rounded-full border border-[#059669]/35 bg-[#ECFDF5] px-4 py-1.5 text-xs font-semibold text-[#065F46] shadow-xs transition hover:bg-[#D1FAE5]"
              >
                <span>✓ Quick understanding check available for this step</span>
                <span aria-hidden="true">→</span>
              </button>
            ) : (
              <div className="w-full max-w-xl rounded-2xl border border-[#059669]/35 bg-white p-4 shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#059669]">
                      Board Check-In
                    </p>
                    <p className="mt-0.5 text-sm font-semibold text-[#0A48CD]">
                      {checkpoint.question}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setCheckpointOpen(false)}
                    aria-label="Close check-in"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                  >
                    ✕
                  </button>
                </div>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {checkpoint.options.map((opt, idx) => {
                    const picked = selectedOption === idx;
                    const isCorrect = idx === checkpoint.correctIndex;
                    const revealed = selectedOption !== null;
                    return (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setSelectedOption(idx)}
                        className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                          revealed && isCorrect
                            ? "border-[#059669] bg-[#ECFDF5] text-[#065F46]"
                            : revealed && picked && !isCorrect
                              ? "border-[#C2410C] bg-[#FFF7ED] text-[#9A3412]"
                              : "border-slate-200 bg-slate-50 text-slate-800 hover:border-[#1D4ED8]/40 hover:bg-[#EEF2FF]/60"
                        }`}
                      >
                        {opt}
                      </button>
                    );
                  })}
                </div>
                {selectedOption !== null ? (
                  <p className="mt-2.5 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <strong
                      className={
                        selectedOption === checkpoint.correctIndex
                          ? "text-[#059669]"
                          : "text-[#C2410C]"
                      }
                    >
                      {selectedOption === checkpoint.correctIndex
                        ? "Spot on! "
                        : "Good try — "}
                    </strong>
                    {checkpoint.explanation}
                  </p>
                ) : null}
              </div>
            )}
          </div>
        ) : null}

        {/* Screen-reader accessible summary of active board elements */}
        <div className="sr-only" aria-live="polite">
          {visibleScene.map((el) => el.aria_summary).join(". ")}
        </div>
      </div>
    </div>
  );
}
