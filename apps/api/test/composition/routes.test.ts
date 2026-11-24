import { describe, expect, it } from "vitest";
import { createContainer } from "../../src/composition/create-container.js";
import { createRoutes, ROUTE_MOUNTS } from "../../src/composition/create-routes.js";

const expectedMounts = [
  "/api",
  "/api/auth",
  "/api/auth/two-factor",
  "/api/integrations/google",
  "/api/integrations/yandex",
  "/api/integrations/bitrix24",
  "/api/registration",
  "/api/trial-signups",
  "/api/intake",
  "/api/shared/:token",
  "/api",
  "/api/auth/me",
  "/api/two-factor",
  "/api/platform/two-factor",
  "/api/platform",
  "/api",
  "/api",
  "/api/organization/two-factor",
  "/api",
  "/api/support",
  "/api/onboarding",
  "/api",
  "/api",
  "/api/projects/:projectId/reports",
  "/api/reports",
  "/api/crm",
  "/api/tasks",
  "/api/task-images",
  "/api/task-documents",
  "/api/bitrix24",
  "/api/user",
  "/api/invites",
  "/api/members",
  "/api/audit",
  "/api/projects/:projectId",
  "/api/projects/:projectId/reports",
  "/api/projects/:projectId/documents",
  "/api/reports",
  "/api/projects",
  "/api/projects",
  "/api/projects",
  "/api/projects",
  "/api/projects",
  "/api/project-layout",
  "/api/project-groups",
  "/api/clients/:clientId/account",
  "/api/clients",
  "/api/campaigns",
  "/api/ad-sets",
  "/api/ad-creatives",
  "/api/ads",
  "/api/summary",
  "/api/tasks",
  "/api/crm/boards/:boardKey/imports",
  "/api/crm",
  "/api/task-images",
  "/api/task-documents",
  "/api",
  "/api",
  "/api/notifications",
  "/api/telegram",
  "/api/bitrix24",
  "/api",
];

describe("API composition", () => {
  it("keeps every current router and middleware mounted exactly once and in order", () => {
    expect(ROUTE_MOUNTS.map(({ path }) => path)).toEqual(expectedMounts);
    expect(ROUTE_MOUNTS.map(({ id }) => id)).toHaveLength(new Set(ROUTE_MOUNTS.map(({ id }) => id)).size);
  });

  it("builds one complete router from compatibility dependencies", () => {
    const router = createRoutes(createContainer());
    expect(router.stack).toHaveLength(ROUTE_MOUNTS.length);
  });
});
