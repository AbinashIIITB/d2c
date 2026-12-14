'use client';

import { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CloudUpload, Mail, MessageSquare, Phone, Share2, Trash2, X } from 'lucide-react';
import { btnGhost, btnPrimary, inputCls } from '@/components/admin/cms/ui';
import { displayLeadDate, leadCourse, LEAD_STATUSES, type AdminLead, type Counselor, type LeadChange } from './types';

type Props = {
  lead: AdminLead;
  category: string;
  counselors: Counselor[];
  canAssign: boolean;
  busy: boolean;
  error: string;
  notice: string;
  onClose: () => void;
  onChange: (change: LeadChange) => Promise<boolean>;
  onShare: () => void;
  onDelete?: () => void;
};

export function LeadDetails({ lead, category, counselors, canAssign, busy, error, notice, onClose, onChange, onShare, onDelete }: Props) {
  const savedNote = lead.notes ?? '';
  // A draft keeps its original value while the workspace refreshes in the background.
  const [draft, setDraft] = useState<{ text: string; original: string } | null>(null);
  const noteChanged = draft !== null && draft.text !== savedNote;
  const noteConflict = noteChanged && draft.original !== savedNote;
  const status = lead.status || 'New';
  const phone = lead.phone.replace(/\D/g, '');
  const details = [
    ['Course', leadCourse(lead)],
    ['College', lead.interestedCollege || lead.college],
    ['Entrance exam', lead.exam],
    ['Form', lead.formType || lead.leadType],
    ['Source', lead.inSheet === true ? 'Synced with Google Sheets' : lead.inSheet === false ? 'Missing from Google Sheets' : ''],
    ['Lead ID', lead.id],
  ].filter(([, value]) => value);

  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open && !busy) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-d2c-navy/55" />
        <Dialog.Content className="fixed inset-y-0 right-0 z-[101] flex w-full max-w-xl flex-col bg-white shadow-2xl">
          <header className="flex items-start justify-between gap-3 border-b border-gray-200 px-5 py-4">
            <div className="min-w-0">
              <Dialog.Title className="break-words font-sora text-xl font-bold text-d2c-navy">{lead.name || 'Unnamed lead'}</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-gray-600">{category} · {displayLeadDate(lead)}</Dialog.Description>
            </div>
            <Dialog.Close autoFocus aria-label="Close lead details" disabled={busy} className={btnGhost}><X className="size-4" /></Dialog.Close>
          </header>

          <div className="min-h-0 flex-1 space-y-6 overflow-y-auto p-5">
            <div className="flex flex-wrap gap-2">
              {phone && <a href={`tel:+${phone.length === 10 ? '91' : ''}${phone}`} className={btnGhost}><Phone className="size-4" />{lead.phone}</a>}
              {phone && <a href={`https://wa.me/${phone.length === 10 ? '91' : ''}${phone}`} target="_blank" rel="noreferrer" className={btnGhost}>
                <MessageSquare className="size-4" /> WhatsApp
              </a>}
              {lead.email && <a href={`mailto:${lead.email}`} className={btnGhost}><Mail className="size-4" />{lead.email}</a>}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="lead-status" className="block text-sm font-semibold text-d2c-navy">Status</label>
                <select id="lead-status" value={status} disabled={busy} className={inputCls} onChange={event => void onChange({ status: event.target.value })}>
                  {!LEAD_STATUSES.some(option => option.value === status) && <option value={status}>{status}</option>}
                  {LEAD_STATUSES.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>
              {canAssign && (
                <div className="space-y-1">
                  <label htmlFor="lead-counselor" className="block text-sm font-semibold text-d2c-navy">Assigned counselor</label>
                  <select id="lead-counselor" value={lead.assigneeId ?? ''} disabled={busy} className={inputCls}
                    onChange={event => void onChange({ assigneeId: event.target.value || null })}>
                    <option value="">Unassigned</option>
                    {lead.assigneeId && !counselors.some(member => member.id === lead.assigneeId) && (
                      <option value={lead.assigneeId}>Inactive counselor</option>
                    )}
                    {counselors.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
                  </select>
                </div>
              )}
            </div>

            <section className="space-y-2">
              <label htmlFor="lead-counselor-notes" className="text-sm font-semibold text-d2c-navy">Counselor notes</label>
              <textarea id="lead-counselor-notes" disabled={busy} value={draft?.text ?? savedNote} rows={5}
                maxLength={10000} placeholder="Record the call outcome and follow-up details."
                onChange={event => setDraft({ text: event.target.value, original: draft?.original ?? savedNote })}
                className={`${inputCls} resize-y`} />
              {noteConflict && (
                <div role="alert" className="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
                  <p>The saved note changed while you were editing. Review the latest version before saving.</p>
                  <p className="whitespace-pre-wrap break-words">{savedNote || 'The saved note is empty.'}</p>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button type="button" className={btnPrimary} disabled={busy || !noteChanged || noteConflict} onClick={async () => {
                  if (draft && await onChange({ notes: draft.text })) setDraft(null);
                }}>Save notes</button>
                {draft && <button type="button" className={btnGhost} disabled={busy} onClick={() => setDraft(null)}>Use saved note</button>}
                {noteConflict && <button type="button" className={btnGhost} disabled={busy}
                  onClick={() => setDraft({ text: draft.text, original: savedNote })}>Keep my draft</button>}
              </div>
            </section>

            {error && <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
            {notice && <p role="status" className="rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
            <section className="space-y-3 border-t border-gray-200 pt-4">
              <h3 className="text-sm font-semibold text-d2c-navy">Enquiry details</h3>
              {lead.message && <p className="whitespace-pre-wrap break-words rounded-lg bg-gray-50 p-3 text-sm text-gray-700">{lead.message}</p>}
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="col-span-2 min-w-0">
                  <dt className="text-xs font-medium text-gray-500">Submission page</dt>
                  <dd className="break-all text-d2c-navy">
                    {lead.sourcePath
                      ? <a href={lead.sourcePath} target="_blank" rel="noreferrer" className="text-d2c-royal underline">{lead.sourcePath}</a>
                      : "Unavailable"}
                  </dd>
                </div>
                {details.map(([label, value]) => <div className="min-w-0" key={label}>
                  <dt className="text-xs font-medium text-gray-500">{label}</dt>
                  <dd className="break-words text-d2c-navy">{value}</dd>
                </div>)}
              </dl>
            </section>
          </div>
          <footer className="flex flex-wrap items-center gap-2 border-t border-gray-200 p-4">
            <button type="button" className={btnGhost} disabled={busy} onClick={onShare}><Share2 className="size-4" /> Share lead</button>
            {onDelete && lead.inSheet === false && <button type="button" className={btnGhost} disabled={busy} onClick={() => void onChange({ pushToSheet: true })}>
              <CloudUpload className="size-4" /> Send to Sheets
            </button>}
            {onDelete && <button type="button" disabled={busy} onClick={onDelete} className={`${btnGhost} ml-auto text-red-700`}>
              <Trash2 className="size-4" /> Delete
            </button>}
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
