import type { MailMessage, MailTransport } from "#shared/infrastructure/mail.js";
import { renderEmail } from "#shared/infrastructure/email-layout.js";
import type { TrialLinkDelivery } from "../application/ports.js";

export function trialLinkMessage(email: string, link: string): MailMessage {
  return {
    to: email,
    subject: "Подтверждение регистрации в Balagan BI",
    ...renderEmail({
      heading: "Подтвердите регистрацию",
      greeting: "Здравствуйте!",
      paragraphs: ["Чтобы создать организацию в Balagan BI и начать пробный период, подтвердите свою почту."],
      action: { label: "Подтвердить регистрацию", url: link },
      expiryNote: "Ссылка действует 24 часа и сработает один раз.",
      footerNote: "Если вы не регистрировались в Balagan BI, просто проигнорируйте это письмо: ничего не будет создано.",
    }),
  };
}

export class TrialLinkMailer implements TrialLinkDelivery {
  readonly available: boolean;

  constructor(
    private readonly transport: MailTransport | null,
    private readonly appUrl: string | null,
  ) {
    this.available = transport !== null && appUrl !== null;
  }

  deliver(recipient: { email: string; name: string; organizationName: string }, token: string): void {
    if (!this.transport || !this.appUrl) return;
    const link = `${this.appUrl}/trial/confirm/${token}`;
    this.transport.send(trialLinkMessage(recipient.email, link)).catch((error: unknown) => {
      console.error("Failed to send a trial confirmation email:", error);
    });
  }
}
