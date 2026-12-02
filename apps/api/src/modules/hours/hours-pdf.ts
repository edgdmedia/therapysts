import { CATEGORY_LABEL, HOURS_CATEGORIES, HoursRow, hoursText, initialsOf, isHoursCategory, totalsOf } from './hours-format';
import { Frame, Letterhead, dayLabel, factStrip, heading, monthLabel, openFrame, paragraph, signatures, statTiles, table, INK, MUTED, RULE } from '../documents/document-frame';
import type { SoapNote } from '../documents/document-renderers';

export interface HoursPdfHeader {
  practiceName: string;
  practitionerName: string;
  targetLabel?: string | null;
  totalTargetHours?: number | null;
  supervisionTargetHours?: number | null;
  generatedAt?: Date;
}

export interface HoursPdfOptions {
  fullNames?: boolean;
  /** The practice letterhead; without one, the practice name alone. */
  letterhead?: Letterhead;
  /** Detailed: each entry with its signed SOAP note (by booking id). */
  detailed?: boolean;
  notes?: Map<string, SoapNote>;
  from?: Date | null;
  to?: Date | null;
  exportedBy?: string;
}

const categoryOf = (c: string) => (isHoursCategory(c) ? CATEGORY_LABEL[c] : c);
const monthKey = (d: Date) => d.toISOString().slice(0, 7);

/**
 * A printable hours log for a supervisor: the practice letterhead, totals by
 * category and by month, every entry (or, detailed, every entry with its
 * signed session note), and lines to sign. Client names are initials unless
 * fullNames is set, because the document leaves the clinic.
 */
export async function hoursPdf(rows: HoursRow[], header: HoursPdfHeader, opts: HoursPdfOptions = {}): Promise<Buffer> {
  const generatedAt = header.generatedAt ?? new Date();
  const head: Letterhead = opts.letterhead ?? { name: header.practiceName, poweredBy: true };
  const from = opts.from ?? rows[0]?.date ?? null;
  const to = opts.to ?? rows[rows.length - 1]?.date ?? null;
  const period = from && to ? `${dayLabel(from)} – ${dayLabel(to)}` : 'No entries';
  const f = await openFrame(head, {
    kind: opts.detailed ? 'CLINICAL HOURS LOG · DETAILED' : 'CLINICAL HOURS LOG',
    meta: [period, `Generated ${dayLabel(generatedAt)}`],
    confidential: opts.detailed ? { note: `Exported by ${opts.exportedBy ?? header.practitionerName} on ${dayLabel(generatedAt)} · recorded in the practice audit log` } : null,
    footerLabel: `${head.name} · Hours log · ${header.practitionerName}`,
    title: `Hours log: ${header.practitionerName}`,
  });

  const supervisors = [...new Set(rows.map((r) => r.supervisorName?.trim()).filter((s): s is string => !!s))];
  factStrip(f, [
    { label: 'Practitioner', value: header.practitionerName },
    { label: 'Supervisor', value: supervisors.join(', ') || '—' },
    { label: 'Clients shown as', value: `${opts.fullNames ? 'Full names' : 'Initials'} · ${opts.detailed ? 'with notes' : 'minimal'}` },
  ]);

  const totals = totalsOf(rows);
  heading(f, 'Summary');
  statTiles(f, [
    { label: 'All hours', value: hoursText(totals.totalMinutes), accent: true },
    { label: 'Client hours', value: hoursText(totals.clientMinutes) },
    { label: 'Supervision', value: hoursText(totals.supervisionMinutes) },
    { label: 'Entries', value: String(rows.length) },
  ]);
  if (header.targetLabel && header.totalTargetHours) {
    const pct = Math.min(100, Math.round((totals.totalMinutes / 60 / header.totalTargetHours) * 100));
    paragraph(f, `${header.targetLabel}: ${hoursText(totals.totalMinutes)} of ${header.totalTargetHours} hours (${pct}%)`, { muted: true, size: 9 });
  }

  // By category and month, latest six months shown.
  const months = [...new Set(rows.map((r) => monthKey(r.date)))].slice(-6);
  const used = HOURS_CATEGORIES.filter((c) => totals.byCategory[c]);
  if (used.length && months.length) {
    const cell = (c: string | null, m: string | null) =>
      hoursText(rows.filter((r) => (!c || (isHoursCategory(r.category) ? r.category : 'OTHER') === c) && (!m || monthKey(r.date) === m)).reduce((a, r) => a + r.durationMinutes, 0));
    table(
      f,
      [{ title: 'Category', width: 2.6, bold: true }, ...months.map((m) => ({ title: monthLabel(new Date(`${m}-15T12:00:00Z`)), width: 1, align: 'right' as const })), { title: 'Total', width: 1, align: 'right' as const, bold: true }],
      [...used.map((c) => [CATEGORY_LABEL[c], ...months.map((m) => cell(c, m)), cell(c, null)]), ['Total', ...months.map((m) => cell(null, m)), cell(null, null)]],
      { boldLastRow: true },
    );
  }

  heading(f, 'Entries');
  const client = (r: HoursRow) => (opts.fullNames ? r.clientName : initialsOf(r.clientName)) || '—';
  if (!rows.length) paragraph(f, 'No hours in this period.', { muted: true });
  else if (!opts.detailed) {
    table(
      f,
      [
        { title: 'Date', width: 1.3 },
        { title: 'Client', width: opts.fullNames ? 1.8 : 0.9, bold: true },
        { title: 'Category', width: 1.9 },
        { title: 'Source', width: 0.9 },
        { title: 'Supervisor', width: 1.3 },
        { title: 'Hours', width: 0.7, align: 'right' },
      ],
      rows.map((r) => [dayLabel(r.date), client(r), categoryOf(r.category), r.source === 'MANUAL' ? 'Manual' : 'Session', r.supervisorName ?? '—', hoursText(r.durationMinutes)]),
      { zebra: true },
    );
  } else {
    for (const r of rows) entryCard(f, r, client(r), r.bookingId ? opts.notes?.get(String(r.bookingId)) ?? null : null);
  }

  signatures(f, [
    { name: `Practitioner: ${header.practitionerName}`, caption: 'Signature and date' },
    { name: `Supervisor: ${supervisors[0] ?? ''}`.trim(), caption: 'Signature, date and licence no.' },
  ]);
  return f.finish();
}

/** One entry with its signed note, kept together on a page where it fits. */
function entryCard(f: Frame, r: HoursRow, client: string, note: SoapNote | null) {
  const { doc } = f;
  const parts: Array<[string, string]> = note
    ? ([['Subjective', note.subjective], ['Objective', note.objective], ['Assessment', note.assessment], ['Plan', note.plan]] as Array<[string, string | null]>)
        .filter((p): p is [string, string] => !!p[1]?.trim())
    : [];
  const body = r.notes?.trim() ?? '';
  const pad = 10;
  const inner = f.width - pad * 2;
  doc.font('text').fontSize(8.8);
  const textH = parts.reduce((a, [, t]) => a + doc.heightOfString(t, { width: inner - 70 }) + 6, 0) + (body ? doc.heightOfString(body, { width: inner }) + 6 : 0);
  const footH = 16;
  const h = 26 + textH + footH + (r.bookingId && !note ? 14 : 0);
  f.ensure(Math.min(h, 400) + 8);
  const top = doc.y;
  const startPage = doc.page;

  doc.font('bold').fontSize(10).fillColor(INK).text(`${dayLabel(r.date)} · ${client === '—' ? categoryOf(r.category) : client}`, f.left + pad, top + pad, { lineBreak: false });
  doc.font('bold').fontSize(10).fillColor(f.accent).text(`${hoursText(r.durationMinutes)} h`, f.left, top + pad, { width: f.width - pad, align: 'right', lineBreak: false });
  doc.font('text').fontSize(8).fillColor(MUTED).text(`${categoryOf(r.category)} · ${r.source === 'MANUAL' ? 'Manual entry' : 'From a session'}`, f.left + pad, top + pad + 13, { lineBreak: false });
  doc.y = top + 36;

  for (const [label, t] of parts) {
    const y = doc.y;
    doc.font('bold').fontSize(6.8).fillColor(MUTED).text(label.toUpperCase(), f.left + pad, y + 1.5, { width: 64, characterSpacing: 0.6 });
    doc.font('text').fontSize(8.8).fillColor(INK).text(t.trim(), f.left + pad + 70, y, { width: inner - 70 });
    doc.y = Math.max(doc.y, y + 10) + 5;
  }
  if (body) {
    doc.font('text').fontSize(8.8).fillColor(INK).text(body, f.left + pad, doc.y, { width: inner });
    doc.y += 5;
  }
  if (r.bookingId && !note) {
    doc.font('text').fontSize(8.3).fillColor(MUTED).text('No signed note, so none is shown. Only signed notes are exported.', f.left + pad, doc.y, { width: inner });
    doc.y += 4;
  }
  const footY = doc.y + 2;
  doc.save().moveTo(f.left + pad, footY).lineTo(f.left + f.width - pad, footY).lineWidth(0.6).strokeColor(RULE).stroke().restore();
  doc.font('text').fontSize(7.8).fillColor(MUTED).text(`Supervisor: ${r.supervisorName ?? '—'}`, f.left + pad, footY + 5, { lineBreak: false });
  if (note?.signedAt) doc.text(`Note signed ${dayLabel(note.signedAt)}`, f.left, footY + 5, { width: f.width - pad, align: 'right', lineBreak: false });
  const bottom = footY + 18;
  // The card's border, drawn once its height is known; a card a long note
  // carried onto the next page goes without one rather than a wrong one.
  if (doc.page === startPage) doc.save().roundedRect(f.left, top, f.width, bottom - top, 8).lineWidth(0.8).strokeColor(RULE).stroke().restore();
  doc.x = f.left;
  doc.y = bottom + 10;
}
