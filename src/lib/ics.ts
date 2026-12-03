import type { BillRecord } from './store';

function toIcsDate(dateStr: string): string {
  const clean = dateStr.replace(/\D/g, '');
  if (clean.length === 8) return clean;
  const fallback = new Date();
  return fallback.toISOString().slice(0, 10).replace(/-/g, '');
}

function nextMonthTwentieth(): string {
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 20);
  return next.toISOString().slice(0, 10).replace(/-/g, '');
}

function escapeIcsText(str: string): string {
  return str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');
}

/**
 * Builds a valid RFC 5545 .ics calendar string with Due Date & Mid-Month Meter Check events.
 */
export function buildReminderIcs(bill: Pick<BillRecord, 'id' | 'disco' | 'units' | 'total' | 'dueDate'>): string {
  const dueYmd = toIcsDate(bill.dueDate || '2026-12-15');
  const midYmd = nextMonthTwentieth();
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//BijliBuddy//Apna Bijli Bill Agent//EN',
    'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:bijlibuddy-due-${bill.id}@bijlibuddy.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${dueYmd}`,
    `SUMMARY:${escapeIcsText(`Pay ${bill.disco} Electricity Bill (Est. Rs ${bill.total.toLocaleString('en-PK')})`)}`,
    `DESCRIPTION:${escapeIcsText(`Due date reminder for ${bill.units} units (${bill.disco}). Estimate — your DISCO bill is the final figure.`)}`,
    'END:VEVENT',
    'BEGIN:VEVENT',
    `UID:bijlibuddy-mid-${bill.id}@bijlibuddy.local`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${midYmd}`,
    `SUMMARY:${escapeIcsText(`Mid-Month Meter Check (${bill.disco} Slab Guard)`)}`,
    `DESCRIPTION:${escapeIcsText('Check your physical meter reading in BijliBuddy Protected Guardian before crossing 200/300/400 units.')}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadReminderIcs(bill: Pick<BillRecord, 'id' | 'disco' | 'units' | 'total' | 'dueDate'>): void {
  const ics = buildReminderIcs(bill);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bijlibuddy-reminders-${bill.id}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}
