import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";

const { admin } = vi.hoisted(() => ({ admin: vi.fn() }));
vi.mock("@/lib/admin", () => ({ isAdminEmail: () => false, isAdminUser: admin }));
vi.mock("@/lib/apiAuth", () => ({ getUserFromRequest: async () => ({ id: "test-user" }) }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({}) }));

const endpoint = "https://notho.example/api/admin/resend-dns";
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://supabase.example");
  vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "fake");
  vi.stubEnv("RESEND_API_KEY", "fake");
  admin.mockResolvedValue(true);
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

describe("Resend DNS fixed-origin request", () => {
  it.each(["../emails", "//evil.example", "https://evil.example", "id?x=1", ""])(
    "rejects unexpected domain identifiers before fetch: %s",
    async id => {
      const fetcher = vi.fn();
      vi.stubGlobal("fetch", fetcher);
      const response = await GET(new NextRequest(endpoint + "?id=" + encodeURIComponent(id)));
      expect(response.status).toBe(400);
      expect(fetcher).not.toHaveBeenCalled();
    }
  );
  it.each([null, "123e4567-e89b-12d3-a456-426614174000"])("uses fixed origin and disallows redirects: %s", async id => {
    const fetcher = vi.fn().mockResolvedValue(Response.json({ data: [] }));
    vi.stubGlobal("fetch", fetcher);
    const response = await GET(new NextRequest(endpoint + (id === null ? "" : "?id=" + id)));
    expect(response.status).toBe(200);
    expect(fetcher).toHaveBeenCalledWith(new URL("https://api.resend.com/domains" + (id === null ? "" : "/" + id)), {
      headers: { Authorization: "Bearer fake" }, redirect: "error", cache: "no-store",
    });
  });
  it("refuses a non-admin and never fetches", async () => {
    admin.mockResolvedValue(false);
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect((await GET(new NextRequest(endpoint))).status).toBe(403);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it("returns a generic gateway failure when the upstream refuses or redirects", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("internal sensitive detail")));
    const response = await GET(new NextRequest(endpoint));
    expect(response.status).toBe(502);
    expect(await response.json()).toEqual({ error: "Resend unavailable" });
  });
});
