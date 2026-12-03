import { describe, expect, it } from "vitest";
import { AppError } from "../../src/shared/domain/app-error.js";
import type { TransactionContext } from "../../src/shared/application/unit-of-work.js";
import {
  createIdentityUseCases,
  type IdentityDependencies,
  type IdentityUser,
} from "../../src/modules/identity/index.js";

function fixture(options: { mail?: boolean; registrationMail?: boolean } = {}) {
  const users = new Map<string, IdentityUser>();
  const sessions = new Map<string, { userId: string; expiresAt: Date }>();
  const resets = new Map<string, { userId: string; tokenHash: string; expiresAt: Date }>();
  const pending = new Map<string, { id: string; email: string; tokenHash: string; payload: unknown; expiresAt: Date }>();
  const confirmations: { email: string; name: string; token: string }[] = [];
  let registrationCount = 0;
  const delivered: { email: string; name: string; token: string }[] = [];
  let resetCount = 0;
  const redeemed: string[] = [];
  const context = {} as TransactionContext;
  const dependencies: IdentityDependencies = {
    users: {
      findByEmail: async (email) => [...users.values()].find((user) => user.email === email) ?? null,
      findByLogin: async (login) => [...users.values()].find((user) => user.login === login) ?? null,
      findById: async (id) => users.get(id) ?? null,
      create: async (_tx, input) => {
        if ([...users.values()].some((user) => user.email === input.email)) throw new AppError("conflict", "This email is already registered");
        const user = { id: `u${users.size + 1}`, ...input, login: null, image: null, avatarPath: null };
        users.set(user.id, user);
        return user;
      },
      update: async (_tx, id, input) => {
        const user = users.get(id)!;
        const updated = { ...user, ...input };
        users.set(id, updated);
        return updated;
      },
      setPassword: async (_tx, id, passwordHash) => {
        const updated = { ...users.get(id)!, passwordHash };
        users.set(id, updated);
        return updated;
      },
      setAvatar: async (_tx, id, input) => {
        const user = users.get(id)!;
        users.set(id, { ...user, ...input });
      },
      setLanguage: async (_tx, id, language) => {
        users.set(id, { ...users.get(id)!, language });
      },
    },
    invitations: {
      redeem: async (_tx, code) => { redeemed.push(code); },
      check: async (code) => { if (code === "spent") throw new AppError("forbidden", "Invalid invite code"); },
    },
    pendingRegistrations: {
      replace: async (_tx, value) => { pending.set(value.email, value); },
      find: async (tokenHash) => [...pending.values()].find((entry) => entry.tokenHash === tokenHash) ?? null,
      consume: async (_tx, tokenHash) => {
        const entry = [...pending.values()].find((candidate) => candidate.tokenHash === tokenHash);
        if (entry) pending.delete(entry.email);
        return entry !== undefined;
      },
    },
    registrationLinks: {
      available: options.registrationMail ?? true,
      deliver: (recipient, token) => { confirmations.push({ ...recipient, token }); },
    },
    ids: { generate: () => `p${++registrationCount}` },
    passwords: {
      hash: async (plain) => `hash:${plain}`,
      verify: async (plain, hash) => hash === `hash:${plain}`,
      dummyHash: "hash:not-the-password",
    },
    tokens: {
      issueAccess: async (principal) => `access:${principal.id}:${principal.name}`,
      verifyAccess: async (token) => {
        const [prefix, id] = token.split(":");
        const user = prefix === "access" ? users.get(id) : undefined;
        if (!user) throw new Error("not a valid access token");
        return { id: user.id, name: user.name, email: user.email };
      },
      generateRefresh: () => `refresh-${sessions.size + 1}`,
      hashRefresh: (token) => `digest:${token}`,
      refreshExpiry: (now) => new Date(now.getTime() + 1_000),
      generateReset: () => `reset-${++resetCount}`,
      hashReset: (token) => `reset-digest:${token}`,
      resetExpiry: (now) => new Date(now.getTime() + 3_600_000),
      generateRegistration: () => `registration-${registrationCount + 1}`,
      hashRegistration: (token) => `registration-digest:${token}`,
      registrationExpiry: (now) => new Date(now.getTime() + 86_400_000),
    },
    sessions: {
      save: async (_tx, value) => { sessions.set(value.tokenHash, { userId: value.userId, expiresAt: value.expiresAt }); },
      find: async (tokenHash) => {
        const value = sessions.get(tokenHash);
        if (!value) return null;
        return { ...value, user: users.get(value.userId)! };
      },
      revoke: async (_tx, tokenHash) => { sessions.delete(tokenHash); },
      revokeAll: async (_tx, userId) => {
        for (const [hash, session] of sessions) if (session.userId === userId) sessions.delete(hash);
      },
    },
    resets: {
      replace: async (_tx, value) => { resets.set(value.userId, value); },
      find: async (tokenHash) => [...resets.values()].find((reset) => reset.tokenHash === tokenHash) ?? null,
      consume: async (_tx, tokenHash) => {
        const reset = [...resets.values()].find((candidate) => candidate.tokenHash === tokenHash);
        if (reset) resets.delete(reset.userId);
        return reset !== undefined;
      },
    },
    locks: {
      reserve: async () => ({ allowed: true, failures: 1 }),
      lock: async () => ({ failures: 0, round: 1, lockedUntil: null, resetRequired: false }),
      release: async () => {},
      clear: async () => {},
    },
    secondFactor: {
      needed: async () => false,
      open: async () => ({ challenge: "c", expiresAt: new Date() }),
    },
    resetLinks: {
      available: options.mail ?? true,
      deliver: (recipient, token) => { delivered.push({ ...recipient, token }); },
    },
    profiles: {
      readAvatar: async () => null,
      writeAvatar: async () => undefined,
    },
    clock: { now: () => new Date("2026-08-31T12:00:00.000Z") },
    unitOfWork: { run: (work) => work(context) },
  };
  const useCases = createIdentityUseCases(dependencies);
  const join = async (input: Parameters<typeof useCases.register>[0]) => {
    await useCases.register(input);
    return useCases.confirmRegistration(confirmations.at(-1)!.token);
  };
  return { users, sessions, resets, pending, confirmations, delivered, redeemed, join, useCases };
}

describe("identity application use cases", () => {
  it("registers, redeems the invitation and issues a token pair atomically", async () => {
    const { users, redeemed, join } = fixture();
    const result = await join({ name: "Buyer", email: "buyer@acme.com", password: "secret123", telegram: "buyer", inviteCode: "invite-1" });
    expect(result).toEqual({ accessToken: "access:u1:Buyer", refreshToken: "refresh-1" });
    expect(users.get("u1")?.passwordHash).toBe("hash:secret123");
    expect(redeemed).toEqual(["invite-1"]);
  });

  it("logs in without revealing whether email or password was wrong", async () => {
    const { useCases } = fixture();
    await expect(useCases.login({ login: "missing@acme.com", password: "wrong" }, "203.0.113.1"))
      .rejects.toMatchObject({ category: "unauthorized", message: "Invalid login or password" });
  });

  it("matches a login before an email equal to it", async () => {
    const { users, useCases } = fixture();
    const account = { name: "", image: null, avatarPath: null, phone: null, telegram: null, isPlatformAdmin: false };
    users.set("u-member", { ...account, id: "u-member", name: "Member", email: "klinika-4821@balagan.pro", login: null, passwordHash: "hash:member123" });
    users.set("u-client", { ...account, id: "u-client", name: "Клиника", email: null, login: "klinika-4821@balagan.pro", passwordHash: "hash:client123" });

    await expect(useCases.login({ login: "klinika-4821@balagan.pro", password: "client123" }, "203.0.113.1"))
      .resolves.toMatchObject({ kind: "session", tokens: { accessToken: "access:u-client:Клиника" } });
    await expect(useCases.login({ login: "klinika-4821@balagan.pro", password: "member123" }, "203.0.113.1"))
      .rejects.toMatchObject({ category: "unauthorized" });
  });

  it("refreshes a live session and rejects an expired one", async () => {
    const { sessions, join, useCases } = fixture();
    const registered = await join({ name: "Buyer", email: "buyer@acme.com", password: "secret123", telegram: "buyer", inviteCode: "invite-1" });
    await expect(useCases.refresh(registered.refreshToken)).resolves.toEqual({ accessToken: "access:u1:Buyer" });
    sessions.get(`digest:${registered.refreshToken}`)!.expiresAt = new Date(0);
    await expect(useCases.refresh(registered.refreshToken)).rejects.toMatchObject({ category: "unauthorized", message: "Session expired" });
  });

  it("revokes refresh sessions idempotently", async () => {
    const { sessions, useCases } = fixture();
    await useCases.logout("unknown");
    expect(sessions.size).toBe(0);
  });

  it("reads and updates a profile while requiring the current password", async () => {
    const { join, useCases } = fixture();
    await join({ name: "Buyer", email: "buyer@acme.com", password: "secret123", telegram: "buyer", inviteCode: "invite-1" });
    expect(await useCases.profile("u1")).toMatchObject({ name: "Buyer", email: "buyer@acme.com", image: null });
    await expect(useCases.updateProfile("u1", { name: "New", currentPassword: "wrong", newPassword: "changed123" }))
      .rejects.toMatchObject({ category: "forbidden", message: "Current password is incorrect" });
    await expect(useCases.updateProfile("u1", { name: "New", currentPassword: "secret123", newPassword: "changed123" }))
      .resolves.toEqual({ accessToken: "access:u1:New", refreshToken: "refresh-1" });
  });
});

describe("authenticate", () => {
  it("resolves the principal a valid access token stands for", async () => {
    const { join, useCases } = fixture();
    const registered = await join({
      name: "Buyer", email: "buyer@acme.com", password: "secret123", telegram: "buyer", inviteCode: "invite-1",
    });
    await expect(useCases.authenticate(registered.accessToken)).resolves.toEqual({
      id: "u1", name: "Buyer", email: "buyer@acme.com",
    });
  });

  it("refuses a token the port rejects, without saying why", async () => {
    const { useCases } = fixture();
    await expect(useCases.authenticate("nonsense")).rejects.toMatchObject({
      category: "unauthorized",
      message: "Authentication required",
    });
  });
});

describe("password recovery", () => {
  const registered = (join: ReturnType<typeof fixture>["join"]) =>
    join({ name: "Buyer", email: "buyer@acme.com", password: "secret123", telegram: "buyer", inviteCode: "invite-1" });

  it("mails a link to a registered email, keeping only its hash", async () => {
    const { join, resets, delivered, useCases } = fixture();
    await registered(join);

    await useCases.requestPasswordReset("buyer@acme.com");

    expect(delivered).toEqual([{ email: "buyer@acme.com", name: "Buyer", token: "reset-1" }]);
    expect(resets.get("u1")).toEqual({
      userId: "u1", tokenHash: "reset-digest:reset-1", expiresAt: new Date("2026-08-31T13:00:00.000Z"),
    });
  });

  it("answers an unknown email the same way and mails nothing", async () => {
    const { resets, delivered, useCases } = fixture();

    await expect(useCases.requestPasswordReset("nobody@acme.com")).resolves.toBeUndefined();

    expect(delivered).toEqual([]);
    expect(resets.size).toBe(0);
  });

  it("says recovery is unavailable when mail is not set up, whoever asks", async () => {
    const { join, delivered, useCases } = fixture({ mail: false });
    await registered(join);

    await expect(useCases.requestPasswordReset("buyer@acme.com"))
      .rejects.toMatchObject({ category: "unavailable" });
    await expect(useCases.requestPasswordReset("nobody@acme.com"))
      .rejects.toMatchObject({ category: "unavailable" });
    expect(delivered).toEqual([]);
  });

  it("lets only the newest link work", async () => {
    const { join, useCases } = fixture();
    await registered(join);
    await useCases.requestPasswordReset("buyer@acme.com");
    await useCases.requestPasswordReset("buyer@acme.com");

    await expect(useCases.checkPasswordReset("reset-1")).rejects.toMatchObject({ category: "not-found" });
    await expect(useCases.checkPasswordReset("reset-2")).resolves.toBeUndefined();
  });

  it("refuses a link once its hour is over", async () => {
    const { join, resets, useCases } = fixture();
    await registered(join);
    await useCases.requestPasswordReset("buyer@acme.com");
    resets.get("u1")!.expiresAt = new Date("2026-08-31T12:00:00.000Z");

    await expect(useCases.checkPasswordReset("reset-1")).rejects.toMatchObject({
      category: "not-found", message: "This password reset link is invalid or has expired",
    });
    await expect(useCases.resetPassword("reset-1", "changed123", "203.0.113.1")).rejects.toMatchObject({ category: "not-found" });
  });

  it("sets the new password, ends every session and signs in, once", async () => {
    const { join, users, sessions, useCases } = fixture();
    await registered(join);
    await useCases.login({ login: "buyer@acme.com", password: "secret123" }, "203.0.113.1");
    expect(sessions.size).toBe(2);
    await useCases.requestPasswordReset("buyer@acme.com");

    const result = await useCases.resetPassword("reset-1", "changed123", "203.0.113.1");
    if (result.kind !== "session") throw new Error("expected a session");
    const signedIn = result.tokens;

    expect(users.get("u1")?.passwordHash).toBe("hash:changed123");
    expect([...sessions.keys()]).toEqual([`digest:${signedIn.refreshToken}`]);
    expect(signedIn.accessToken).toBe("access:u1:Buyer");
    await expect(useCases.resetPassword("reset-1", "another123", "203.0.113.1")).rejects.toMatchObject({ category: "not-found" });
  });
});

describe("registration confirmation", () => {
  const input = { name: "Buyer", email: "buyer@acme.com", password: "secret123", telegram: "buyer", inviteCode: "invite-1" };

  it("stores a pending request and creates nothing until the link is followed", async () => {
    const { users, redeemed, pending, confirmations, useCases } = fixture();

    await useCases.register(input);

    expect(users.size).toBe(0);
    expect(redeemed).toEqual([]);
    expect(confirmations).toEqual([{ email: "buyer@acme.com", name: "Buyer", token: "registration-1" }]);
    expect(pending.get("buyer@acme.com")).toMatchObject({
      tokenHash: "registration-digest:registration-1",
      expiresAt: new Date("2026-09-01T12:00:00.000Z"),
      payload: { passwordHash: "hash:secret123", telegram: "buyer", inviteCode: "invite-1" },
    });
    expect(JSON.stringify(pending.get("buyer@acme.com"))).not.toContain("\"secret123\"");
  });

  it("creates the account, redeems the invitation and signs in once", async () => {
    const { users, redeemed, useCases } = fixture();
    await useCases.register(input);

    const tokens = await useCases.confirmRegistration("registration-1");

    expect(tokens).toEqual({ accessToken: "access:u1:Buyer", refreshToken: "refresh-1" });
    expect(users.get("u1")).toMatchObject({ email: "buyer@acme.com", telegram: "buyer" });
    expect(redeemed).toEqual(["invite-1"]);
    await expect(useCases.confirmRegistration("registration-1")).rejects.toMatchObject({ category: "not-found" });
  });

  it("lets only the newest link work", async () => {
    const { confirmations, useCases } = fixture();
    await useCases.register(input);
    await useCases.register({ ...input, name: "Buyer Two" });
    expect(confirmations.map((entry) => entry.token)).toEqual(["registration-1", "registration-2"]);

    await expect(useCases.confirmRegistration("registration-1")).rejects.toMatchObject({ category: "not-found" });
    await expect(useCases.confirmRegistration("registration-2")).resolves.toMatchObject({ accessToken: "access:u1:Buyer Two" });
  });

  it("refuses a taken email and an unusable invitation before storing anything", async () => {
    const { users, pending, useCases } = fixture();
    await useCases.register(input);
    await useCases.confirmRegistration("registration-1");
    await expect(useCases.register(input)).rejects.toMatchObject({ category: "conflict" });
    await expect(useCases.register({ ...input, email: "other@acme.com", inviteCode: "spent" }))
      .rejects.toMatchObject({ category: "forbidden" });
    expect(users.size).toBe(1);
    expect(pending.size).toBe(0);
  });

  it("answers 503 without mail and stores nothing", async () => {
    const { pending, useCases } = fixture({ registrationMail: false });
    await expect(useCases.register(input)).rejects.toMatchObject({ category: "unavailable" });
    expect(pending.size).toBe(0);
  });

  it("treats a link older than a day as dead", async () => {
    const { pending, useCases } = fixture();
    await useCases.register(input);
    pending.get("buyer@acme.com")!.expiresAt = new Date(0);
    await expect(useCases.checkRegistration("registration-1")).rejects.toMatchObject({ category: "not-found" });
    await expect(useCases.confirmRegistration("registration-1")).rejects.toMatchObject({ category: "not-found" });
  });

  it("turns a conflict at confirmation into a dead link", async () => {
    const { users, useCases } = fixture();
    await useCases.register(input);
    users.set("u9", {
      id: "u9", name: "Other", email: "buyer@acme.com", login: null, passwordHash: "x", image: null,
      avatarPath: null, phone: null, telegram: null, isPlatformAdmin: false,
    } as never);
    await expect(useCases.confirmRegistration("registration-1")).rejects.toMatchObject({ category: "not-found" });
  });
});
