import type PDFKit from 'pdfkit';
import { lazyModule } from '../../common/lazy-module';
import { brandTokens } from '../practitioner-profile/custom-colour';
import { pdfFonts } from '../practitioner-profile/share/profile-pdf';
import { PROFILE_PUBLIC_ORIGIN } from '../../common/origins';

/** Where the footer sends readers: the profiles site's address, from the domain config. */
const PLATFORM_HOST = new URL(PROFILE_PUBLIC_ORIGIN).hostname;

// pdfkit is CommonJS; loaded on first use, not at startup.
const loadPdfKit = lazyModule<typeof PDFKit>(() => import('pdfkit'));

/**
 * The frame every practice document shares (session report, client summary,
 * parent summary, hours log): the PRACTICE's letterhead on top, its colour on
 * the rule, "Powered by Therapysts Desk" and page numbers at the foot.
 * Therapysts only appears in that footer, and not at all on the top plan.
 */

export const INK = '#0F1B33';
export const MUTED = '#4A5876';
export const RULE = '#E3EAF5';
export const RULE_STRONG = '#7384A6';
export const TINT = '#F7FAFE';
const WARN_BG = '#FFF4D6';
const WARN_INK = '#8A5A00';

export interface Letterhead {
  name: string;
  address?: string | null;
  email?: string | null;
  phone?: string | null;
  web?: string | null;
  /** PNG or JPEG bytes; null draws the practice's initials instead. */
  logo?: Buffer | null;
  /** The practice's brand colour; darkened until it reads on white. */
  colour?: string | null;
  /** False on the top plan: no Therapysts footer. */
  poweredBy: boolean;
}

export interface FrameOptions {
  /** Uppercase kicker on the right of the letterhead, e.g. "SESSION REPORT". */
  kind: string;
  /** Lines under the kicker, e.g. the period and the generated date. */
  meta: string[];
  /** Clinical content: a Confidential bar on every page. */
  confidential?: { note: string } | null;
  /** Left part of the footer, e.g. "Calm Minds Therapy · Hours log". */
  footerLabel: string;
  title: string;
}

export interface Frame {
  doc: PDFKit.PDFDocument;
  left: number;
  width: number;
  accent: string;
  /** Room left on this page before the footer. */
  roomLeft(): number;
  /** Starts a new page when fewer than `needed` points remain. */
  ensure(needed: number): void;
  finish(): Promise<Buffer>;
}

const MARGIN_X = 48;
const TOP = 40;
const FOOTER_H = 44;

export function accentFor(colour: string | null | undefined): string {
  return brandTokens(colour ?? '')?.accent ?? '#2A56A8';
}

export async function openFrame(head: Letterhead, opts: FrameOptions): Promise<Frame> {
  const PDFDocument = await loadPdfKit();
  const doc = new PDFDocument({
    size: 'A4',
    bufferPages: true,
    margins: { top: TOP, left: MARGIN_X, right: MARGIN_X, bottom: FOOTER_H + 12 },
    info: { Title: opts.title, Author: head.name, Creator: head.poweredBy ? 'Therapysts Desk' : head.name },
  });
  const fonts = pdfFonts();
  doc.registerFont('text', fonts.text);
  doc.registerFont('bold', fonts.bold);
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => doc.on('end', () => resolve(Buffer.concat(chunks))));

  const left = MARGIN_X;
  const width = doc.page.width - MARGIN_X * 2;
  const accent = accentFor(head.colour);
  const bottom = () => doc.page.height - FOOTER_H - 12;

  const confidentialBar = () => {
    if (!opts.confidential) return;
    const y = doc.y;
    doc.save().roundedRect(left, y, width, 20, 5).fill(WARN_BG).restore();
    doc.font('bold').fontSize(7.5).fillColor(WARN_INK).text('CONFIDENTIAL · CLINICAL RECORD', left + 10, y + 6.5, { lineBreak: false, characterSpacing: 0.6 });
    doc.font('text').fontSize(7.5).text(opts.confidential.note, left + 180, y + 6.5, { width: width - 190, align: 'right', lineBreak: false });
    doc.y = y + 30;
  };

  const logoBox = (x: number, y: number, size: number) => {
    if (head.logo) {
      try {
        doc.image(head.logo, x, y, { fit: [size, size], align: 'center', valign: 'center' });
        return;
      } catch {
        // Unreadable bytes: fall through to initials.
      }
    }
    const initials = head.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');
    doc.save().roundedRect(x, y, size, size, size * 0.22).fill(accent).restore();
    doc.font('bold').fontSize(size * 0.36).fillColor('#FFFFFF').text(initials, x, y + size * 0.3, { width: size, align: 'center', lineBreak: false });
  };

  // First page: the full letterhead.
  const fullLetterhead = () => {
    confidentialBar();
    const y = doc.y;
    logoBox(left, y, 44);
    const tx = left + 56;
    const tw = width * 0.62 - 56;
    doc.font('bold').fontSize(13.5).fillColor(INK).text(head.name, tx, y + 1, { width: tw });
    const contact = [head.address, [head.email, head.phone].filter(Boolean).join(' · '), head.web].filter((s): s is string => !!s);
    doc.font('text').fontSize(8.5).fillColor(MUTED);
    for (const line of contact) doc.text(line, tx, doc.y + 1, { width: tw });
    const leftEnd = Math.max(doc.y, y + 44);
    doc.font('bold').fontSize(7.5).fillColor(accent).text(opts.kind, left, y + 2, { width, align: 'right', characterSpacing: 1.1 });
    doc.font('text').fontSize(8.5).fillColor(MUTED);
    for (const line of opts.meta) doc.text(line, left, doc.y + 1, { width, align: 'right' });
    const end = Math.max(leftEnd, doc.y) + 10;
    doc.save().moveTo(left, end).lineTo(left + width, end).lineWidth(1.6).strokeColor(accent).stroke().restore();
    doc.x = left;
    doc.y = end + 16;
  };

  // Later pages: a compact running head.
  const runningHead = () => {
    doc.y = TOP;
    confidentialBar();
    const y = doc.y;
    logoBox(left, y, 22);
    doc.font('bold').fontSize(10).fillColor(INK).text(head.name, left + 30, y + 5, { lineBreak: false });
    doc.font('bold').fontSize(7.5).fillColor(accent).text(opts.kind, left, y + 7, { width, align: 'right', characterSpacing: 1.1, lineBreak: false });
    const end = y + 30;
    doc.save().moveTo(left, end).lineTo(left + width, end).lineWidth(1).strokeColor(accent).stroke().restore();
    doc.x = left;
    doc.y = end + 14;
  };

  fullLetterhead();
  doc.on('pageAdded', runningHead);

  const footer = () => {
    const range = doc.bufferedPageRange();
    for (let i = range.start; i < range.start + range.count; i++) {
      doc.switchToPage(i);
      const savedBottom = doc.page.margins.bottom;
      doc.page.margins.bottom = 0;
      const y = doc.page.height - FOOTER_H;
      doc.save().moveTo(left, y).lineTo(left + width, y).lineWidth(0.8).strokeColor(RULE).stroke().restore();
      doc.font('text').fontSize(7.5).fillColor(MUTED);
      doc.text(opts.footerLabel, left, y + 10, { width: width * 0.4, lineBreak: false });
      if (head.poweredBy) {
        // Measured and placed piece by piece: pdfkit's `continued` mis-centres mixed fonts.
        const parts: Array<[string, 'text' | 'bold', string]> = [['Powered by ', 'text', MUTED], ['Therapysts Desk', 'bold', INK], [` · ${PLATFORM_HOST}`, 'text', MUTED]];
        const widths = parts.map(([t, font]) => doc.font(font).fontSize(7.5).widthOfString(t));
        let x = left + (width - widths.reduce((a, w) => a + w, 0)) / 2;
        parts.forEach(([t, font, colour], i) => {
          doc.font(font).fontSize(7.5).fillColor(colour).text(t, x, y + 10, { lineBreak: false });
          x += widths[i]!;
        });
      }
      doc.font('text').fillColor(MUTED).text(`Page ${i - range.start + 1} of ${range.count}`, left, y + 10, { width, align: 'right', lineBreak: false });
      doc.page.margins.bottom = savedBottom;
    }
  };

  return {
    doc,
    left,
    width,
    accent,
    roomLeft: () => bottom() - doc.y,
    ensure(needed: number) {
      if (bottom() - doc.y < needed) doc.addPage();
    },
    finish() {
      footer();
      doc.end();
      return done;
    },
  };
}

// ── Building blocks ────────────────────────────────────────────────────────

export function heading(f: Frame, text: string, size = 12) {
  f.ensure(48);
  f.doc.font('bold').fontSize(size).fillColor(INK).text(text, f.left, f.doc.y, { width: f.width });
  f.doc.y += 6;
}

export function paragraph(f: Frame, text: string, opts: { muted?: boolean; size?: number } = {}) {
  f.doc.font('text').fontSize(opts.size ?? 9.5).fillColor(opts.muted ? MUTED : INK);
  f.ensure(f.doc.heightOfString(text, { width: f.width }) + 4);
  f.doc.text(text, f.left, f.doc.y, { width: f.width, lineGap: 1.5 });
  f.doc.y += 8;
}

/** Labelled cells in a bordered strip: CLIENT / Adaeze Okafor, … */
export function factStrip(f: Frame, facts: Array<{ label: string; value: string }>, perRow = 3) {
  const { doc } = f;
  const cellW = f.width / perRow;
  const rows = Math.ceil(facts.length / perRow);
  const cellH = 34;
  f.ensure(rows * cellH + 10);
  const top = doc.y;
  doc.save().roundedRect(f.left, top, f.width, rows * cellH, 8).lineWidth(0.8).strokeColor(RULE).stroke().restore();
  facts.forEach((fact, i) => {
    const x = f.left + (i % perRow) * cellW;
    const y = top + Math.floor(i / perRow) * cellH;
    if (i % perRow) doc.save().moveTo(x, y + 6).lineTo(x, y + cellH - 6).lineWidth(0.8).strokeColor(RULE).stroke().restore();
    doc.font('bold').fontSize(6.8).fillColor(MUTED).text(fact.label.toUpperCase(), x + 10, y + 7, { width: cellW - 16, characterSpacing: 0.8, lineBreak: false });
    doc.font('bold').fontSize(9.5).fillColor(INK).text(fact.value, x + 10, y + 17, { width: cellW - 16, lineBreak: false, ellipsis: true });
  });
  doc.x = f.left;
  doc.y = top + rows * cellH + 14;
}

/** Big-number tiles: "All hours 86.5". */
export function statTiles(f: Frame, tiles: Array<{ label: string; value: string; accent?: boolean }>) {
  const { doc } = f;
  const gap = 8;
  const w = (f.width - gap * (tiles.length - 1)) / tiles.length;
  f.ensure(58);
  const y = doc.y;
  tiles.forEach((t, i) => {
    const x = f.left + i * (w + gap);
    doc.save().roundedRect(x, y, w, 48, 8).fillAndStroke(TINT, RULE).restore();
    doc.font('text').fontSize(8).fillColor(MUTED).text(t.label, x + 10, y + 8, { width: w - 20, lineBreak: false });
    doc.font('bold').fontSize(17).fillColor(t.accent ? f.accent : INK).text(t.value, x + 10, y + 21, { width: w - 20, lineBreak: false });
  });
  doc.x = f.left;
  doc.y = y + 60;
}

export interface Column {
  title: string;
  /** A share of the width; the columns' shares are scaled to fill it. */
  width: number;
  align?: 'left' | 'right';
  bold?: boolean;
}

/** A table that breaks across pages and repeats its header row. */
export function table(f: Frame, columns: Column[], rows: string[][], opts: { zebra?: boolean; boldLastRow?: boolean; size?: number } = {}) {
  const { doc } = f;
  const size = opts.size ?? 8.5;
  const total = columns.reduce((a, c) => a + c.width, 0);
  const widths = columns.map((c) => (c.width / total) * f.width);
  const pad = 4;

  const drawHead = () => {
    const y = doc.y;
    let x = f.left;
    doc.font('bold').fontSize(6.8).fillColor(MUTED);
    columns.forEach((c, i) => {
      doc.text(c.title.toUpperCase(), x + pad, y, { width: widths[i]! - pad * 2, align: c.align ?? 'left', characterSpacing: 0.6, lineBreak: false });
      x += widths[i]!;
    });
    const line = y + 12;
    doc.save().moveTo(f.left, line).lineTo(f.left + f.width, line).lineWidth(0.8).strokeColor(RULE_STRONG).stroke().restore();
    doc.y = line + 5;
  };

  f.ensure(40);
  drawHead();
  rows.forEach((cells, r) => {
    const last = opts.boldLastRow && r === rows.length - 1;
    const heights = cells.map((text, i) => {
      doc.font(columns[i]?.bold || last ? 'bold' : 'text').fontSize(size);
      return doc.heightOfString(text || ' ', { width: widths[i]! - pad * 2 });
    });
    const h = Math.max(...heights) + 7;
    if (f.roomLeft() < h) {
      doc.addPage();
      drawHead();
    }
    const y = doc.y;
    if (opts.zebra && r % 2 === 1) doc.save().rect(f.left, y - 2, f.width, h).fill(TINT).restore();
    let x = f.left;
    cells.forEach((text, i) => {
      doc.font(columns[i]?.bold || last ? 'bold' : 'text').fontSize(size).fillColor(INK);
      doc.text(text, x + pad, y + 1, { width: widths[i]! - pad * 2, align: columns[i]?.align ?? 'left' });
      x += widths[i]!;
    });
    const line = y + h - 2;
    doc.save().moveTo(f.left, line).lineTo(f.left + f.width, line).lineWidth(0.6).strokeColor(last ? RULE_STRONG : RULE).stroke().restore();
    doc.x = f.left;
    doc.y = line + 3;
  });
  doc.y += 10;
}

/** Signature lines, side by side. */
export function signatures(f: Frame, people: Array<{ name: string; caption: string }>) {
  const { doc } = f;
  f.ensure(80);
  const gap = 32;
  const w = people.length > 1 ? (f.width - gap) / 2 : f.width * 0.45;
  const y = doc.y + 24;
  people.forEach((p, i) => {
    const x = f.left + i * (w + gap);
    doc.save().moveTo(x, y).lineTo(x + w, y).lineWidth(0.8).strokeColor(INK).stroke().restore();
    doc.font('bold').fontSize(9).fillColor(INK).text(p.name, x, y + 5, { width: w, lineBreak: false });
    doc.font('text').fontSize(8).fillColor(MUTED).text(p.caption, x, y + 17, { width: w, lineBreak: false });
  });
  doc.x = f.left;
  doc.y = y + 34;
}

export const dayLabel = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
export const longDay = (d: Date) => d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Africa/Lagos' });
export const timeLabel = (d: Date) => d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Lagos' });
export const monthLabel = (d: Date) => d.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'Africa/Lagos' });
