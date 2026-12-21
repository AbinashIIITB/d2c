'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { ShareLeadDialog } from '@/components/admin/ShareLeadDialog';
import { LeadDetails } from '@/components/admin/leads/LeadDetails';
import { dateInIndia, displayLeadDate, leadCourse, leadDay, LEAD_STATUSES as STATUS_OPTIONS,
  type AdminLead as Lead, type Counselor, type LeadChange } from '@/components/admin/leads/types';
import { LeadsGate } from '@/components/admin/LeadsGate';
import { 
  Users, 
  Phone, 
  Mail, 
  Download, 
  Search, 
  RefreshCw, 
  Trash2, 
  Edit3,
  Share2,
  FileSpreadsheet, 
  Clock,
  Eye,
  Radio,
  Send
} from 'lucide-react';
import { CircleLoader } from '@/components/admin/CircleLoader';

function parseCategory(lead: Lead): string {
  const course = leadCourse(lead).toUpperCase();
  if (['BBA', 'BCA', 'MCA', 'OTHER'].includes(course)) return course === 'OTHER' ? 'Other' : course;
  if (lead.category) return lead.category;
  const combined = `${lead.course || ''} ${lead.leadType || ''} ${lead.formType || ''} ${lead.message || ''}`.toLowerCase();
  if (combined.includes('b.tech') || combined.includes('btech') || combined.includes('engineering') || combined.includes('cse') || combined.includes('wbjee')) {
    return 'B.Tech';
  }
  if (combined.includes('mba') || combined.includes('pgdm') || combined.includes('b-school') || /\b(cat|mat)\b/.test(combined)) {
    return 'MBA';
  }
  if (combined.includes('mbbs') || combined.includes('bds') || combined.includes('neet') || combined.includes('medical')) {
    return 'Medical / MBBS';
  }
  if (combined.includes('callback')) {
    return 'Callback';
  }
  if (combined.includes('college')) {
    return 'College Query';
  }
  if (combined.includes('exam')) {
    return 'Exam Query';
  }
  return 'General Enquiry';
}

const PAGE_SIZE = 50;
const filterInput = 'block w-full min-w-0 rounded-lg border border-gray-200 bg-white px-2 py-2 text-sm font-normal outline-none focus:border-d2c-royal';

function LeadsPageInner() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategoryTab, setSelectedCategoryTab] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [counselorFilter, setCounselorFilter] = useState('');
  const [sheetFilter, setSheetFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [page, setPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [actionNotice, setActionNotice] = useState('');
  const [autoSync, setAutoSync] = useState(true);
  const [lastSynced, setLastSynced] = useState('');
  const [canManage, setCanManage] = useState(false);
  const [canAssign, setCanAssign] = useState(false);
  const [assignedOnly, setAssignedOnly] = useState(false);
  const [assignees, setAssignees] = useState<Counselor[]>([]);
  const [sharingId, setSharingId] = useState<string | null>(null);
  const sharingLead = leads.find((lead) => lead.id === sharingId);
  const [sheetStatus, setSheetStatus] = useState('');
  const [telegramConfigured, setTelegramConfigured] = useState(false);
  const [showTelegramConfig, setShowTelegramConfig] = useState(false);
  const [testingTelegram, setTestingTelegram] = useState(false);
  const [telegramFeedback, setTelegramFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [syncWarning, setSyncWarning] = useState('');
  const [actionError, setActionError] = useState('');
  const [showConfig, setShowConfig] = useState(false);
  const [selectedLeadId, setSelectedLeadId] = useState<string | null>(null);
  const selectedLeadModal = leads.find((lead) => lead.id === selectedLeadId);

  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const fetching = useRef(false);
  const revision = useRef(0);

  const fetchLeads = useCallback(async (silent = false) => {
    if (fetching.current) return;
    fetching.current = true;
    const requestRevision = revision.current;

    try {
      if (!silent) setRefreshing(true);
      const res = await fetch('/api/admin/leads', { cache: 'no-store' });
      const data = await res.json();
      if (requestRevision !== revision.current) return;
      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          setLeads([]);
          setAssignees([]);
          setCanManage(false);
          setCanAssign(false);
          setSelectedLeadId(null);
          setSharingId(null);
        }
        throw new Error(data.error === 'LEADS_LOCKED' ? 'Reload to unlock Leads again.' : data.error || 'Could not load leads.');
      }
      setCanManage(data.canManage);
      setCanAssign(data.canAssign);
      setAssignedOnly(data.assignedOnly);
      setAssignees(data.assignees);
      setLeads(data.leads);
      setSheetStatus(data.sheetStatus);
      setTelegramConfigured(Boolean(data.telegramConfigured));
      setSyncWarning(data.warnings.join(' '));
      if (data.sheetStatus === 'connected') {
        setLastSynced(new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata' }));
      }
    } catch (error) {
      if (requestRevision !== revision.current) return;
      setSheetStatus('error');
      setSyncWarning(error instanceof Error ? error.message : 'Could not load leads.');
    } finally {
      fetching.current = false;
      setLoading(false);
      if (!silent) setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchLeads();
  }, [fetchLeads]);

  useEffect(() => {
    if (!autoSync || updatingId) return;
    const interval = setInterval(() => { void fetchLeads(true); }, 15000);
    return () => clearInterval(interval);
  }, [autoSync, fetchLeads, updatingId]);

  const changeLeads = async (targets: Lead[], updates?: LeadChange) => {
    if (updatingId || !targets.length) return false;
    setUpdatingId(targets[0].id);
    setActionError('');
    setActionNotice('');

    let changed = 0;
    try {
      for (const lead of targets) {
        const res = await fetch('/api/admin/leads', {
          method: updates ? 'PATCH' : 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: lead.id, ...updates }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error === 'LEADS_LOCKED' ? 'Reload to unlock Leads again.' : data.error || 'Could not save the change.');

        revision.current += 1;
        if (updates) {
          const patch = updates.pushToSheet ? { inSheet: true } : updates;
          setLeads(prev => prev.map(l => l.id === lead.id ? { ...l, ...patch } : l));
        } else {
          setLeads(prev => prev.filter(l => l.id !== lead.id));
          if (selectedLeadId === lead.id) setSelectedLeadId(null);
        }
        setCheckedIds(ids => ids.filter(id => id !== lead.id));
        changed += 1;
      }
      if (targets.length > 1) setActionNotice(`${updates ? 'Updated' : 'Deleted'} ${changed} leads.`);
      else if (updates?.assigneeId !== undefined) setActionNotice(updates.assigneeId ? 'Counselor assigned.' : 'Counselor unassigned.');
      else if (updates?.notes !== undefined) setActionNotice('Counselor notes saved.');
      else if (updates?.status) setActionNotice('Status updated.');
      else if (updates?.pushToSheet) setActionNotice('Lead sent to Google Sheets.');
      return true;
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save the change.';
      setActionError(changed ? `${changed} of ${targets.length} leads changed. ${message}` : message);
      return false;
    } finally {
      setUpdatingId(null);
    }
  };
  const changeLead = (lead: Lead, updates?: LeadChange) => changeLeads([lead], updates);

  const testTelegramAlert = async () => {
    if (testingTelegram) return;
    setTestingTelegram(true);
    setTelegramFeedback(null);
    try {
      const res = await fetch('/api/admin/leads/telegram-test', { method: 'POST' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not send Telegram test alert.');
      setTelegramFeedback({ ok: true, text: 'Test alert sent to your Telegram!' });
    } catch (error) {
      setTelegramFeedback({
        ok: false,
        text: error instanceof Error ? error.message : 'Could not send Telegram test alert.',
      });
    } finally {
      setTestingTelegram(false);
    }
  };

  const handleDeleteLead = (lead: Lead) => {
    if (window.confirm(`Delete the lead for ${lead.name || 'this student'}?`)) {
      void changeLead(lead);
    }
  };

  // Lead totals reflect the records the API allows this account to see.
  const today = dateInIndia(new Date());
  const weekStart = dateInIndia(new Date(Date.now() - 6 * 86400000));
  const overview = useMemo(() => {
    const counts = { today: 0, week: 0, unassigned: 0, missing: 0, withNotes: 0 };
    for (const lead of leads) {
      const day = leadDay(lead);
      if (day === today) counts.today++;
      if (day >= weekStart && day <= today) counts.week++;
      if (!lead.assigneeId) counts.unassigned++;
      if (lead.inSheet === false) counts.missing++;
      if (lead.notes?.trim()) counts.withNotes++;
    }
    return counts;
  }, [leads, today, weekStart]);

  const categories = useMemo(() => [...new Set(leads.map(parseCategory))].sort(), [leads]);
  const statuses = [...new Set([...STATUS_OPTIONS.map(option => option.value), ...leads.map(lead => lead.status || 'New')])];

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return leads.filter(lead => {
      if (selectedCategoryTab !== 'ALL' && parseCategory(lead) !== selectedCategoryTab) return false;
      if (filterStatus !== 'ALL' && (lead.status || 'New') !== filterStatus) return false;
      if (counselorFilter === 'unassigned' && lead.assigneeId) return false;
      if (counselorFilter && counselorFilter !== 'unassigned' && lead.assigneeId !== counselorFilter) return false;
      if (sheetFilter && lead.inSheet !== (sheetFilter === 'synced')) return false;

      if (fromDate || toDate) {
        const day = leadDay(lead);
        if (!day || (fromDate && day < fromDate) || (toDate && day > toDate)) return false;
      }

      return !query || [lead.name, lead.phone, lead.email, leadCourse(lead), lead.interestedCollege,
        lead.leadType, lead.formType, lead.sourcePath, lead.message, lead.notes].some(value => value?.toLowerCase().includes(query));
    });
  }, [leads, selectedCategoryTab, filterStatus, counselorFilter, sheetFilter, fromDate, toDate, search]);

  const resetFilters = () => {
    setSearch('');
    setSelectedCategoryTab('ALL');
    setFilterStatus('ALL');
    setCounselorFilter('');
    setSheetFilter('');
    setFromDate('');
    setToDate('');
  };

  const selectablePage = `${search}\n${selectedCategoryTab}\n${filterStatus}\n${counselorFilter}\n${sheetFilter}\n${fromDate}\n${toDate}`;
  const [selectionPage, setSelectionPage] = useState(selectablePage);
  if (selectionPage !== selectablePage) {
    setSelectionPage(selectablePage);
    setPage(1);
    setCheckedIds([]);
  }
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const visibleLeads = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const selectedLeads = visibleLeads.filter(lead => checkedIds.includes(lead.id));
  const allSelected = visibleLeads.length > 0 && selectedLeads.length === visibleLeads.length;

  const exportCSV = () => {
    if (filtered.length === 0) return;
    const headers = ['ID', 'Student Name', 'Phone', 'Email', 'Form Category', 'Course', 'Interested College', 'Lead Type', 'Submission Page', 'Status', 'Assigned Counselor', 'Counselor Notes', 'Submitted At', 'Full Message'];
    const rows = filtered.map(lead => [
      lead.id, lead.name, lead.phone, lead.email, parseCategory(lead), leadCourse(lead),
      lead.interestedCollege || lead.college, lead.formType || lead.leadType, lead.sourcePath,
      lead.status, assignees.find(member => member.id === lead.assigneeId)?.name, lead.notes, lead.created_at || lead.submittedAt, lead.message,
    ]);
    const csv = [headers, ...rows].map(row => row.map(value => {
      const text = String(value ?? '');
      const safeText = /^[=+\-@\s]/.test(text) ? "'" + text : text;
      return '"' + safeText.replace(/"/g, '""') + '"';
    }).join(',')).join('\r\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    const filenameCategory = selectedCategoryTab === 'ALL' ? 'all-leads' : selectedCategoryTab.toLowerCase().replace(/[^a-z0-9]/g, '-');
    link.setAttribute('download', `d2c-${filenameCategory}-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-8 max-w-7xl pb-24 font-dm-sans">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-d2c-royal/10 text-d2c-royal flex items-center justify-center font-bold">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl md:text-3xl font-sora font-bold text-d2c-navy">
                Leads workspace
              </h1>
              <p className="text-xs text-gray-500 mt-0.5">
                {assignedOnly ? 'Leads assigned to you' : 'Website enquiries and Google Sheets leads'}
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <button
            onClick={() => setAutoSync(!autoSync)}
            className={`px-3 py-2 rounded-xl text-xs font-bold border transition-colors flex items-center gap-1.5 ${
              autoSync ? 'bg-emerald-50 text-emerald-800 border-emerald-200' : 'bg-white text-gray-500 border-gray-200'
            }`}
            title="Auto background sync"
          >
            <Radio className={`w-3.5 h-3.5 ${autoSync ? 'text-emerald-600 animate-pulse' : 'text-gray-400'}`} />
            Auto-Sync: {autoSync ? 'ON (15s)' : 'PAUSED'}
          </button>

          <button
            onClick={() => fetchLeads()}
            disabled={refreshing}
            className="bg-white hover:bg-gray-50 text-d2c-navy border border-gray-200 px-3.5 py-2 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm disabled:opacity-50"
          >
            {refreshing ? <CircleLoader size="xs" color="royal" /> : <RefreshCw className="w-3.5 h-3.5 text-d2c-royal" />}
            Sync Now
          </button>

          {canManage && <Link href="/admin/team" className="rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-d2c-navy">
            Team access
          </Link>}
          {canManage && <button
            onClick={() => setShowConfig(!showConfig)}
            className="bg-white hover:bg-gray-50 text-d2c-navy border border-gray-200 px-3.5 py-2 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            Sheets Setup
          </button>}
          {canManage && <button
            onClick={() => setShowTelegramConfig(!showTelegramConfig)}
            className={`border px-3.5 py-2 rounded-xl font-bold text-xs transition-colors flex items-center gap-1.5 shadow-sm ${
              telegramConfigured
                ? 'bg-sky-50 hover:bg-sky-100 text-sky-900 border-sky-200'
                : 'bg-white hover:bg-gray-50 text-d2c-navy border-gray-200'
            }`}
          >
            <Send className="w-3.5 h-3.5 text-sky-600" />
            Telegram Alerts
          </button>}

          {canManage && <button
            onClick={exportCSV}
            disabled={filtered.length === 0}
            className="bg-d2c-royal hover:bg-d2c-navy text-white px-4 py-2 rounded-xl font-bold text-xs transition-colors flex items-center gap-2 shadow-md shadow-d2c-royal/20 disabled:opacity-50"
          >
            <Download className="w-3.5 h-3.5" /> Export {selectedCategoryTab !== 'ALL' ? selectedCategoryTab : ''} CSV
          </button>}
        </div>
      </div>

      {sheetStatus && (
        <p role="status" className="text-sm text-gray-600">
          {sheetStatus === 'connected'
            ? `Google Sheets connected · Last synced ${lastSynced} IST`
            : sheetStatus === 'not-configured' ? 'Google Sheets setup required' : 'Google Sheets sync unavailable'}
        </p>
      )}
      {syncWarning && <p role="alert" className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{syncWarning}</p>}
      {actionError && !selectedLeadModal && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{actionError}</p>}
      {canManage && showConfig && (
        <section className="space-y-2 rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-700">
          <h2 className="font-semibold text-d2c-navy">Connect Google Sheets</h2>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Paste the project’s <code>google-apps-script.js</code> into Extensions → Apps Script in your private spreadsheet.</li>
            <li>Add the spreadsheet ID, tab name, and shared secret in Script Properties, then deploy the script as a web app.</li>
            <li>Set <code>GOOGLE_SHEETS_WEBHOOK_URL</code> and <code>GOOGLE_SHEETS_WEBHOOK_SECRET</code> on the website server. Redeploy and click Sync Now.</li>
          </ol>
        </section>
      )}
      {canManage && showTelegramConfig && (
        <section className="space-y-3 rounded-xl border border-sky-200 bg-white p-4 text-sm text-gray-700">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-d2c-navy">Instant Telegram Phone Alerts</h2>
              <p className="text-xs text-gray-500">
                Status: {telegramConfigured ? 'Connected (alerts sent automatically on every form submission)' : 'Not configured yet'}
              </p>
            </div>
            <button
              type="button"
              onClick={testTelegramAlert}
              disabled={testingTelegram || !telegramConfigured}
              className="rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 px-3.5 py-2 text-xs font-bold text-white transition-colors flex items-center gap-1.5"
            >
              {testingTelegram ? <CircleLoader size="xs" color="white" /> : <Send className="w-3.5 h-3.5" />}
              Send Test Alert
            </button>
          </div>
          {telegramFeedback && (
            <p
              role="status"
              className={`rounded-lg px-3 py-2 text-xs font-medium ${
                telegramFeedback.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'
              }`}
            >
              {telegramFeedback.text}
            </p>
          )}
          <ol className="list-decimal space-y-1 pl-5 text-xs text-gray-600">
            <li>Open Telegram on your phone, search <code>@BotFather</code>, send <code>/newbot</code>, and copy the Bot Token.</li>
            <li>Open your new bot in Telegram and tap <b>Start</b> (required so the bot can message you).</li>
            <li>Message <code>@userinfobot</code> in Telegram to get your numeric Chat ID (or use a group ID if sending to a team group).</li>
            <li>Set <code>TELEGRAM_BOT_TOKEN</code> and <code>TELEGRAM_CHAT_ID</code> in Vercel Environment Variables and redeploy.</li>
          </ol>
        </section>
      )}

      {/* QUICK STATS CARDS: CATEGORIZED LISTINGS */}
      <section aria-label="Lead overview" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-5">
        {[
          { label: 'All leads', count: leads.length, select: resetFilters },
          { label: 'Received today', count: overview.today, select: () => { resetFilters(); setFromDate(today); setToDate(today); } },
          { label: 'Last 7 days', count: overview.week, select: () => { resetFilters(); setFromDate(weekStart); setToDate(today); } },
          ...(canAssign ? [{ label: 'Unassigned', count: overview.unassigned, select: () => { resetFilters(); setCounselorFilter('unassigned'); } }] : []),
          ...(canManage && sheetStatus === 'connected' ? [{ label: 'Missing from Sheets', count: overview.missing, select: () => { resetFilters(); setSheetFilter('missing'); } }] : []),
        ].map(metric => (
          <button type="button" key={metric.label} onClick={metric.select}
            className="rounded-2xl border border-gray-200 bg-white p-4 text-left shadow-xs hover:border-d2c-royal focus-visible:ring-2 focus-visible:ring-d2c-royal">
            <span className="block text-xs font-medium text-gray-600">{metric.label}</span>
            <span className="mt-1 block font-sora text-2xl font-bold text-d2c-navy">{metric.count.toLocaleString('en-IN')}</span>
          </button>
        ))}
      </section>

      <section aria-label="Lead filters" className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold text-d2c-navy">{filtered.length} matching leads · {overview.withNotes} with notes overall</p>
          <button type="button" onClick={resetFilters} className="text-sm font-semibold text-d2c-royal hover:underline">Clear filters</button>
        </div>
        <div className="relative">
          <Search className="absolute top-3 left-3 size-4 text-gray-500" />
          <input aria-label="Search leads" value={search} onChange={event => setSearch(event.target.value)}
            placeholder="Search leads by name, phone, course, page or notes"
            className="w-full rounded-lg border border-gray-200 py-2.5 pr-3 pl-9 text-sm outline-none focus:border-d2c-royal" />
        </div>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          <label className="space-y-1 text-xs font-semibold">Category
            <select className={filterInput} value={selectedCategoryTab} onChange={event => setSelectedCategoryTab(event.target.value)}>
              <option value="ALL">All categories</option>
              {categories.map(category => <option key={category}>{category}</option>)}
            </select>
          </label>
          <label className="space-y-1 text-xs font-semibold">Status
            <select className={filterInput} value={filterStatus} onChange={event => setFilterStatus(event.target.value)}>
              <option value="ALL">All statuses</option>
              {statuses.map(status => <option key={status}>{status}</option>)}
            </select>
          </label>
          {canAssign && (
            <label className="space-y-1 text-xs font-semibold">Counselor
              <select aria-label="Counselor" className={filterInput} value={counselorFilter} onChange={event => setCounselorFilter(event.target.value)}>
                <option value="">All counselors</option>
                <option value="unassigned">Unassigned</option>
                {assignees.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
              </select>
            </label>
          )}
          {canManage && sheetStatus === 'connected' && (
            <label className="space-y-1 text-xs font-semibold">Google Sheets
              <select className={filterInput} value={sheetFilter} onChange={event => setSheetFilter(event.target.value)}>
                <option value="">All sources</option>
                <option value="synced">In Google Sheets</option>
                <option value="missing">Missing from Sheets</option>
              </select>
            </label>
          )}
          <label className="space-y-1 text-xs font-semibold">From
            <input className={filterInput} type="date" value={fromDate} max={toDate || undefined} onChange={event => setFromDate(event.target.value)} />
          </label>
          <label className="space-y-1 text-xs font-semibold">To
            <input className={filterInput} type="date" value={toDate} min={fromDate || undefined} onChange={event => setToDate(event.target.value)} />
          </label>
        </div>
      </section>

      {actionNotice && !selectedLeadModal && <p role="status" className="text-sm text-emerald-700">{actionNotice}</p>}
      {selectedLeads.length > 0 && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 text-xs">
          <span className="font-semibold">{selectedLeads.length} selected</span>
          <select aria-label="Change selected lead statuses" value="" disabled={updatingId !== null}
            className="rounded-lg border border-gray-200 p-2"
            onChange={(event) => void changeLeads(selectedLeads, { status: event.target.value })}>
            <option value="" disabled>Change status</option>
            {STATUS_OPTIONS.map(status => <option key={status.value} value={status.value}>{status.label}</option>)}
          </select>
          {canAssign && (
            <select aria-label="Assign selected leads" value="" disabled={updatingId !== null}
              className="rounded-lg border border-gray-200 p-2"
              onChange={(event) => void changeLeads(selectedLeads, { assigneeId: event.target.value === 'unassigned' ? null : event.target.value })}>
              <option value="" disabled>Assign counselor</option>
              <option value="unassigned">Unassign</option>
              {assignees.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}
            </select>
          )}
          {canManage && (
            <button type="button" className="rounded-lg border border-rose-200 p-2 font-semibold text-rose-700"
              disabled={updatingId !== null} onClick={() => {
                if (window.confirm(`Delete ${selectedLeads.length} selected leads?`)) void changeLeads(selectedLeads);
              }}>Delete selected</button>
          )}
          <button type="button" disabled={updatingId !== null} onClick={() => setCheckedIds([])} className="p-2 text-gray-600">Clear selection</button>
        </div>
      )}

      {/* LEADS TABLE */}
      <div className="bg-white rounded-3xl shadow-sm border border-gray-200/80 overflow-hidden relative">
        {refreshing && (
          <CircleLoader
            overlay
            size="md"
            color="royal"
            text="Syncing form submissions..."
            subtext="Updating live leads..."
          />
        )}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gray-50/70 border-b border-gray-150 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                <th className="pl-5">
                  <input type="checkbox" aria-label="Select all leads on this page" checked={allSelected}
                    disabled={updatingId !== null || visibleLeads.length === 0}
                    onChange={() => setCheckedIds(allSelected ? [] : visibleLeads.map(lead => lead.id))} />
                </th>
                <th className="px-5 py-4">Student & Contact</th>
                <th className="px-5 py-4">Dedicated Form / Course</th>
                <th className="px-5 py-4">Target College / Context</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4">Counselor Notes</th>
                <th className="px-5 py-4">Submitted At</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-6 py-20 text-center">
                    <CircleLoader
                      size="lg"
                      color="royal"
                      text="Loading form submissions..."
                      subtext="Reading leads database..."
                    />
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-6 py-16 text-center space-y-3">
                    <div className="w-12 h-12 bg-gray-100 text-gray-400 rounded-2xl flex items-center justify-center mx-auto">
                      <FileSpreadsheet className="w-6 h-6 text-gray-400" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-d2c-navy">
                        No submissions found for {selectedCategoryTab === 'ALL' ? 'selected filter' : selectedCategoryTab}
                      </h4>
                      <p className="text-xs text-gray-400 max-w-sm mx-auto mt-1 leading-relaxed">
                        When users submit forms for {selectedCategoryTab} on the website, they immediately appear in this dedicated section.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                visibleLeads.map((lead) => {
                  const cat = parseCategory(lead);

                  return (
                    <tr key={lead.id} className="hover:bg-gray-50/60 transition-colors">
                      <td className="pl-5">
                        <input type="checkbox" aria-label={`Select ${lead.name || 'lead'}`} checked={checkedIds.includes(lead.id)}
                          disabled={updatingId !== null}
                          onChange={() => setCheckedIds(ids => ids.includes(lead.id)
                            ? ids.filter(id => id !== lead.id) : [...ids, lead.id])} />
                      </td>
                      {/* Student Info */}
                      <td className="px-5 py-4">
                        <div className="font-bold text-d2c-navy leading-snug">
                          {lead.name || 'Prospective Student'}
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <a
                            href={`tel:${lead.phone}`}
                            className="text-xs font-semibold text-gray-600 hover:text-d2c-royal flex items-center gap-1"
                          >
                            <Phone className="w-3 h-3 text-emerald-600" />
                            <span>{lead.phone}</span>
                          </a>
                          {lead.phone && (
                            <a
                              href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded hover:bg-emerald-100 transition-colors font-bold"
                              title="Chat on WhatsApp"
                            >
                              WhatsApp
                            </a>
                          )}
                        </div>
                        {lead.email && (
                          <div className="text-[11px] text-gray-400 mt-0.5 flex items-center gap-1">
                            <Mail className="w-3 h-3 text-gray-400" />
                            <span className="truncate max-w-[180px]">{lead.email}</span>
                          </div>
                        )}
                      </td>

                      {/* Dedicated Category & Course */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                            cat === 'B.Tech' ? 'bg-purple-50 text-purple-800 border border-purple-200' :
                            cat === 'MBA' ? 'bg-blue-50 text-blue-800 border border-blue-200' :
                            cat === 'Medical / MBBS' ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' :
                            cat === 'Callback' ? 'bg-rose-50 text-rose-800 border border-rose-200' :
                            'bg-gray-100 text-gray-700 border border-gray-200'
                          }`}>
                            {cat}
                          </span>
                        </div>
                        <div className="text-xs font-bold text-gray-900 leading-snug">
                          {leadCourse(lead) || lead.formType || lead.leadType || 'Direct Admission'}
                        </div>
                        {lead.sourcePath && (
                          <a href={lead.sourcePath} target="_blank" rel="noreferrer" title={lead.sourcePath}
                            className="mt-1 block max-w-48 truncate text-xs text-d2c-royal hover:underline">
                            {lead.sourcePath}
                          </a>
                        )}
                        {canAssign && assignees.find(member => member.id === lead.assigneeId)?.name && (
                          <p className="mt-1 text-xs text-gray-500">{assignees.find(member => member.id === lead.assigneeId)?.name}</p>
                        )}
                      </td>

                      {/* Target College */}
                      <td className="px-5 py-4">
                        <div className="text-xs font-semibold text-d2c-navy leading-snug max-w-[200px]">
                          {lead.interestedCollege || lead.college || 'General College Guidance'}
                        </div>
                        {lead.exam && (
                          <div className="text-[10px] text-gray-500 mt-0.5">
                            Exam: <span className="font-semibold text-gray-700">{lead.exam}</span>
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        <select
                          value={lead.status || 'New'}
                          disabled={updatingId !== null}
                          onChange={(e) => void changeLead(lead, { status: e.target.value })}
                          className={`text-xs px-2.5 py-1.5 rounded-xl font-bold border transition-colors outline-none cursor-pointer ${
                            STATUS_OPTIONS.find(s => s.value === (lead.status || 'New'))?.color || 'bg-gray-50'
                          }`}
                        >
                          {statuses.map(status => <option key={status}>{status}</option>)}
                        </select>
                      </td>

                      {/* Counselor Notes */}
                      <td className="px-5 py-4 max-w-[220px]">
                        <button type="button" onClick={() => { setSelectedLeadId(lead.id); setActionError(''); setActionNotice(''); }}
                          className="flex w-full items-center gap-2 rounded-lg p-1.5 text-left text-xs text-gray-700 hover:bg-gray-100"
                          aria-label={`Edit notes for ${lead.name || 'lead'}`}>
                          <Edit3 className="size-3 shrink-0 text-d2c-royal" />
                          <span className="line-clamp-2 whitespace-pre-wrap break-all">{lead.notes || 'Add notes'}</span>
                        </button>
                      </td>

                      {/* Submitted At */}
                      <td className="px-5 py-4 text-xs text-gray-500 whitespace-nowrap">
                        <div className="flex items-center gap-1 font-mono">
                          <Clock className="w-3 h-3 text-gray-400" />
                          <span>{displayLeadDate(lead)}</span>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => { setSelectedLeadId(lead.id); setActionError(''); setActionNotice(''); }}
                            className="p-1.5 text-gray-500 hover:text-d2c-royal hover:bg-blue-50 rounded-lg transition-colors"
                            title="View lead details" aria-label="View lead details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button type="button" onClick={() => setSharingId(lead.id)}
                            className="rounded-lg p-1.5 text-gray-500 hover:bg-blue-50 hover:text-d2c-royal"
                            title="Share lead" aria-label="Share lead">
                            <Share2 className="w-4 h-4" />
                          </button>
                          {canManage && <button
                            type="button"
                            disabled={updatingId !== null}
                            onClick={() => handleDeleteLead(lead)}
                            className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Delete Lead"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {pageCount > 1 && (
        <nav aria-label="Leads pages" className="flex flex-wrap items-center justify-between gap-2 text-sm text-gray-700">
          <span>Page {currentPage} of {pageCount} · {filtered.length} leads</span>
          <div className="flex gap-2">
            {[{ label: 'Previous', page: currentPage - 1 }, { label: 'Next', page: currentPage + 1 }].map(link => (
              <button type="button" key={link.label} className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 disabled:opacity-50"
                disabled={updatingId !== null || link.page < 1 || link.page > pageCount}
                onClick={() => { setPage(link.page); setCheckedIds([]); }}>{link.label}</button>
            ))}
          </div>
        </nav>
      )}

      {selectedLeadModal && (
        <LeadDetails key={selectedLeadModal.id} lead={selectedLeadModal} category={parseCategory(selectedLeadModal)}
          counselors={assignees} canAssign={canAssign} busy={updatingId !== null} error={actionError} notice={actionNotice}
          onClose={() => setSelectedLeadId(null)}
          onChange={updates => changeLead(selectedLeadModal, updates)}
          onShare={() => { setSharingId(selectedLeadModal.id); setSelectedLeadId(null); }}
          onDelete={canManage ? () => handleDeleteLead(selectedLeadModal) : undefined}
        />
      )}

      {sharingLead && (
        <ShareLeadDialog name={sharingLead.name || 'Lead'} onClose={() => setSharingId(null)} details={[
          'Direct2Campus lead',
          `Student: ${sharingLead.name || 'Unnamed'}`,
          sharingLead.phone && `Phone: ${sharingLead.phone}`,
          sharingLead.email && `Email: ${sharingLead.email}`,
          sharingLead.interestedCollege && `College: ${sharingLead.interestedCollege}`,
          `Status: ${sharingLead.status || 'New'}`,
          leadCourse(sharingLead) && `Course: ${leadCourse(sharingLead)}`,
          `Submitted: ${displayLeadDate(sharingLead)}`,
          sharingLead.message && `Message: ${sharingLead.message}`,
        ].filter(Boolean).join('\n')} />
      )}
    </div>
  );
}

export default function LeadsPage() {
  return (
    <LeadsGate>
      <LeadsPageInner />
    </LeadsGate>
  );
}
