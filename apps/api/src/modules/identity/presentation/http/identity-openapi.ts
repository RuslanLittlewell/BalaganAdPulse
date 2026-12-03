import { z } from "zod";
import { avatarUploadBody } from "#shared/presentation/avatar.js";
import { ref, type ComponentDocs, type RouteDoc } from "#shared/presentation/openapi.js";
import {
  languageSchema, loginSchema, passwordResetRequestSchema, passwordResetSchema, refreshSchema, registerSchema, updateProfileSchema,
} from "./identity-schemas.js";

const tokenPair = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});

const accessToken = z.object({ accessToken: z.string() });

const profile = z.object({
  name: z.string(),
  email: z.email().nullable(),
  login: z.string().nullable(),
  image: z.string().nullable(),
  avatarPath: z.string().nullable(),
  phone: z.string().nullable(),
  telegram: z.string().nullable(),
});

const signIn = z.union([
  tokenPair,
  z.object({ twoFactor: z.object({ challenge: z.string(), expiresAt: z.string() }) }),
]);

export const identityComponents: ComponentDocs = {
  TokenPair: tokenPair,
  SignIn: signIn,
  AccessToken: accessToken,
  ProfileSession: accessToken.extend({ refreshToken: z.string().optional() }),
  Profile: profile,
};

export const authDoc: RouteDoc = {
  tag: "Authentication",
  tagDescription: "Registering against an invitation, signing in, and the tokens that follow",
  operations: [
    {
      method: "post",
      path: "/register",
      summary: "Register against an invitation",
      description: "Checks the invitation and the input, stores the request and emails a confirmation link. No account exists until the link is confirmed. A client invitation also carries the contact and the first project. `telegram` is required.",
      open: true,
      body: registerSchema,
      success: { status: 202, description: "The request is stored and a confirmation link is sent" },
      errors: [400, 403, 409, 429, 503],
    },
    {
      method: "get",
      path: "/register/confirm/:token",
      summary: "Check a registration confirmation link",
      open: true,
      success: { status: 204, description: "The link can still create the account" },
      errors: [404, 429],
    },
    {
      method: "post",
      path: "/register/confirm/:token",
      summary: "Confirm the email and create the account",
      description: "Creates the account, redeems the invitation and signs in. A link works once, for 24 hours.",
      open: true,
      success: { status: 201, description: "The session, also set as cookies", schema: ref("TokenPair") },
      errors: [404, 429],
    },
    {
      method: "post",
      path: "/login",
      summary: "Exchange credentials for a session",
      description: "Takes an email, or the login of an account the agency issued. The value is matched against logins first, then against emails. An account with two-factor sign-in on an unconfirmed address gets a challenge instead of a session, to finish at `POST /api/auth/two-factor`.",
      open: true,
      body: loginSchema,
      success: { status: 200, description: "The session, also set as cookies, or a two-factor challenge", schema: ref("SignIn") },
      errors: [400, 401, 403, 429],
    },
    {
      method: "post",
      path: "/password-reset",
      summary: "Ask for a password reset link",
      description: "Emails a link to set a new password when an account uses the address. The answer is the same either way.",
      open: true,
      body: passwordResetRequestSchema,
      success: { status: 202, description: "The request is taken; a link is sent if an account uses the email" },
      errors: [400, 429, 503],
    },
    {
      method: "get",
      path: "/password-reset/:token",
      summary: "Check a password reset link",
      open: true,
      success: { status: 204, description: "The link can still set a password" },
      errors: [404, 429],
    },
    {
      method: "post",
      path: "/password-reset/:token",
      summary: "Set a new password with a reset link",
      description: "Replaces the password, ends every other session and signs in, or returns a two-factor challenge on an unconfirmed address.",
      open: true,
      body: passwordResetSchema,
      success: { status: 200, description: "The new session, also set as cookies, or a two-factor challenge", schema: ref("SignIn") },
      errors: [400, 404, 429],
    },
    {
      method: "post",
      path: "/refresh",
      summary: "Renew the access token",
      description: "Reads the refresh token from its cookie, falling back to the body.",
      open: true,
      body: refreshSchema,
      bodyRequired: false,
      success: { status: 200, description: "A fresh access token", schema: ref("AccessToken") },
      errors: [400, 401, 429],
    },
    {
      method: "post",
      path: "/logout",
      summary: "End the session",
      open: true,
      body: refreshSchema,
      bodyRequired: false,
      success: { status: 204, description: "The session is over and its cookies are cleared" },
      errors: [400, 401, 429],
    },
  ],
};

export const userDoc: RouteDoc = {
  tag: "Profile",
  tagDescription: "The signed-in user's own name, contact details, password, avatar and interface language",
  operations: [
    {
      method: "get",
      path: "/profile",
      summary: "Read the signed-in user's profile",
      success: { status: 200, description: "The profile, with the avatar as a data URL", schema: ref("Profile") },
      errors: [401, 404],
    },
    {
      method: "patch",
      path: "/profile",
      summary: "Change the profile, and optionally the password",
      description: "A password change revokes all refresh sessions and issues a replacement session for this browser. Existing access tokens retain their expiry.",
      body: updateProfileSchema,
      success: { status: 200, description: "A fresh access token, plus a new refresh token when the password changes; also set as cookies", schema: ref("ProfileSession") },
      errors: [400, 401, 403, 404],
    },
    {
      method: "put",
      path: "/language",
      summary: "Save the interface language of the account",
      description: "Every browser that signs in to the account switches to this language. The session names it as `user.language`.",
      body: languageSchema,
      success: { status: 204, description: "The language is stored" },
      errors: [400, 401],
    },
    {
      method: "put",
      path: "/avatar",
      summary: "Save the avatar",
      description: "A PNG of up to 1 MB, with the avatar configuration that generated it.",
      bodyType: "multipart/form-data",
      body: avatarUploadBody,
      success: { status: 204, description: "The avatar is stored" },
      errors: [400, 401],
    },
  ],
};
