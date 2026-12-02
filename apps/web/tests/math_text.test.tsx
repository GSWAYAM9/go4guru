import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { isBareFormula, MathText } from "@/components/math-text";

describe("MathText bare formulas (AI MCQ options without $...$)", () => {
  it("treats short delimiter-free LaTeX as one formula", () => {
    expect(isBareFormula("\\frac{1}{2} B \\omega L^2")).toBe(true);
    expect(isBareFormula("\\frac{\\pi r^2 B}{R}")).toBe(true);
  });

  it("leaves prose, delimited math and plain text alone", () => {
    expect(isBareFormula("Dead-beat galvanometer")).toBe(false);
    expect(isBareFormula("The EMF is \\frac{1}{2} B \\omega L^2 across the rod")).toBe(false);
    expect(isBareFormula("$\\frac{1}{2}$")).toBe(false);
    expect(isBareFormula("44 V")).toBe(false);
  });

  it("renders the whole option through KaTeX (no raw L^2 left over)", () => {
    const { container } = render(<MathText text="\frac{1}{2} B \omega L^2" />);
    expect(container.querySelectorAll(".katex").length).toBe(1);
    // The visible KaTeX HTML has no leftover TeX source (the hidden MathML annotation does).
    const visible = container.querySelector(".katex-html")?.textContent ?? "";
    expect(visible).not.toContain("^");
    expect(visible).not.toContain("\\");
  });
});
