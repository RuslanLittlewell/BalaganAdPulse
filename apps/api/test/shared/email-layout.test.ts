import { describe, expect, it } from "vitest";
import { renderEmail } from "../../src/shared/infrastructure/email-layout.js";
import { resetLinkMessage } from "../../src/modules/identity/infrastructure/reset-link-mailer.js";
import { registrationLinkMessage } from "../../src/modules/identity/infrastructure/registration-link-mailer.js";
import { trialLinkMessage } from "../../src/modules/trial-signups/infrastructure/trial-link-mailer.js";

const content = {
  heading: "Заголовок",
  greeting: "Здравствуйте, Анна!",
  paragraphs: ["Первый абзац.", "Второй абзац."],
  action: { label: "Нажмите", url: "https://app.example/x/abc?a=1&b=2" },
  expiryNote: "Ссылка действует час.",
  footerNote: "Если это были не вы, проигнорируйте письмо.",
};

describe("renderEmail", () => {
  it("builds the header, heading, button, written-out link, notes and footer", () => {
    const { html } = renderEmail(content);

    expect(html).toContain("Balagan BI");
    expect(html).toContain("<h1");
    expect(html).toContain("Заголовок");
    expect(html).toContain("Нажмите</a>");
    expect(html.match(/https:\/\/app\.example\/x\/abc\?a=1&amp;b=2/g)).toHaveLength(3);
    expect(html).toContain("Ссылка действует час.");
    expect(html).toContain("проигнорируйте письмо");
    expect(html).toContain("max-width:600px");
  });

  it("loads no images or scripts", () => {
    const { html } = renderEmail(content);
    expect(html).not.toMatch(/<img|<script|<link|url\(/i);
  });

  it("carries the same content as plain text", () => {
    const { text } = renderEmail(content);
    expect(text).toContain("Заголовок");
    expect(text).toContain("Здравствуйте, Анна!");
    expect(text).toContain("Первый абзац.");
    expect(text).toMatch(/^https:\/\/app\.example\/x\/abc\?a=1&b=2$/m);
    expect(text).toContain("Ссылка действует час.");
    expect(text).toContain("проигнорируйте письмо");
  });

  it("escapes every value", () => {
    const { html } = renderEmail({
      ...content,
      greeting: "Здравствуйте, <b>Ann</b>!",
      action: { label: "<i>go</i>", url: "https://x.example/\"onmouseover=\"1" },
    });
    expect(html).not.toContain("<b>Ann</b>");
    expect(html).not.toContain("<i>go</i>");
    expect(html).toContain("&lt;b&gt;Ann&lt;/b&gt;");
    expect(html).not.toContain("\"onmouseover=\"1");
  });
});

describe("the product emails", () => {
  const link = "https://app.example/t/0123";
  const messages = [
    ["reset", resetLinkMessage({ email: "a@b.co", name: "<b>Ann</b>" }, link)],
    ["registration", registrationLinkMessage({ email: "a@b.co", name: "<b>Ann</b>" }, link)],
    ["trial", trialLinkMessage("a@b.co", link)],
  ] as const;

  it.each(messages)("builds the %s email from the shared layout", (_name, message) => {
    expect(message.html).toContain("Balagan BI");
    expect(message.html).toContain(`href="${link}"`);
    expect(message.html).not.toContain("<b>Ann</b>");
    expect(message.text).toContain(link);
    expect(message.text).toMatch(/действует/);
  });
});
