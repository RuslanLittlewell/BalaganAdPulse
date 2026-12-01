import { z } from "zod";
import { LIMITED_RESOURCES, MODULES, ROLES, TARIFFS } from "@adpulse/access-policy";
import { arrayOf, ref, type ComponentDocs, type RouteDoc } from "#shared/presentation/openapi.js";
import { MEMBER_KINDS } from "#modules/members/application/ports.js";
import { LANGUAGES } from "#modules/identity/index.js";
import { setAccessSchema, updateMemberSchema } from "./member-schemas.js";

const member = z.object({
  id: z.uuid(),
  userId: z.uuid(),
  orgId: z.uuid(),
  name: z.string(),
  email: z.email().nullable(),
  image: z.string().nullable(),
  phone: z.string().nullable(),
  telegram: z.string().nullable(),
  role: z.enum(ROLES),
  status: z.enum(["ACTIVE", "SUSPENDED"]),
  createdAt: z.iso.datetime(),
  campaigns: z.array(z.object({ id: z.uuid(), name: z.string(), projectId: z.uuid() })).describe("A partner's campaigns; empty for every other role"),
});

const accessGrant = z.object({
  membershipId: z.uuid(),
  clientId: z.uuid(),
  projectId: z.uuid().nullable(),
});

const session = z.object({
  user: z.object({
    id: z.uuid(),
    name: z.string(),
    email: z.email().nullable(),
    login: z.string().nullable(),
    image: z.string().nullable(),
    language: z.enum(LANGUAGES).nullable().describe("The interface language chosen for the account; null until one is saved"),
  }),
  platformAdmin: z.boolean(),
  organization: z.object({
    id: z.uuid(),
    name: z.string(),
    slug: z.string(),
    status: z.enum(["ACTIVE", "SUSPENDED"]),
  }).nullable(),
  role: z.enum(ROLES).nullable(),
  membershipId: z.uuid().nullable(),
  partner: z.object({ campaignIds: z.array(z.uuid()), projectId: z.uuid() }).nullable(),
  clientIds: z.array(z.uuid()),
  modules: z.array(z.enum(MODULES)),
  tariff: z.object({
    tariff: z.enum(TARIFFS),
    trialEndsAt: z.iso.datetime().nullable(),
    trialExpired: z.boolean(),
    limits: z.record(z.enum(LIMITED_RESOURCES), z.number().int().nullable()),
    usage: z.record(z.enum(LIMITED_RESOURCES), z.number().int()),
  }).nullable(),
});

export const memberComponents: ComponentDocs = {
  Member: member,
  AccessGrant: accessGrant,
  Session: session,
};

export const memberDoc: RouteDoc = {
  tag: "Members",
  tagDescription: "The people in the organization, their roles and the clients they reach",
  operations: [
    {
      method: "get",
      path: "/",
      summary: "List the organization's members",
      description: "Naming a client lists that client's own people instead of the agency's; naming one of its projects too keeps only those whose grants reach it.",
      query: z.object({
        kind: z.enum(MEMBER_KINDS).optional(),
        clientId: z.uuid().optional(),
        projectId: z.uuid().optional(),
      }),
      success: { status: 200, description: "The members", schema: arrayOf(ref("Member")) },
      errors: [400, 401, 403, 404],
    },
    {
      method: "patch",
      path: "/:id",
      summary: "Change a member's role or status",
      body: updateMemberSchema,
      success: { status: 200, description: "The member as it now stands", schema: ref("Member") },
      errors: [400, 401, 403, 404, 409],
    },
    {
      method: "delete",
      path: "/:id",
      summary: "Remove a member from the organization",
      success: { status: 204, description: "The membership is gone" },
      errors: [401, 403, 404, 409],
    },
    {
      method: "get",
      path: "/:id/avatar",
      summary: "Read a member's avatar",
      success: {
        status: 200,
        description: "The avatar as a PNG",
        contentType: "image/png",
        schema: { type: "string", format: "binary" },
      },
      errors: [401, 403, 404],
    },
    {
      method: "get",
      path: "/:id/access",
      summary: "List a member's grants",
      success: { status: 200, description: "The grants", schema: arrayOf(ref("AccessGrant")) },
      errors: [401, 403, 404],
    },
    {
      method: "put",
      path: "/:id/access",
      summary: "Replace a member's grants",
      description: "A grant naming no project reaches the whole client.",
      body: setAccessSchema,
      success: { status: 200, description: "The grants as they now stand", schema: arrayOf(ref("AccessGrant")) },
      errors: [400, 401, 403, 404],
    },
  ],
};

export const sessionDoc: RouteDoc = {
  tag: "Session",
  tagDescription: "Who the caller is, where they belong and what they reach",
  operations: [
    {
      method: "get",
      path: "/",
      summary: "Describe the signed-in session",
      description: "The user, their organization, their role, the clients they reach and the modules the organization is entitled to, and its tariff with limits and current usage. The platform administrator belongs to no organization. A member of a suspended organization is described with no clients and no modules.",
      success: { status: 200, description: "The session", schema: ref("Session") },
      errors: [401, 403, 404],
    },
  ],
};
