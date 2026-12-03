import { describe, it, expect } from "vitest";
import { registerSchema, loginSchema } from "../../src/modules/identity/presentation/http/identity-schemas.js";

describe("registerSchema", () => {
  const valid = {
    name: "Buyer", email: "Buyer@Acme.com", password: "hunter2hunter2", inviteCode: "c", telegram: "buyer",
  };

  it("lowercases and trims the email", () => {
    expect(registerSchema.parse({ ...valid, email: "  Buyer@Acme.com " }).email)
      .toBe("buyer@acme.com");
  });

  it("trims the name", () => {
    expect(registerSchema.parse({ ...valid, name: "  Buyer  " }).name).toBe("Buyer");
  });

  it("rejects a password shorter than 8 characters", () => {
    expect(() => registerSchema.parse({ ...valid, password: "short" })).toThrow();
  });

  it("rejects an address without a dotted domain", () => {
    expect(() => registerSchema.parse({ ...valid, email: "buyer@acme" })).toThrow();
  });

  it("requires a telegram handle and drops a leading @", () => {
    expect(registerSchema.parse({ ...valid, telegram: " @buyer " }).telegram).toBe("buyer");
    const { telegram: _omitted, ...without } = valid;
    expect(() => registerSchema.parse(without)).toThrow();
    expect(() => registerSchema.parse({ ...valid, telegram: "  " })).toThrow();
    expect(() => registerSchema.parse({ ...valid, telegram: "@" })).toThrow();
  });

  it("requires a telegram handle on the client contact", () => {
    const project = { name: "P" };
    expect(() => registerSchema.parse({ ...valid, project, client: { name: "C" } })).toThrow();
    expect(registerSchema.parse({ ...valid, project, client: { name: "C", telegram: "@c" } }).client?.telegram).toBe("c");
  });

  it("rejects a missing invite code", () => {
    expect(() => registerSchema.parse({ ...valid, inviteCode: "" })).toThrow();
  });
});

describe("loginSchema", () => {
  it("lowercases what it is given", () => {
    expect(loginSchema.parse({ login: " Buyer@Acme.com ", password: "x" }).login)
      .toBe("buyer@acme.com");
  });

  it("takes a login that is not an email", () => {
    expect(loginSchema.parse({ login: " Klinika-4821@Balagan.PRO ", password: "x" }).login).toBe("klinika-4821@balagan.pro");
  });

  it("refuses an empty login", () => {
    expect(loginSchema.safeParse({ login: "  ", password: "x" }).success).toBe(false);
  });
});
