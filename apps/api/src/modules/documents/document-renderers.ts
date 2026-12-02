import {
  Letterhead,
  dayLabel,
  factStrip,
  heading,
  longDay,
  openFrame,
  paragraph,
  signatures,
  statTiles,
  table,
  timeLabel,
  INK,
  MUTED,
} from './document-frame';

export interface SoapNote {
  subjective: string | null;
  objective: string | null;
  assessment: string | null;
  plan: string | null;
  signedAt: Date | null;
}

export interface SessionReportData {
  clientName: string;
  therapistName: string;
  serviceTitle: string;
  startsAt: Date;
  endsAt: Date;
  format: string;
  attendance: string;
  /** Signed notes only; null when the session has none. */
  note: SoapNote | null;
  assessments: Array<{ name: string; score: string; level: string; previous: string }>;
  nextSession: string | null;
  exportedBy: string;
  generatedAt: Date;
}

const SOAP: Array<[keyof Omit<SoapNote, 'signedAt'>, string]> = [
  ['subjective', 'Subjective'],
  ['objective', 'Objective'],
  ['assessment', 'Assessment'],
  ['plan', 'Plan'],
];

function soapBlock(f: Awaited<ReturnType<typeof openFrame>>, note: SoapNote) {
  const { doc } = f;
  const labelW = 86;
  for (const [key, label] of SOAP) {
    const text = note[key]?.trim();
    if (!text) continue;
    doc.font('text').fontSize(9.5);
    const h = doc.heightOfString(text, { width: f.width - labelW, lineGap: 1.5 });
    f.ensure(h + 10);
    const y = doc.y;
    doc.font('bold').fontSize(7).fillColor(f.accent).text(label.toUpperCase(), f.left, y + 2, { width: labelW - 8, characterSpacing: 0.8 });
    doc.font('text').fontSize(9.5).fillColor(INK).text(text, f.left + labelW, y, { width: f.width - labelW, lineGap: 1.5 });
    doc.x = f.left;
    doc.y = Math.max(doc.y, y + 14) + 8;
  }
}

export async function sessionReportPdf(head: Letterhead, d: SessionReportData): Promise<Buffer> {
  const f = await openFrame(head, {
    kind: 'SESSION REPORT',
    meta: [`Generated ${dayLabel(d.generatedAt)}`],
    confidential: { note: `Exported by ${d.exportedBy} on ${dayLabel(d.generatedAt)} · recorded in the practice audit log` },
    footerLabel: `Confidential · ${head.name}`,
    title: `Session report: ${d.clientName}, ${dayLabel(d.startsAt)}`,
  });
  heading(f, `Session on ${longDay(d.startsAt)}`, 15);
  factStrip(f, [
    { label: 'Client', value: d.clientName },
    { label: 'Therapist', value: d.therapistName },
    { label: 'Service', value: d.serviceTitle },
    { label: 'Time', value: `${timeLabel(d.startsAt)}–${timeLabel(d.endsAt)} WAT` },
    { label: 'Format', value: d.format },
    { label: 'Attendance', value: d.attendance },
  ]);

  heading(f, 'Session note');
  if (d.note) soapBlock(f, d.note);
  else paragraph(f, 'No signed note for this session. Only signed notes appear in a report.', { muted: true });

  if (d.assessments.length) {
    heading(f, 'Assessments this session');
    table(
      f,
      [
        { title: 'Measure', width: 3, bold: true },
        { title: 'Score', width: 1.2, align: 'right' },
        { title: 'Level', width: 2 },
        { title: 'Previous', width: 2.6 },
      ],
      d.assessments.map((a) => [a.name, a.score, a.level, a.previous]),
    );
  }

  if (d.nextSession) factStrip(f, [{ label: 'Next session', value: d.nextSession }], 1);

  signatures(f, [{ name: d.therapistName, caption: d.note?.signedAt ? `Note signed electronically ${dayLabel(d.note.signedAt)}` : 'Signature and date' }]);
  return f.finish();
}

export interface ParentSummaryData {
  clientFirstName: string;
  recipient: string;
  periodLabel: string;
  therapistName: string;
  attended: number;
  total: number;
  nextSession: string | null;
  sessions: Array<{ date: Date; label: string; attended: string }>;
  progress: string;
  tips: string[];
  generatedAt: Date;
}

/** For a parent or guardian: attendance and progress in plain words, never the clinical note. */
export async function parentSummaryPdf(head: Letterhead, d: ParentSummaryData): Promise<Buffer> {
  const f = await openFrame(head, {
    kind: 'SESSION SUMMARY',
    meta: [dayLabel(d.generatedAt)],
    footerLabel: head.name,
    title: `Session summary: ${d.clientFirstName}`,
  });
  heading(f, `${d.clientFirstName}'s sessions, ${d.periodLabel}`, 15);
  if (d.recipient) paragraph(f, `Prepared for ${d.recipient}`, { muted: true });
  statTiles(f, [
    { label: 'Sessions attended', value: `${d.attended} of ${d.total}`, accent: true },
    { label: 'Therapist', value: d.therapistName },
    { label: 'Next session', value: d.nextSession ?? 'None booked' },
  ]);
  heading(f, 'Attendance');
  if (d.sessions.length) {
    table(f, [{ title: 'Date', width: 1.3 }, { title: 'Session', width: 2.4 }, { title: 'Attended', width: 2 }], d.sessions.map((s) => [dayLabel(s.date), s.label, s.attended]));
  } else paragraph(f, 'No sessions in this period.', { muted: true });
  if (d.progress.trim()) {
    heading(f, 'Progress');
    paragraph(f, d.progress.trim());
  }
  const tips = d.tips.map((t) => t.trim()).filter(Boolean);
  if (tips.length) {
    heading(f, 'How you can help at home');
    for (const tip of tips) paragraph(f, `•  ${tip}`);
  }
  f.doc.y += 6;
  paragraph(f, `This summary is written for you by the therapist. What ${d.clientFirstName} shares in sessions stays private, except where safety requires otherwise. Questions? Contact ${head.name}.`, { muted: true, size: 8.5 });
  return f.finish();
}

export type GoalStatus = 'MET' | 'IN_PROGRESS' | 'NOT_STARTED';
const GOAL_LABEL: Record<GoalStatus, string> = { MET: 'Met', IN_PROGRESS: 'In progress', NOT_STARTED: 'Not started' };

export interface ClientSummaryData {
  clientName: string;
  careSince: Date | null;
  careStatus: string;
  therapistName: string;
  attended: number;
  held: number;
  formats: string;
  serviceTitle: string;
  reason: string;
  goals: Array<{ text: string; status: GoalStatus }>;
  scores: { months: string[]; rows: Array<{ name: string; values: Array<number | null>; trend: string; latest: string }> };
  course: Array<{ date: Date; format: string; focus: string }>;
  earlierNote: string | null;
  standing: string;
  exportedBy: string;
  generatedAt: Date;
}

export async function clientSummaryPdf(head: Letterhead, d: ClientSummaryData): Promise<Buffer> {
  const f = await openFrame(head, {
    kind: 'CLIENT SUMMARY OF CARE',
    meta: [`Generated ${dayLabel(d.generatedAt)}`],
    confidential: { note: `Exported by ${d.exportedBy} on ${dayLabel(d.generatedAt)} · recorded in the practice audit log` },
    footerLabel: `Confidential · ${head.name}`,
    title: `Summary of care: ${d.clientName}`,
  });
  const { doc } = f;
  const y = doc.y;
  doc.font('bold').fontSize(15).fillColor(INK).text(d.clientName, f.left, y, { width: f.width * 0.6 });
  doc.font('text').fontSize(9).fillColor(MUTED).text(`${d.careSince ? `In care since ${dayLabel(d.careSince)}` : 'No sessions yet'} · ${d.careStatus}`, f.left, y + 5, { width: f.width, align: 'right' });
  doc.y = Math.max(doc.y, y + 22) + 6;

  factStrip(f, [
    { label: 'Therapist', value: d.therapistName },
    { label: 'Sessions', value: `${d.attended} attended of ${d.held}` },
    { label: 'Format', value: d.formats || '—' },
    { label: 'Service', value: d.serviceTitle || '—' },
  ], 4);

  if (d.reason.trim()) {
    heading(f, 'Reason for coming');
    paragraph(f, d.reason.trim());
  }
  const goals = d.goals.filter((g) => g.text.trim());
  if (goals.length) {
    heading(f, 'Goals');
    table(f, [{ title: 'Goal', width: 5 }, { title: 'Status', width: 1.4 }], goals.map((g) => [g.text.trim(), GOAL_LABEL[g.status] ?? 'In progress']));
  }
  if (d.scores.rows.length) {
    heading(f, 'Assessment scores over time');
    table(
      f,
      [
        { title: 'Measure', width: 2.2, bold: true },
        ...d.scores.months.map((m) => ({ title: m, width: 0.9, align: 'right' as const })),
        { title: 'Trend', width: 1.1 },
        { title: 'Latest level', width: 1.8 },
      ],
      d.scores.rows.map((r) => [r.name, ...r.values.map((v) => (v === null ? '—' : String(v))), r.trend, r.latest]),
    );
    paragraph(f, 'Lower scores mean fewer symptoms. Scores are screening measures, not a diagnosis.', { muted: true, size: 8 });
  }
  if (d.course.length) {
    heading(f, 'Course of sessions');
    table(f, [{ title: 'Date', width: 1.2 }, { title: 'Format', width: 1.1 }, { title: 'Focus', width: 5 }], d.course.map((c) => [dayLabel(c.date), c.format, c.focus || '—']), { zebra: true });
    if (d.earlierNote) paragraph(f, d.earlierNote, { muted: true, size: 8.5 });
  }
  if (d.standing.trim()) {
    heading(f, 'Where things stand');
    paragraph(f, d.standing.trim());
  }
  signatures(f, [{ name: d.therapistName, caption: 'Signature and date' }]);
  return f.finish();
}
