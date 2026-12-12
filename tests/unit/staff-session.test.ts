import { describe, expect, it } from "vitest";
import { needsRefresh, tokenExpiry } from "@/domains/authentication/staff-session";

function token(claims: object) {
  const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return part({ alg: "HS256" }) + "." + part(claims) + ".signature";
}

describe("staff session refresh", () => {
  const now = Date.UTC(2026, 11, 12, 9, 0, 0);
  const seconds = now / 1000;

  it("reads the expiry claim", () => {
    expect(tokenExpiry(token({ exp: 1234 }))).toBe(1234);
    expect(tokenExpiry("not-a-token")).toBeNull();
    expect(tokenExpiry("a.%%%.c")).toBeNull();
  });

  it("keeps a token with plenty of time left", () => {
    expect(needsRefresh(token({ exp: seconds + 30 * 60 }), now)).toBe(false);
  });

  it("refreshes a token that is missing, unreadable, expired or about to expire", () => {
    expect(needsRefresh(undefined, now)).toBe(true);
    expect(needsRefresh("garbage", now)).toBe(true);
    expect(needsRefresh(token({ exp: seconds - 10 }), now)).toBe(true);
    expect(needsRefresh(token({ exp: seconds + 60 }), now)).toBe(true);
  });
});
