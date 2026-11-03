export type EmailParts = {
  subject: string;
  greeting?: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  footnote?: string;
};

export type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

const BRAND_COLOR = '#2f8f8b';
const TEXT_COLOR = '#1f2328';
const MUTED_COLOR = '#6b7280';

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => HTML_ESCAPES[character]);
}

function paragraphHtml(value: string, color = TEXT_COLOR, size = 15) {
  const body = escapeHtml(value).replace(/\n/g, '<br>');
  return `<p style="margin:0 0 16px;font-size:${size}px;line-height:1.6;color:${color};">${body}</p>`;
}

function actionHtml(action: NonNullable<EmailParts['action']>) {
  const url = escapeHtml(action.url);
  return [
    `<p style="margin:8px 0 24px;"><a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:${BRAND_COLOR};color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">${escapeHtml(action.label)}</a></p>`,
    paragraphHtml(
      `If the button does not work, copy this link into your browser:\n${action.url}`,
      MUTED_COLOR,
      13,
    ),
  ].join('');
}

function toText(parts: EmailParts) {
  const blocks = [
    parts.greeting,
    ...parts.paragraphs,
    parts.action && `${parts.action.label}: ${parts.action.url}`,
    parts.footnote,
  ];
  return blocks.filter(Boolean).join('\n\n');
}

function toHtml(parts: EmailParts) {
  const content = [
    parts.greeting && paragraphHtml(parts.greeting),
    ...parts.paragraphs.map((paragraph) => paragraphHtml(paragraph)),
    parts.action && actionHtml(parts.action),
    parts.footnote && paragraphHtml(parts.footnote, MUTED_COLOR, 13),
  ].join('');

  return `<!doctype html><html><body style="margin:0;padding:0;background:#f4f5f7;font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5f7;padding:32px 16px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;">
<tr><td style="padding:24px 32px;border-bottom:1px solid #e5e7eb;font-size:18px;font-weight:700;color:${BRAND_COLOR};">Sakan</td></tr>
<tr><td style="padding:28px 32px 12px;">${content}</td></tr>
</table>
<p style="margin:16px 0 0;font-size:12px;color:${MUTED_COLOR};">Sakan · Building management</p>
</td></tr></table></body></html>`;
}

export function composeEmail(parts: EmailParts): EmailContent {
  return { subject: parts.subject, text: toText(parts), html: toHtml(parts) };
}
