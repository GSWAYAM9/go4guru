import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { MarkdownMath } from "@/components/markdown-math";

const ANSWER = `### What is Integration?

At its core, **integration** is the process of **adding up tiny parts**.

---

### 1. Intuition

* **The Loaf of Bread:**
  * *Differentiation:* Slicing the loaf.
  * *Integration:* Collecting the slices.
* **Speedometer:** we multiply ($v \\times dt$) and **add them all up**.

#### A. Anti-Derivative
$$\\frac{d}{dx}[F(x)] = f(x) \\iff \\int f(x)\\,dx = F(x) + C$$

* **$\\int$**: The integral sign.

**Step 1:** Identify $n = 2$.
1. First
2. Second`;

describe("MarkdownMath", () => {
  it("renders headings, lists, bold, italics and rules without raw markers", () => {
    const { container } = render(<MarkdownMath text={ANSWER} />);
    expect(screen.getByRole("heading", { name: "What is Integration?" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "A. Anti-Derivative" })).toBeInTheDocument();
    expect(container.querySelector("hr")).not.toBeNull();
    expect(container.querySelectorAll("strong").length).toBeGreaterThan(4);
    expect(container.querySelectorAll("em").length).toBe(2);
    // Nested list: the two sub-points sit inside the first bullet.
    const nested = container.querySelectorAll("ul ul li");
    expect(nested).toHaveLength(2);
    expect(container.querySelector("ol")?.querySelectorAll("li")).toHaveLength(2);
    // Math is rendered by KaTeX, including math inside bold text.
    expect(container.querySelectorAll(".katex").length).toBeGreaterThanOrEqual(4);
    expect(container.querySelector(".katex-display")).not.toBeNull();
    const text = container.textContent ?? "";
    expect(text).not.toMatch(/###|\*\*|^---/m);
  });

  it("never injects raw HTML from the answer", () => {
    const { container } = render(<MarkdownMath text={'**hi** <img src=x onerror="alert(1)">'} />);
    expect(container.querySelector("img")).toBeNull();
    expect(container.textContent).toContain("<img");
  });
});
