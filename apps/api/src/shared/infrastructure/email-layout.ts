export interface EmailContent {
  readonly heading: string;
  readonly greeting?: string;
  readonly paragraphs: readonly string[];
  readonly action: { readonly label: string; readonly url: string };
  readonly expiryNote: string;
  readonly footerNote: string;
}

const PRODUCT = "Balagan BI";
const BACKGROUND = "#f4f4f5";
const TEXT = "#18181b";
const MUTED = "#52525b";
const ACCENT = "#18181b";
const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

export const escapeHtml = (value: string) => value
  .replaceAll("&", "&amp;")
  .replaceAll("<", "&lt;")
  .replaceAll(">", "&gt;")
  .replaceAll("\"", "&quot;")
  .replaceAll("'", "&#39;");

const paragraph = (value: string) =>
  `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:${TEXT};">${escapeHtml(value)}</p>`;

export function renderEmail(content: EmailContent): { html: string; text: string } {
  const url = escapeHtml(content.action.url);
  const body = [
    ...(content.greeting ? [paragraph(content.greeting)] : []),
    ...content.paragraphs.map(paragraph),
  ].join("");
  const html = [
    "<!DOCTYPE html>",
    "<html lang=\"ru\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">",
    `<title>${escapeHtml(content.heading)}</title></head>`,
    `<body style="margin:0;padding:0;background:${BACKGROUND};font-family:${FONT};">`,
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BACKGROUND};"><tr><td align="center" style="padding:32px 16px;">`,
    "<table role=\"presentation\" width=\"100%\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"max-width:600px;background:#ffffff;border-radius:8px;\">",
    `<tr><td style="padding:24px 32px;border-bottom:1px solid #e4e4e7;font-size:18px;font-weight:700;color:${TEXT};">${PRODUCT}</td></tr>`,
    "<tr><td style=\"padding:32px;\">",
    `<h1 style="margin:0 0 16px;font-size:22px;line-height:30px;color:${TEXT};">${escapeHtml(content.heading)}</h1>`,
    body,
    "<table role=\"presentation\" cellpadding=\"0\" cellspacing=\"0\" border=\"0\" style=\"margin:24px 0;\"><tr>",
    `<td align="center" bgcolor="${ACCENT}" style="border-radius:6px;"><a href="${url}" style="display:inline-block;padding:12px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:6px;">${escapeHtml(content.action.label)}</a></td>`,
    "</tr></table>",
    `<p style="margin:0 0 8px;font-size:13px;line-height:20px;color:${MUTED};">Если кнопка не работает, скопируйте ссылку в адресную строку браузера:</p>`,
    `<p style="margin:0 0 24px;font-size:13px;line-height:20px;word-break:break-all;"><a href="${url}" style="color:${MUTED};">${url}</a></p>`,
    `<p style="margin:0 0 8px;font-size:13px;line-height:20px;color:${MUTED};">${escapeHtml(content.expiryNote)}</p>`,
    `<p style="margin:0;font-size:13px;line-height:20px;color:${MUTED};">${escapeHtml(content.footerNote)}</p>`,
    "</td></tr>",
    `<tr><td style="padding:16px 32px;border-top:1px solid #e4e4e7;font-size:12px;line-height:18px;color:${MUTED};">Это автоматическое письмо от ${PRODUCT}. Отвечать на него не нужно.</td></tr>`,
    "</table></td></tr></table></body></html>",
  ].join("");
  const text = [
    content.heading,
    "",
    ...(content.greeting ? [content.greeting, ""] : []),
    ...content.paragraphs.flatMap((value) => [value, ""]),
    `${content.action.label}:`,
    content.action.url,
    "",
    content.expiryNote,
    content.footerNote,
    "",
    `Это автоматическое письмо от ${PRODUCT}. Отвечать на него не нужно.`,
  ].join("\n");
  return { html, text };
}
