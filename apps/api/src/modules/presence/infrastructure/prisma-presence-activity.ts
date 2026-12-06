import type { PrismaClient } from "@prisma/client";
import type { PresenceActivityStore } from "../application/presence-service.js";

export class PrismaPresenceActivity implements PresenceActivityStore {
  constructor(private readonly prisma: PrismaClient) {}

  async record(userId: string, at: Date): Promise<void> {
    await this.prisma.user.updateMany({
      where: { id: userId, OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: at } }] },
      data: { lastActiveAt: at },
    });
  }
}
