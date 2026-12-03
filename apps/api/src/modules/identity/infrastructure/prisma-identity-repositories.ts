import { Prisma, type PrismaClient } from "@prisma/client";
import { AppError } from "#shared/domain/index.js";
import type { TransactionContext } from "#shared/application/index.js";
import type { PrismaUnitOfWork } from "#shared/infrastructure/prisma-unit-of-work.js";
import type { PasswordResetRepository, PendingRegistration, PendingRegistrationRepository, RefreshSessionRepository, UserRepository } from "../application/ports.js";
import type { Language } from "../domain/identity-user.js";

export class PrismaUserRepository implements UserRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly unitOfWork: PrismaUnitOfWork<Prisma.TransactionClient>,
  ) {}

  findByEmail(email: string) { return this.prisma.user.findUnique({ where: { email } }); }
  findByLogin(login: string) { return this.prisma.user.findUnique({ where: { login } }); }
  findById(id: string) { return this.prisma.user.findUnique({ where: { id } }); }

  async create(context: TransactionContext, input: { name: string; email: string; passwordHash: string }) {
    try {
      return await this.unitOfWork.clientFor<Prisma.TransactionClient>(context).user.create({ data: input });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        throw new AppError("conflict", "This email is already registered");
      }
      throw error;
    }
  }

  update(context: TransactionContext, id: string, input: { name: string; passwordHash?: string }) {
    const data = input.passwordHash ? { ...input, issuedPassword: null } : input;
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).user.update({ where: { id }, data });
  }

  setPassword(context: TransactionContext, id: string, passwordHash: string) {
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).user.update({
      where: { id }, data: { passwordHash, issuedPassword: null },
    });
  }

  setAvatar(context: TransactionContext, id: string, input: { image: string; avatarPath: string }): Promise<void> {
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).user.update({ where: { id }, data: input }).then(() => undefined);
  }

  setLanguage(context: TransactionContext, id: string, language: Language): Promise<void> {
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).user.update({ where: { id }, data: { language } }).then(() => undefined);
  }
}

export class PrismaRefreshSessionRepository implements RefreshSessionRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly unitOfWork: PrismaUnitOfWork<Prisma.TransactionClient>,
  ) {}

  save(context: TransactionContext, value: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).refreshToken.create({ data: value }).then(() => undefined);
  }

  find(tokenHash: string) {
    return this.prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } });
  }

  revoke(context: TransactionContext, tokenHash: string): Promise<void> {
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).refreshToken.deleteMany({ where: { tokenHash } }).then(() => undefined);
  }

  revokeAll(context: TransactionContext, userId: string): Promise<void> {
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).refreshToken.deleteMany({ where: { userId } }).then(() => undefined);
  }
}

export class PrismaPasswordResetRepository implements PasswordResetRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly unitOfWork: PrismaUnitOfWork<Prisma.TransactionClient>,
  ) {}

  replace(context: TransactionContext, value: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void> {
    const { userId, ...link } = value;
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).passwordReset
      .upsert({ where: { userId }, create: value, update: link })
      .then(() => undefined);
  }

  find(tokenHash: string) {
    return this.prisma.passwordReset.findUnique({ where: { tokenHash }, select: { userId: true, expiresAt: true } });
  }

  async consume(context: TransactionContext, tokenHash: string): Promise<boolean> {
    const { count } = await this.unitOfWork.clientFor<Prisma.TransactionClient>(context).passwordReset.deleteMany({ where: { tokenHash } });
    return count > 0;
  }
}

export class PrismaPendingRegistrationRepository implements PendingRegistrationRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly unitOfWork: PrismaUnitOfWork<Prisma.TransactionClient>,
  ) {}

  replace(context: TransactionContext, value: PendingRegistration): Promise<void> {
    const { email, id: _id, payload, ...link } = value;
    const json = payload as Prisma.InputJsonValue;
    return this.unitOfWork.clientFor<Prisma.TransactionClient>(context).pendingRegistration
      .upsert({
        where: { email },
        create: { ...value, payload: json },
        update: { ...link, payload: json, createdAt: new Date() },
      })
      .then(() => undefined);
  }

  find(tokenHash: string): Promise<PendingRegistration | null> {
    return this.prisma.pendingRegistration.findUnique({ where: { tokenHash } });
  }

  async consume(context: TransactionContext, tokenHash: string): Promise<boolean> {
    const { count } = await this.unitOfWork.clientFor<Prisma.TransactionClient>(context).pendingRegistration
      .deleteMany({ where: { tokenHash } });
    return count > 0;
  }
}
