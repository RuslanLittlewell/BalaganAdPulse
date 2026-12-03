import type { MailMessage, MailTransport } from "#shared/infrastructure/mail.js";
import { renderEmail } from "#shared/infrastructure/email-layout.js";
import type { RegistrationLinkDelivery } from "../application/ports.js";

export function registrationLinkMessage(recipient: { email: string; name: string }, link: string): MailMessage {
  return {
    to: recipient.email,
    subject: "Подтверждение почты в Balagan BI",
    ...renderEmail({
      heading: "Подтвердите почту",
      greeting: `Здравствуйте, ${recipient.name}!`,
      paragraphs: [`Вы зарегистрировались в Balagan BI с адресом ${recipient.email}. Подтвердите почту, и мы создадим ваш аккаунт.`],
      action: { label: "Подтвердить почту", url: link },
      expiryNote: "Ссылка действует 24 часа и сработает один раз.",
      footerNote: "Если вы не регистрировались в Balagan BI, просто проигнорируйте это письмо: аккаунт не будет создан.",
    }),
  };
}

export class RegistrationLinkMailer implements RegistrationLinkDelivery {
  readonly available: boolean;

  constructor(
    private readonly transport: MailTransport | null,
    private readonly appUrl: string | null,
  ) {
    this.available = transport !== null && appUrl !== null;
  }

  deliver(recipient: { email: string; name: string }, token: string): void {
    if (!this.transport || !this.appUrl) return;
    const link = `${this.appUrl}/registration/confirm/${token}`;
    this.transport.send(registrationLinkMessage(recipient, link)).catch((error: unknown) => {
      console.error("Failed to send a registration confirmation email:", error);
    });
  }
}
