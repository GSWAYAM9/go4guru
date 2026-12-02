/**
 * Safe arithmetic evaluator for verifying worked-example calculations produced by the LLM.
 *
 * Deliberately tiny recursive-descent parser — NO eval/Function/regex-execution. Supports numbers
 * (incl. 1e-3), + - * / ^ (right-assoc), parentheses, unary +/-, implicit "×"/"·"/"÷" symbols,
 * constants pi/e, and sqrt, cbrt, abs, sin, cos, tan (radians), sind, cosd, tand (degrees), ln,
 * log/log10, exp. Anything else (variables, letters) → null, so the claim is simply not checked.
 */
const FUNCS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt,
  cbrt: Math.cbrt,
  abs: Math.abs,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  sind: (x) => Math.sin((x * Math.PI) / 180),
  cosd: (x) => Math.cos((x * Math.PI) / 180),
  tand: (x) => Math.tan((x * Math.PI) / 180),
  ln: Math.log,
  log: Math.log10,
  log10: Math.log10,
  exp: Math.exp,
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

export function evaluateArithmetic(input: string): number | null {
  if (typeof input !== "string" || input.length > 200) return null;
  const src = input
    .replace(/[×·]/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/\*\*/g, "^")
    .replace(/π/g, "pi")
    .replace(/\s+/g, "")
    .toLowerCase();
  if (!src) return null;
  let i = 0;

  const peek = () => src[i];
  const eat = (c: string) => {
    if (src[i] === c) {
      i++;
      return true;
    }
    return false;
  };

  function parseExpr(): number {
    let v = parseTerm();
    for (;;) {
      if (eat("+")) v += parseTerm();
      else if (eat("-")) v -= parseTerm();
      else return v;
    }
  }
  function parseTerm(): number {
    let v = parseUnary();
    for (;;) {
      if (eat("*")) v *= parseUnary();
      else if (eat("/")) v /= parseUnary();
      else return v;
    }
  }
  function parseUnary(): number {
    if (eat("+")) return parseUnary();
    if (eat("-")) return -parseUnary();
    return parsePower();
  }
  function parsePower(): number {
    const base = parseAtom();
    if (eat("^")) return Math.pow(base, parseUnary()); // right-associative
    return base;
  }
  function parseAtom(): number {
    if (eat("(")) {
      const v = parseExpr();
      if (!eat(")")) throw new Error("missing )");
      return v;
    }
    const num = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(src.slice(i));
    if (num) {
      i += num[0].length;
      return parseFloat(num[0]);
    }
    const id = /^[a-z][a-z0-9]*/.exec(src.slice(i));
    if (id) {
      i += id[0].length;
      const name = id[0];
      if (name in CONSTS) return CONSTS[name];
      if (name in FUNCS && peek() === "(") {
        eat("(");
        const arg = parseExpr();
        if (!eat(")")) throw new Error("missing )");
        return FUNCS[name](arg);
      }
      throw new Error(`unknown identifier ${name}`);
    }
    throw new Error(`unexpected ${peek()}`);
  }

  try {
    const v = parseExpr();
    if (i !== src.length || !Number.isFinite(v)) return null;
    return v;
  } catch {
    return null;
  }
}

/** True when `claimed` matches `actual` within 1% relative (or 1e-6 absolute) tolerance. */
export function numbersAgree(claimed: number, actual: number): boolean {
  if (!Number.isFinite(claimed) || !Number.isFinite(actual)) return false;
  const diff = Math.abs(claimed - actual);
  return diff <= 1e-6 || diff <= Math.abs(actual) * 0.01;
}
