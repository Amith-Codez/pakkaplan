import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildIcs } from '../../public/js/ics.js';

const brief = { event_type: 'wedding', event_date: '2027-02-22', budget_inr: 1200000, guests: 250 };
const plan = {
  tasks: [], run_sheet: [], budget: [], checklist: [],
  milestones: [{ task_id: 'T1', title: 'Book the venue; hall, lawn', due_date: '2026-12-24' }],
};

test('calendar has one event per milestone plus the event day', () => {
  const ics = buildIcs(plan, brief, '20261209T120000Z');
  assert.equal(ics.match(/BEGIN:VEVENT/g)?.length, 2);
  assert.match(ics, /DTSTART;VALUE=DATE:20261224/);
  assert.match(ics, /SUMMARY:Event day/);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
});

test('special characters are escaped', () => {
  assert.match(buildIcs(plan, brief, 'x'), /SUMMARY:Book the venue\\; hall\\, lawn/);
});
