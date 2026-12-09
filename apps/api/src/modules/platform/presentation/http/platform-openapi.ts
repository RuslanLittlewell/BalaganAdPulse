import { z } from "zod";
import { MODULES, TARIFFS } from "@adpulse/access-policy";
import { arrayOf, ref, type ComponentDocs, type RouteDoc } from "#shared/presentation/openapi.js";
import { ONBOARDING_STEPS } from "#modules/onboarding/index.js";
import { ORGANIZATION_STATUSES } from "#modules/platform/domain/organization.js";
import { createOrganizationSchema, updateOrganizationSchema } from "./platform-schemas.js";

const platformOrganization = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  status: z.enum(ORGANIZATION_STATUSES),
  tariff: z.enum(TARIFFS),
  trialEndsAt: z.iso.datetime().nullable(),
  modules: z.array(z.enum(MODULES)),
  activeMembers: z.number().int(),
  createdAt: z.iso.datetime(),
  onboarding: z.object({
    steps: z.array(z.object({
      key: z.enum(ONBOARDING_STEPS),
      done: z.boolean(),
      skipped: z.boolean(),
      opened: z.boolean(),
      remindedAt: z.iso.datetime().nullable(),
      reminders: z.number().int(),
    })),
  }),
  lastActiveAt: z.iso.datetime().nullable(),
  firstAdmin: z.object({
    email: z.email().nullable(),
    state: z.enum(["PENDING", "ACCEPTED"]),
    registrationUrl: z.string().nullable(),
  }).nullable(),
});

const createdOrganization = z.object({
  organization: platformOrganization,
  registrationUrl: z.string(),
});

const organizationMember = z.object({
  membershipId: z.string(),
  name: z.string(),
  email: z.email().nullable(),
  login: z.string().nullable(),
  role: z.string(),
  status: z.string(),
  telegramLinked: z.boolean(),
  lastActiveAt: z.iso.datetime().nullable(),
});

export const platformComponents: ComponentDocs = {
  PlatformOrganization: platformOrganization,
  OrganizationMember: organizationMember,
  CreatedOrganization: createdOrganization,
};

export const platformDoc: RouteDoc = {
  tag: "Platform",
  tagDescription: "The organizations using this instance, managed by the platform administrator alone",
  operations: [
    {
      method: "get",
      path: "/organizations",
      summary: "List every organization on the instance",
      description: "Oldest first, with the tariff and trial end of each, the modules it is entitled to, its active members and the state of its first administrator's invitation.",
      success: { status: 200, description: "The organizations", schema: arrayOf(ref("PlatformOrganization")) },
      errors: [401, 403],
    },
    {
      method: "get",
      path: "/organizations/:id/members",
      summary: "List the people of one organization",
      description: "Admins first, then by name. Each person with the role, the membership status, whether the Telegram bot is linked and the last activity.",
      success: { status: 200, description: "The members", schema: arrayOf(ref("OrganizationMember")) },
      errors: [401, 403, 404],
    },
    {
      method: "post",
      path: "/organizations",
      summary: "Add an organization",
      description: "The tariff defaults to TRIAL, which lasts one calendar month. The tariff decides the modules and limits. An admin invitation is issued for the given email, and its registration link returned.",
      body: createOrganizationSchema,
      success: { status: 201, description: "The organization and its first administrator's registration link", schema: ref("CreatedOrganization") },
      errors: [400, 401, 403, 409],
    },
    {
      method: "patch",
      path: "/organizations/:id",
      summary: "Rename an organization, change its tariff, or suspend or reactivate it",
      description: "A tariff change applies to the next request. A module the new tariff lacks is hidden without deleting its data; records above a lower limit stay. A suspended organization's members are refused on every request until it is reactivated.",
      body: updateOrganizationSchema,
      success: { status: 200, description: "The organization as it now stands", schema: ref("PlatformOrganization") },
      errors: [400, 401, 403, 404],
    },
    {
      method: "delete",
      path: "/organizations/:id",
      summary: "Delete an organization",
      description: "Irreversible. Removes the organization with everything it holds, and the accounts of its people that belong to no other organization.",
      success: { status: 204, description: "The organization is gone" },
      errors: [401, 403, 404],
    },
  ],
};
