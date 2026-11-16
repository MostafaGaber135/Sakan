import { absoluteUrl } from '@/lib/app-url';
import { BRAND_BACKGROUND, BRAND_COLOR } from '@/lib/brand';

const LOGO_PATH = '/icon/192';
const LOGO_SIZE = 32;

/** Where the logo is online; single emails swap it for an inline copy (see server/email.ts). */
export function emailLogoUrl() {
  return absoluteUrl(LOGO_PATH);
}

export type EmailParts = {
  subject: string;
  heading?: string;
  greeting?: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  /** A one-time code, shown large and left to right; account emails carry this instead of a link. */
  code?: string;
  footnote?: string;
};

/** Language-dependent text and direction around the message itself. */
export type EmailChrome = {
  direction: 'ltr' | 'rtl';
  lang: string;
  footer: string;
  copyLink: string;
  brand: string;
};

export type EmailContent = {
  subject: string;
  text: string;
  html: string;
};

const TEXT_COLOR = '#1c1b19';
const MUTED_COLOR = '#6b675f';
const PAGE_COLOR = BRAND_BACKGROUND;
const BORDER_COLOR = '#e4e2dd';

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

function actionHtml(action: NonNullable<EmailParts['action']>, chrome: EmailChrome) {
  const url = escapeHtml(action.url);
  return [
    `<p style="margin:8px 0 24px;"><a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:${BRAND_COLOR};color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;">${escapeHtml(action.label)}</a></p>`,
    paragraphHtml(`${chrome.copyLink}\n${action.url}`, MUTED_COLOR, 13),
  ].join('');
}

function codeHtml(code: string) {
  return `<p dir="ltr" style="margin:8px 0 24px;text-align:center;"><span style="display:inline-block;padding:12px 20px;border-radius:8px;background:${PAGE_COLOR};border:1px solid ${BORDER_COLOR};font-family:Consolas,Menlo,monospace;font-size:30px;font-weight:600;letter-spacing:8px;color:${TEXT_COLOR};">${escapeHtml(code)}</span></p>`;
}

function toText(parts: EmailParts) {
  const blocks = [
    parts.greeting,
    ...parts.paragraphs,
    parts.code,
    parts.action && `${parts.action.label}: ${parts.action.url}`,
    parts.footnote,
  ];
  return blocks.filter(Boolean).join('\n\n');
}

function toHtml(parts: EmailParts, chrome: EmailChrome) {
  const start = chrome.direction === 'rtl' ? 'right' : 'left';
  const content = [
    parts.greeting && paragraphHtml(parts.greeting),
    ...parts.paragraphs.map((paragraph) => paragraphHtml(paragraph)),
    parts.code && codeHtml(parts.code),
    parts.action && actionHtml(parts.action, chrome),
    parts.footnote && paragraphHtml(parts.footnote, MUTED_COLOR, 13),
  ].join('');

  const heading = escapeHtml(parts.heading ?? parts.subject);
  const logo = `<table role="presentation" cellpadding="0" cellspacing="0"><tr>
<td style="vertical-align:middle;"><img src="${escapeHtml(emailLogoUrl())}" width="${LOGO_SIZE}" height="${LOGO_SIZE}" alt="${escapeHtml(chrome.brand)}" style="display:block;width:${LOGO_SIZE}px;height:${LOGO_SIZE}px;border:0;border-radius:8px;"></td>
<td style="padding-${start}:10px;font-size:17px;font-weight:600;color:${TEXT_COLOR};vertical-align:middle;">${escapeHtml(chrome.brand)}</td>
</tr></table>`;

  return `<!doctype html><html lang="${escapeHtml(chrome.lang)}" dir="${chrome.direction}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${heading}</title></head>
<body style="margin:0;padding:0;background:${PAGE_COLOR};direction:${chrome.direction};text-align:${start};font-family:'IBM Plex Sans','IBM Plex Sans Arabic',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;">${escapeHtml(parts.paragraphs[0] ?? '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAGE_COLOR};padding:40px 16px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;">
<tr><td style="padding:0 4px 20px;">${logo}</td></tr>
<tr><td style="background:#ffffff;border:1px solid ${BORDER_COLOR};border-radius:12px;overflow:hidden;">
<div style="height:4px;background:${BRAND_COLOR};"></div>
<div style="padding:32px 32px 16px;">
<h1 style="margin:0 0 20px;font-size:21px;line-height:1.35;font-weight:600;color:${TEXT_COLOR};">${heading}</h1>
${content}
</div>
</td></tr>
<tr><td style="padding:20px 4px 0;font-size:12px;line-height:1.6;color:${MUTED_COLOR};">${escapeHtml(chrome.footer)}</td></tr>
</table>
</td></tr></table></body></html>`;
}

export function composeEmail(parts: EmailParts, chrome: EmailChrome): EmailContent {
  return { subject: parts.subject, text: toText(parts), html: toHtml(parts, chrome) };
}
