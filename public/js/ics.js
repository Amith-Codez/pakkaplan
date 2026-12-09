// @ts-check
/** Export milestones and the event day as an .ics calendar file. */

/** @typedef {import('./api.js').Plan} Plan @typedef {import('./api.js').Brief} Brief */

/** @param {string} text */
const esc = (text) => text.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');

/** @param {string} iso */
const ymd = (iso) => iso.replaceAll('-', '');

/**
 * Build the calendar text.
 * @param {Plan} plan @param {Brief} brief @param {string} stamp UTC timestamp like 20261209T120000Z
 * @returns {string}
 */
export function buildIcs(plan, brief, stamp) {
  const events = [
    ...plan.milestones.map((m) => ({ date: m.due_date, title: m.title })),
    { date: brief.event_date, title: 'Event day' },
  ];
  const body = events.flatMap((e, i) => [
    'BEGIN:VEVENT', `UID:pakkaplan-${ymd(brief.event_date)}-${i}@pakkaplan`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(e.date)}`, `SUMMARY:${esc(e.title)}`, 'END:VEVENT',
  ]);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//PakkaPlan//EN', ...body, 'END:VCALENDAR'].join('\r\n');
}

/** @param {Plan} plan @param {Brief} brief */
export function downloadIcs(plan, brief) {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const blob = new Blob([buildIcs(plan, brief, stamp)], { type: 'text/calendar' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'pakkaplan.ics';
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
