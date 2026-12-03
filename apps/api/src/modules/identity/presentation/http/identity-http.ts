import { Router, type NextFunction, type Request, type Response } from "express";
import { AppError } from "#shared/domain/index.js";
import { avatarUpload } from "#shared/presentation/avatar-upload.js";
import { assertAvatarPath, assertAvatarPng } from "#shared/presentation/avatar.js";
import { createRateLimit } from "#shared/presentation/rate-limit.js";
import type { IdentityUseCases, SignInResult } from "#modules/identity/application/identity-use-cases.js";
import {
  languageSchema, loginSchema, passwordResetRequestSchema, passwordResetSchema, refreshSchema, registerSchema, updateProfileSchema,
} from "./identity-schemas.js";
import { clearAuthCookies, readCookie, REFRESH_COOKIE, setAuthCookies } from "./auth-cookies.js";

const resets = new Set<() => void>();
export function resetIdentityRateLimits(): void { resets.forEach((reset) => reset()); }
function userId(req: Request): string {
  if (!req.principal?.id) throw new AppError("unauthorized", "Authentication required");
  return req.principal.id;
}

function emailOf(req: Request): string {
  const email = (req.body as { email?: unknown } | undefined)?.email;
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function handle(action: (req: Request, res: Response) => Promise<void>) {
  return (req: Request, res: Response, next: NextFunction) => { action(req, res).catch(next); };
}
function answer(res: Response, result: SignInResult): void {
  if (result.kind === "challenge") {
    res.json({ twoFactor: { challenge: result.challenge, expiresAt: result.expiresAt.toISOString() } });
    return;
  }
  setAuthCookies(res, result.tokens);
  res.json(result.tokens);
}

export interface IdentityHttpHooks {
  readonly signedOut?: (userId: string) => void;
}

export function createIdentityHttpRouters(
  useCases: IdentityUseCases,
  hooks: IdentityHttpHooks = {},
) {
  const credentialLimit = createRateLimit({ windowMs: 900_000, limit: 10 });
  const sessionLimit = createRateLimit({ windowMs: 900_000, limit: 60 });
  const confirmLimit = createRateLimit({ windowMs: 900_000, limit: 30 });
  const perEmail = createRateLimit({ windowMs: 3_600_000, limit: 3, keyOf: emailOf });
  resets.add(() => { credentialLimit.reset(); sessionLimit.reset(); confirmLimit.reset(); perEmail.reset(); });
  const authRouter = Router();
  authRouter.post("/register", credentialLimit, perEmail, handle(async (req, res) => {
    const { client, project, ...account } = registerSchema.parse(req.body);
    await useCases.register({
      ...account,
      ...(client && project ? { registration: { client, project } } : {}),
    });
    res.status(202).send();
  }));
  authRouter.get("/register/confirm/:token", sessionLimit, handle(async (req, res) => {
    await useCases.checkRegistration(String(req.params.token));
    res.status(204).send();
  }));
  authRouter.post("/register/confirm/:token", confirmLimit, handle(async (req, res) => {
    const tokens = await useCases.confirmRegistration(String(req.params.token));
    setAuthCookies(res, tokens); res.status(201).json(tokens);
  }));
  authRouter.post("/login", credentialLimit, handle(async (req, res) => {
    answer(res, await useCases.login(loginSchema.parse(req.body), req.ip ?? "unknown"));
  }));
  authRouter.post("/password-reset", credentialLimit, handle(async (req, res) => {
    await useCases.requestPasswordReset(passwordResetRequestSchema.parse(req.body).email);
    res.status(202).send();
  }));
  authRouter.get("/password-reset/:token", sessionLimit, handle(async (req, res) => {
    await useCases.checkPasswordReset(String(req.params.token));
    res.status(204).send();
  }));
  authRouter.post("/password-reset/:token", credentialLimit, handle(async (req, res) => {
    const { password } = passwordResetSchema.parse(req.body);
    answer(res, await useCases.resetPassword(String(req.params.token), password, req.ip ?? "unknown"));
  }));
  authRouter.post("/refresh", sessionLimit, handle(async (req, res) => {
    const refreshToken = readCookie(req, REFRESH_COOKIE) ?? refreshSchema.parse(req.body).refreshToken;
    const tokens = await useCases.refresh(refreshToken);
    setAuthCookies(res, tokens); res.json(tokens);
  }));
  authRouter.post("/logout", sessionLimit, handle(async (req, res) => {
    const refreshToken = readCookie(req, REFRESH_COOKIE) ?? refreshSchema.parse(req.body).refreshToken;
    const signedOut = await useCases.logout(refreshToken);
    if (signedOut) hooks.signedOut?.(signedOut);
    clearAuthCookies(res); res.status(204).send();
  }));
  const userRouter = Router();
  userRouter.get("/profile", handle(async (req, res) => { res.json(await useCases.profile(userId(req))); }));
  userRouter.patch("/profile", handle(async (req, res) => {
    const tokens = await useCases.updateProfile(userId(req), updateProfileSchema.parse(req.body));
    setAuthCookies(res, tokens); res.json(tokens);
  }));
  userRouter.put("/language", handle(async (req, res) => {
    await useCases.setLanguage(userId(req), languageSchema.parse(req.body).language);
    res.status(204).send();
  }));
  userRouter.put("/avatar", avatarUpload.single("image"), handle(async (req, res) => {
    if (!req.file) throw new AppError("validation", "Avatar PNG is required");
    const avatarPath = String(req.body.avatarPath ?? "");
    assertAvatarPng(req.file.buffer); assertAvatarPath(avatarPath);
    await useCases.saveAvatar(userId(req), req.file.buffer, avatarPath);
    res.status(204).send();
  }));
  return { authRouter, userRouter };
}
