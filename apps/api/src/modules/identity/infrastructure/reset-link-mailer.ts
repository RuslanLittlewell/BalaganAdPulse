import type { MailMessage, MailTransport } from "#shared/infrastructure/mail.js";
import { renderEmail } from "#shared/infrastructure/email-layout.js";
import type { ResetLinkDelivery } from "../application/ports.js";

export function resetLinkMessage(recipient: { email: string; name: string }, link: string): MailMessage {
  return {
    to: recipient.email,
    subject: "Восстановление пароля в Balagan BI",
    ...renderEmail({
      heading: "Восстановление пароля",
      greeting: `Здравствуйте, ${recipient.name}!`,
      paragraphs: [`Мы получили запрос на смену пароля для аккаунта ${recipient.email}. Нажмите кнопку, чтобы задать новый пароль.`],
      action: { label: "Задать новый пароль", url: link },
      expiryNote: "Ссылка действует 1 час и сработает один раз.",
      footerNote: "Если вы не запрашивали восстановление пароля, просто проигнорируйте это письмо: пароль останется прежним.",
    }),
  };
}

export class ResetLinkMailer implements ResetLinkDelivery {
  readonly available: boolean;

  constructor(
    private readonly transport: MailTransport | null,
    private readonly appUrl: string | null,
  ) {
    this.available = transport !== null && appUrl !== null;
  }

  deliver(recipient: { email: string; name: string }, token: string): void {
    if (!this.transport || !this.appUrl) return;
    const link = `${this.appUrl}/password-reset/${token}`;
    this.transport.send(resetLinkMessage(recipient, link)).catch((error: unknown) => {
      console.error("Failed to send a password reset email:", error);
    });
  }
}
