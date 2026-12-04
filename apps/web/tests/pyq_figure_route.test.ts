import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "@/app/api/pyq/figure/[key]/[...path]/route";

const call = (key: string, path: string[]) =>
  GET(new Request("http://localhost/api/pyq/figure"), { params: Promise.resolve({ key, path }) });

describe("PYQ figure route", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("returns 404 without fetching for unknown hosts or unsafe paths", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy);
    expect((await call("zz", ["a.png"])).status).toBe(404);
    expect((await call("a", ["..", "x.png"])).status).toBe(404);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("proxies images with long cache headers", async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([137, 80, 78, 71]), { status: 200, headers: { "content-type": "image/png" } })
    );
    vi.stubGlobal("fetch", fetchSpy);
    const res = await call("a", ["image", "abc", "file.png"]);
    expect(res.status).toBe(200);
    expect(fetchSpy.mock.calls[0][0]).toBe("https://app-content.cdn.examgoal.net/image/abc/file.png");
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toContain("immutable");
  });

  it("refuses non-image responses and upstream failures", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("<html>", { headers: { "content-type": "text/html" } })));
    expect((await call("a", ["x.png"])).status).toBe(502);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect((await call("a", ["x.png"])).status).toBe(502);
  });
});
