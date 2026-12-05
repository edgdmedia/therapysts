/**
 * Email signatures — three table-only, inline-style templates for copy-paste
 * into Gmail, Outlook, Apple Mail or Yahoo Mail. Every value is escaped.
 *
 * Email-client rules enforced throughout:
 *   • Tables + inline styles only (no <style> blocks, no Flexbox)
 *   • No SVG or external resources
 *   • Images by absolute https:// URL
 *   • max width ~480 px
 */
export interface EmailSignatureInput {
  name: string;
  kindLabel: string;
  url: string;
  /** Absolute https:// URL of the practitioner's profile photo (optional). */
  photoUrl?: string | null;
  /**
   * Six-character hex without #: `#RRGGBB`.
   * Used as the accent bar in the Brand Bar template.
   */
  brandColor?: string | null;
}

export type EmailSignatureTemplate = 'classic' | 'compact' | 'brand-bar';

/** The characters that matter in an HTML text node or attribute value. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isHttpsUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password;
  } catch {
    return false;
  }
}

/**
 * Wraps a string in a <td> so all our templates can share the same outer shell
 * regardless of inner content.
 */
function cell(
  content: string,
  extra: string,
): string {
  return `<td style="${extra}">${content}</td>`;
}

// ---------------------------------------------------------------------------
// Template generators (all return inline-html table strings)
// ---------------------------------------------------------------------------

/**
 * Classic — left-aligned, photo on the left, name / kind / link stacked.
 */
function classic(input: {
  name: string;
  kindLabel: string;
  url: string;
  photoUrl?: string | null;
}): string {
  const safeName = escapeHtml(input.name);
  const safeKind = escapeHtml(input.kindLabel);
  const safeUrl = escapeHtml(input.url);
  const link = isHttpsUrl(input.url)
    ? `<a href="${safeUrl}" style="color:#0F3A53;text-decoration:none;">${safeUrl}</a>`
    : `<span style="color:#475569;">${safeUrl}</span>`;

  const photoCell = input.photoUrl && isHttpsUrl(input.photoUrl)
    ? `<img src="${escapeHtml(input.photoUrl)}" width="72" height="72" style="display:block;border-radius:999px;object-fit:cover;" alt="" />`
    : '';

  return [
    `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Helvetica,Arial,sans-serif;color:#0F172A;font-size:13px;line-height:1.5;">`,
    photoCell
      ? `<tr>${cell(photoCell, 'padding:0 16px 0 0;vertical-align:top;')}${cell(`<p style="font-size:15px;font-weight:bold;margin:0 0 4px 0;">${safeName}</p><p style="font-size:13px;color:#475569;margin:0 0 8px 0;">${safeKind}</p><p style="font-size:12px;margin:0;"><span style="color:#64748B;">Profile:</span>&nbsp;${link}</p>`, 'padding:0;vertical-align:top;')}</tr>`
      : `<tr>${cell(`<p style="font-size:15px;font-weight:bold;margin:0 0 4px 0;">${safeName}</p><p style="font-size:13px;color:#475569;margin:0 0 8px 0;">${safeKind}</p><p style="font-size:12px;margin:0;"><span style="color:#64748B;">Profile:</span>&nbsp;${link}</p>`, 'padding:0;')}</tr>`,
    `</table>`,
  ].join('');
}

/**
 * Compact — two-row, no photo, name + kind on the first row, profile link on
 * the second. One line of text, narrowest of the three.
 */
function compact(input: {
  name: string;
  kindLabel: string;
  url: string;
}): string {
  const safeName = escapeHtml(input.name);
  const safeKind = escapeHtml(input.kindLabel);
  const safeUrl = escapeHtml(input.url);
  const link = isHttpsUrl(input.url)
    ? `<a href="${safeUrl}" style="color:#0F3A53;text-decoration:none;">${safeUrl}</a>`
    : `<span style="color:#475569;">${safeUrl}</span>`;

  return [
    `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Helvetica,Arial,sans-serif;color:#0F172A;font-size:12.5px;line-height:1.4;">`,
    `<tr>${cell(`<b>${safeName}</b>&nbsp;·&nbsp;${safeKind}`, 'padding:0;')}</tr>`,
    `<tr>${cell(`<span style="color:#64748B;">Profile:</span>&nbsp;${link}`, 'padding:6px 0 0 0;')}</tr>`,
    `</table>`,
  ].join('');
}

/**
 * Brand Bar — the same content as Classic but with a 4 px coloured strip at
 * the top of the table using the practitioner's brand colour (defaulting to
 * Therapysts' navy).
 */
function brandBar(input: {
  name: string;
  kindLabel: string;
  url: string;
  photoUrl?: string | null;
  brandColor?: string | null;
}): string {
  const barColor = input.brandColor && /^#[0-9A-Fa-f]{6}$/.test(input.brandColor)
    ? input.brandColor
    : '#0F3A53';

  const safeName = escapeHtml(input.name);
  const safeKind = escapeHtml(input.kindLabel);
  const safeUrl = escapeHtml(input.url);
  const link = isHttpsUrl(input.url)
    ? `<a href="${safeUrl}" style="color:#0F3A53;text-decoration:none;">${safeUrl}</a>`
    : `<span style="color:#475569;">${safeUrl}</span>`;

  const photoCell = input.photoUrl && isHttpsUrl(input.photoUrl)
    ? `<img src="${escapeHtml(input.photoUrl)}" width="72" height="72" style="display:block;border-radius:999px;object-fit:cover;" alt="" />`
    : '';

  return [
    `<table cellpadding="0" cellspacing="0" border="0" style="font-family:Helvetica,Arial,sans-serif;color:#0F172A;font-size:13px;line-height:1.5;">`,
    // Brand-colour top bar
    `<tr><td style="padding:0 0 2px 0;background:${barColor};font-size:4px;line-height:4px;">&nbsp;</td></tr>`,
    // Content rows
    photoCell
      ? `<tr>${cell(photoCell, 'padding:12px 16px 0 0;vertical-align:top;')}${cell(`<p style="font-size:15px;font-weight:bold;margin:12px 0 4px 0;">${safeName}</p><p style="font-size:13px;color:#475569;margin:0 0 8px 0;">${safeKind}</p><p style="font-size:12px;margin:0;"><span style="color:#64748B;">Profile:</span>&nbsp;${link}</p>`, 'padding:0;vertical-align:top;')}</tr>`
      : `<tr>${cell(`<p style="font-size:15px;font-weight:bold;margin:12px 0 4px 0;">${safeName}</p><p style="font-size:13px;color:#475569;margin:0 0 8px 0;">${safeKind}</p><p style="font-size:12px;margin:0;"><span style="color:#64748B;">Profile:</span>&nbsp;${link}</p>`, 'padding:0;')}</tr>`,
    `</table>`,
  ].join('');
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generates the requested email signature HTML.
 *
 * Email clients strip `<style>` blocks, so every rule is inline. Every value
 * is escaped, and only an https address becomes a link: anything else is shown
 * as inert text, so a pasted `javascript:` URL cannot become a clickable trap.
 *
 * @param template  Which layout to use.
 * @param input      The practitioner's display name, role label, profile URL,
 *                   optional photo URL, and optional brand colour.
 */
export function emailSignature(
  template: EmailSignatureTemplate,
  input: EmailSignatureInput,
): string {
  switch (template) {
    case 'compact':
      return compact(input);
    case 'brand-bar':
      return brandBar(input);
    case 'classic':
    default:
      return classic(input);
  }
}
