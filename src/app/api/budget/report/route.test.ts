import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { POST } from "./route";

const { renderer } = vi.hoisted(() => ({ renderer: vi.fn(async (_report: unknown) => Buffer.from("%PDF-test")) }));
vi.mock("@react-pdf/renderer", () => ({ renderToBuffer: renderer }));
vi.mock("@/lib/budget/report/pdf", () => ({ BudgetReportDocument: () => null }));
vi.mock("@/lib/apiAuth", () => ({ getUserFromRequest: async () => ({ id: "test-user" }) }));
vi.mock("@/server/publicTranslations", () => ({ publicTranslator: async () => (value: string) => value }));
vi.mock("@/lib/supabaseServer", () => ({
  createServiceSupabase: () => {
    const builder = {
      select: () => builder,
      eq: () => builder,
      gte: () => builder,
      lte: () => builder,
      upsert: async () => ({ data: null, error: null }),
      maybeSingle: async () => ({ data: null, error: null }),
      then: (resolve: (value: unknown) => void) => resolve({ data: [], error: null }),
    };
    return { from: () => builder };
  },
}));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

describe("budget PDF bundled logo", () => {
  it("renders the real local icon without making outgoing requests to the supplied origin", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    const response = await POST(new NextRequest("https://untrusted.example/api/budget/report", {
      method: "POST",
      body: JSON.stringify({ periodStart: "2026-01-01", periodEnd: "2026-01-31", format: "pdf" }),
    }));
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("application/pdf");
    expect(fetcher).not.toHaveBeenCalled();
    const report = renderer.mock.calls[0]?.[0] as { props: { logoDataUri: string } };
    expect(report.props.logoDataUri).toMatch(/^data:image\/png;base64,iVBORw0KGgo/);
  });
});
