import type { PrismaClient } from "@prisma/client";
import type { SignInPurpose, SignInRecord, SignIns } from "../application/sign-ins.js";

const record = { id: true, projectId: true, userId: true, integrationId: true, purpose: true, encryptedCredential: true } as const;

export type SignInProvider = "GOOGLE" | "YANDEX";

export class PrismaSignIns implements SignIns {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly provider: SignInProvider,
  ) {}

  async open(
    data: { projectId: string; userId: string; integrationId: string | null; purpose: SignInPurpose },
    now: Date,
    expiresAt: Date,
  ): Promise<SignInRecord> {
    await this.prisma.oAuthSignIn.deleteMany({ where: { expiresAt: { lt: now } } });
    const opened = await this.prisma.oAuthSignIn.create({ data: { ...data, provider: this.provider, expiresAt }, select: record });
    return this.withPurpose(opened);
  }

  async read(id: string, now: Date): Promise<SignInRecord | null> {
    const found = await this.prisma.oAuthSignIn.findFirst({ where: { id, provider: this.provider, expiresAt: { gt: now } }, select: record });
    return found ? this.withPurpose(found) : null;
  }

  async grant(id: string, encryptedCredential: string, now: Date, expiresAt: Date): Promise<boolean> {
    const updated = await this.prisma.oAuthSignIn.updateMany({
      where: { id, provider: this.provider, encryptedCredential: null, expiresAt: { gt: now } },
      data: { encryptedCredential, expiresAt },
    });
    return updated.count === 1;
  }

  async close(id: string): Promise<void> {
    await this.prisma.oAuthSignIn.deleteMany({ where: { id, provider: this.provider } });
  }

  private withPurpose<T extends { purpose: string }>(row: T): T & { purpose: SignInPurpose } {
    return { ...row, purpose: row.purpose === "SEARCH_CONSOLE" || row.purpose === "SITE_ANALYTICS" ? row.purpose : "ADS" };
  }
}
