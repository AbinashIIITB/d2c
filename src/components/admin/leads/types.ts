import type { Lead } from '@/lib/local-leads';

export type AdminLead = Lead & { assigneeId?: string | null; inSheet?: boolean; sourcePath?: string };
export type Counselor = { id: string; name: string };
export type LeadChange = { status?: string; notes?: string; assigneeId?: string | null; pushToSheet?: true };

export const LEAD_STATUSES = [
  { value: 'New', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'Contacted', color: 'bg-blue-50 text-blue-800 border-blue-200' },
  { value: 'Counseling Scheduled', color: 'bg-purple-50 text-purple-800 border-purple-200' },
  { value: 'Converted', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { value: 'Not Interested', color: 'bg-rose-50 text-rose-800 border-rose-200' },
].map(status => ({ ...status, label: status.value }));

const displayDate = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
});
const calendarDate = new Intl.DateTimeFormat('en-CA', {
  year: 'numeric', month: '2-digit', day: '2-digit', timeZone: 'Asia/Kolkata',
});

function leadTimestamp(lead: AdminLead) {
  return lead.created_at || lead.submittedAt || '';
}

export function dateInIndia(date: Date) {
  return calendarDate.format(date);
}

export function leadDay(lead: AdminLead) {
  const timestamp = leadTimestamp(lead);
  const date = new Date(timestamp);
  return Number.isNaN(date.getTime()) ? '' : dateInIndia(date);
}

export function displayLeadDate(lead: AdminLead) {
  const timestamp = leadTimestamp(lead);
  if (!timestamp) return 'Date unavailable';
  return /^\d{4}-\d{2}-\d{2}T/.test(timestamp) && Number.isFinite(Date.parse(timestamp))
    ? displayDate.format(new Date(timestamp))
    : timestamp;
}

export function leadCourse(lead: AdminLead) {
  return lead.course || /^Course: ([^|]+)/.exec(lead.message || '')?.[1]?.trim() || '';
}
