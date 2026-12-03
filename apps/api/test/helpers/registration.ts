import { expect, vi } from "vitest";
import request from "supertest";
import type { Response } from "supertest";
import type { Express } from "express";
import { resetIdentityRateLimits } from "../../src/modules/identity/presentation/http/identity-http.js";
import { LogMailTransport, type MailMessage } from "../../src/shared/infrastructure/mail.js";

type Body = Record<string, unknown>;
type Client = Express | { post: (path: string) => request.Test };

const CONFIRM_LINK = /\/registration\/confirm\/([0-9a-f]+)/;

const withTelegram = (body: Body): Body => {
  const client = body.client as Body | undefined;
  return {
    telegram: "tester",
    ...body,
    ...(client ? { client: { telegram: "tester", ...client } } : {}),
  };
};

export const confirmationTokenOf = (message: MailMessage) => CONFIRM_LINK.exec(message.text)![1];

async function run(client: Client, body: Body): Promise<Response> {
  const agent = typeof client === "function" ? request(client) : client;
  const alreadySpied = vi.isMockFunction(LogMailTransport.prototype.send);
  const spy = alreadySpied
    ? vi.mocked(LogMailTransport.prototype.send)
    : vi.spyOn(LogMailTransport.prototype, "send").mockImplementation(async () => undefined);
  resetIdentityRateLimits();
  try {
    const before = spy.mock.calls.length;
    const registered = await agent.post("/api/auth/register").send(withTelegram(body));
    if (registered.status !== 202) return registered;
    await vi.waitFor(() => expect(spy.mock.calls.length).toBeGreaterThan(before));
    const token = confirmationTokenOf(spy.mock.calls.at(-1)![0]);
    return await agent.post(`/api/auth/register/confirm/${token}`);
  } finally {
    if (!alreadySpied) spy.mockRestore();
  }
}

export function registerAccount(client: Client, body: Body): Promise<Response> & { expect: (status: number) => Promise<Response> } {
  const result = run(client, body) as Promise<Response> & { expect: (status: number) => Promise<Response> };
  result.expect = (status) => result.then((response) => {
    expect(response.status).toBe(status);
    return response;
  });
  return result;
}
