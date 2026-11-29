import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

describe("W3-2 concurrent registration", () => {
  it("keeps all 8 simultaneous accounts, rejects duplicates, writes atomically, reserves the demo email", async () => {
    const dir = mkdtempSync(path.join(tmpdir(), "overseas-users-"));
    process.env.OVERSEAS_DATA_DIR = dir;
    const { registerUserAccount } = await import("@/frontend/lib/auth-server");

    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) =>
        registerUserAccount({ displayName: `User ${i}`, email: `user${i}@example.test`, password: "Passw0rdOK1" }),
      ),
    );
    expect(results.every((r) => r.ok)).toBe(true);

    const file = JSON.parse(readFileSync(path.join(dir, "users.json"), "utf8")) as { users: Array<{ email: string }> };
    const emails = file.users.map((u) => u.email);
    for (let i = 0; i < 8; i++) expect(emails).toContain(`user${i}@example.test`);
    expect(readdirSync(dir).filter((f) => f.endsWith(".tmp"))).toHaveLength(0);

    const dupes = await Promise.all(
      Array.from({ length: 4 }, () =>
        registerUserAccount({ displayName: "Same Person", email: "same@example.test", password: "Passw0rdOK1" }),
      ),
    );
    expect(dupes.filter((r) => r.ok)).toHaveLength(1);

    const demo = await registerUserAccount({ displayName: "Impostor", email: "arya@overseas.id", password: "Passw0rdOK1" });
    expect(demo).toMatchObject({ ok: false, code: "EMAIL_EXISTS" });
  });
});
