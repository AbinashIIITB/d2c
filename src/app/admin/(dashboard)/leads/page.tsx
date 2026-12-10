'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { ShareLeadDialog } from '@/components/admin/ShareLeadDialog';
import { LeadsGate } from '@/components/admin/LeadsGate';
import { 
  Users, 
  Phone, 
  Mail, 
  MessageSquare, 
  Download, 
  Search, 
  RefreshCw, 
  Trash2, 
  Edit3,
  Share2,
  FileSpreadsheet, 
  Calendar, 
  Clock,
  GraduationCap,
  Briefcase,
  Stethoscope,
  PhoneCall,
  Layers,
  Eye,
  Radio,
  FileText,
  Send
} from 'lucide-react';
import { CircleLoader } from '@/components/admin/CircleLoader';

interface Lead {
  id: string;
  name: string;
  phone: string;
  email?: string;
  course?: string;
  category?: string;
  interestedCollege?: string;
  college?: string;
  exam?: string;
  leadType?: string;
  formType?: string;
  message?: string;
  status?: string;
  notes?: string;
  created_at?: string;
  submittedAt?: string;
  assigneeId?: string | null;
  inSheet?: boolean;
}

const leadDateFormat = new Intl.DateTimeFormat('en-IN', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Kolkata',
});

function displayLeadDate(lead: Lead) {
  const date = lead.submittedAt || lead.created_at;
  if (!date) return 'Recent';
  return /^\d{4}-\d{2}-\d{2}T/.test(date) && Number.isFinite(Date.parse(date))
    ? leadDateFormat.format(new Date(date))
    : date;
}

function parseCategory(lead: Lead): string {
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

const STATUS_OPTIONS = [
  { value: 'New', label: 'New', color: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'Contacted', label: 'Contacted', color: 'bg-blue-50 text-blue-800 border-blue-200' },
  { value: 'Counseling Scheduled', label: 'Counseling Scheduled', color: 'bg-purple-50 text-purple-800 border-purple-200' },
  { value: 'Converted', label: 'Converted', color: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  { value: 'Not Interested', label: 'Not Interested', color: 'bg-rose-50 text-rose-800 border-rose-200' },
];

const PAGE_SIZE = 50;
type LeadChange = { status?: string; notes?: string; assigneeId?: string | null; pushToSheet?: true };

function LeadsPageInner() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCategoryTab, setSelectedCategoryTab] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [page, setPage] = useState(1);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [actionNotice, setActionNotice] = useState('');
  const [autoSync, setAutoSync] = useState(true);
  const [lastSynced, setLastSynced] = useState('');
  const [canManage, setCanManage] = useState(false);
  const [canAssign, setCanAssign] = useState(false);
  const [assignedOnly, setAssignedOnly] = useState(false);
  const [assignees, setAssignees] = useState<{ id: string; name: string }[]>([]);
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

  const [activeEditingNoteId, setActiveEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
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
    if (updatingId || !targets.length) return;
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
        if (updates?.notes !== undefined) setActiveEditingNoteId(null);
        setCheckedIds(ids => ids.filter(id => id !== lead.id));
        changed += 1;
      }
      if (targets.length > 1) setActionNotice(`${updates ? 'Updated' : 'Deleted'} ${changed} leads.`);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not save the change.';
      setActionError(changed ? `${changed} of ${targets.length} leads changed. ${message}` : message);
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

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts = {
      ALL: leads.length,
      'B.Tech': 0,
      'MBA': 0,
      'Medical / MBBS': 0,
      'College Query': 0,
      'Callback': 0,
      'Exam Query': 0,
      'General Enquiry': 0
    };

    leads.forEach(l => {
      const cat = parseCategory(l);
      if (counts[cat as keyof typeof counts] !== undefined) {
        counts[cat as keyof typeof counts]++;
      } else {
        counts['General Enquiry']++;
      }
    });

    return counts;
  }, [leads]);

  // Filtered Leads
  const filtered = useMemo(() => {
    return leads.filter((lead) => {
      const cat = parseCategory(lead);
      const matchesCategory = selectedCategoryTab === 'ALL' || cat === selectedCategoryTab;
      const matchesStatus = filterStatus === 'ALL' || lead.status === filterStatus;

      const q = search.toLowerCase();
      const matchesSearch = 
        !q ||
        (lead.name || '').toLowerCase().includes(q) ||
        (lead.phone || '').toLowerCase().includes(q) ||
        (lead.email || '').toLowerCase().includes(q) ||
        (lead.course || '').toLowerCase().includes(q) ||
        (lead.interestedCollege || '').toLowerCase().includes(q) ||
        (lead.message || '').toLowerCase().includes(q) ||
        (lead.notes || '').toLowerCase().includes(q);

      return matchesCategory && matchesStatus && matchesSearch;
    });
  }, [leads, selectedCategoryTab, filterStatus, search]);

  const selectablePage = `${search}\n${selectedCategoryTab}\n${filterStatus}`;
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
    const headers = ['ID', 'Student Name', 'Phone', 'Email', 'Form Category', 'Course', 'Interested College', 'Lead Type', 'Status', 'Counselor Notes', 'Submitted At', 'Full Message'];
    const rows = filtered.map(lead => [
      lead.id, lead.name, lead.phone, lead.email, parseCategory(lead), lead.course,
      lead.interestedCollege || lead.college, lead.formType || lead.leadType,
      lead.status, lead.notes, lead.created_at || lead.submittedAt, lead.message,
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
                Form Submissions & Student Leads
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
      {actionError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{actionError}</p>}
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
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <button
          type="button"
          onClick={() => setSelectedCategoryTab('ALL')}
          className={`p-4 rounded-2xl border text-left transition-all ${
            selectedCategoryTab === 'ALL'
              ? 'bg-d2c-navy text-white border-d2c-navy shadow-md ring-2 ring-d2c-royal/20'
              : 'bg-white text-gray-700 border-gray-200 hover:border-d2c-royal/40'
          }`}
        >
          <div className="text-[11px] font-bold uppercase tracking-wider opacity-70">All Forms</div>
          <div className="text-2xl font-bold font-sora mt-1">{categoryCounts.ALL}</div>
          <div className="text-[10px] opacity-60 mt-0.5">Total responses</div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedCategoryTab('B.Tech')}
          className={`p-4 rounded-2xl border text-left transition-all ${
            selectedCategoryTab === 'B.Tech'
              ? 'bg-purple-900 text-white border-purple-900 shadow-md ring-2 ring-purple-500/20'
              : 'bg-white text-gray-700 border-gray-200 hover:border-purple-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-purple-600">B.Tech</span>
            <GraduationCap className="w-4 h-4 text-purple-600" />
          </div>
          <div className="text-2xl font-bold font-sora mt-1 text-purple-900 group-hover:text-purple-700">
            {categoryCounts['B.Tech']}
          </div>
          <div className="text-[10px] text-gray-500 mt-0.5">B.Tech Applications</div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedCategoryTab('MBA')}
          className={`p-4 rounded-2xl border text-left transition-all ${
            selectedCategoryTab === 'MBA'
              ? 'bg-blue-900 text-white border-blue-900 shadow-md ring-2 ring-blue-500/20'
              : 'bg-white text-gray-700 border-gray-200 hover:border-blue-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-blue-600">MBA</span>
            <Briefcase className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-bold font-sora mt-1 text-blue-900">
            {categoryCounts['MBA']}
          </div>
          <div className="text-[10px] text-gray-500 mt-0.5">MBA / PGDM Seats</div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedCategoryTab('Medical / MBBS')}
          className={`p-4 rounded-2xl border text-left transition-all ${
            selectedCategoryTab === 'Medical / MBBS'
              ? 'bg-emerald-900 text-white border-emerald-900 shadow-md ring-2 ring-emerald-500/20'
              : 'bg-white text-gray-700 border-gray-200 hover:border-emerald-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">MBBS</span>
            <Stethoscope className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-bold font-sora mt-1 text-emerald-900">
            {categoryCounts['Medical / MBBS']}
          </div>
          <div className="text-[10px] text-gray-500 mt-0.5">Medical & NEET</div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedCategoryTab('College Query')}
          className={`p-4 rounded-2xl border text-left transition-all ${
            selectedCategoryTab === 'College Query'
              ? 'bg-amber-900 text-white border-amber-900 shadow-md ring-2 ring-amber-500/20'
              : 'bg-white text-gray-700 border-gray-200 hover:border-amber-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-600">College Forms</span>
            <Layers className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-2xl font-bold font-sora mt-1 text-amber-900">
            {categoryCounts['College Query']}
          </div>
          <div className="text-[10px] text-gray-500 mt-0.5">Specific College Forms</div>
        </button>

        <button
          type="button"
          onClick={() => setSelectedCategoryTab('Callback')}
          className={`p-4 rounded-2xl border text-left transition-all ${
            selectedCategoryTab === 'Callback'
              ? 'bg-rose-900 text-white border-rose-900 shadow-md ring-2 ring-rose-500/20'
              : 'bg-white text-gray-700 border-gray-200 hover:border-rose-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-wider text-rose-600">Callbacks</span>
            <PhoneCall className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-2xl font-bold font-sora mt-1 text-rose-900">
            {categoryCounts['Callback']}
          </div>
          <div className="text-[10px] text-gray-500 mt-0.5">Urgent Call Requests</div>
        </button>
      </div>

      {/* FILTER & SEARCH BAR */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-gray-200 shadow-xs">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search across ${selectedCategoryTab === 'ALL' ? 'all' : selectedCategoryTab} submissions by name, phone, course, college...`}
            className="w-full pl-10 pr-4 py-2 text-sm rounded-xl border border-transparent hover:border-gray-200 focus:border-d2c-royal outline-none"
          />
        </div>

        <div className="flex items-center gap-2 self-end sm:self-auto">
          {/* Status Filter */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="text-xs px-3 py-2 rounded-xl border border-gray-200 bg-white font-medium text-gray-700 outline-none focus:border-d2c-royal"
          >
            <option value="ALL">All Statuses</option>
            {STATUS_OPTIONS.map(s => (
              <option key={s.value} value={s.value}>{s.label}</option>
            ))}
          </select>
        </div>
      </div>

      {actionNotice && <p role="status" className="text-sm text-emerald-700">{actionNotice}</p>}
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
                <th className="px-5 py-4">Status (2-Way Sync)</th>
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
                  const isEditingNote = activeEditingNoteId === lead.id;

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
                          {lead.course || lead.formType || lead.leadType || 'Direct Admission'}
                        </div>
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
                          {STATUS_OPTIONS.map(s => (
                            <option key={s.value} value={s.value}>{s.label}</option>
                          ))}
                        </select>
                      </td>

                      {/* Counselor Notes */}
                      <td className="px-5 py-4 max-w-[220px]">
                        {isEditingNote ? (
                          <div className="space-y-1.5">
                            <textarea
                              rows={2}
                              value={noteDraft}
                              onChange={(e) => setNoteDraft(e.target.value)}
                              className="w-full text-xs p-2 rounded-lg border border-d2c-royal outline-none"
                              placeholder="Add counselor follow-up notes..."
                            />
                            <div className="flex items-center gap-1">
                              <button
                                disabled={updatingId !== null}
                                onClick={() => void changeLead(lead, { notes: noteDraft })}
                                className="px-2 py-0.5 rounded bg-emerald-600 text-white text-[10px] font-bold"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setActiveEditingNoteId(null)}
                                className="px-2 py-0.5 rounded bg-gray-200 text-gray-600 text-[10px]"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div
                            onClick={() => {
                              setActiveEditingNoteId(lead.id);
                              setNoteDraft(lead.notes || '');
                            }}
                            className="group/note flex items-start justify-between gap-1 cursor-pointer hover:bg-gray-100/60 p-1 rounded-lg transition-colors"
                            title="Click to edit notes"
                          >
                            <span className="text-xs text-gray-600 line-clamp-2 italic">
                              {lead.notes || 'Add follow-up notes...'}
                            </span>
                            <Edit3 className="w-3 h-3 text-gray-400 group-hover/note:text-d2c-royal shrink-0 mt-0.5 opacity-0 group-hover/note:opacity-100 transition-opacity" />
                          </div>
                        )}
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
                            onClick={() => setSelectedLeadId(lead.id)}
                            className="p-1.5 text-gray-500 hover:text-d2c-royal hover:bg-blue-50 rounded-lg transition-colors"
                            title="View Full Submission Details"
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

      {/* LEAD DETAILS MODAL */}
      {selectedLeadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 md:p-8 shadow-2xl border border-gray-200 space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-100">
                  {parseCategory(selectedLeadModal)}
                </span>
                <span className="text-xs text-gray-400">ID: {selectedLeadModal.id}</span>
              </div>
              <button
                onClick={() => setSelectedLeadId(null)}
                className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-500 font-bold"
              >
                ✕
              </button>
            </div>

            <div>
              <h3 className="text-xl font-bold font-sora text-d2c-navy">
                {selectedLeadModal.name || 'Prospective Student'}
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Submitted on {displayLeadDate(selectedLeadModal)}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 text-xs bg-gray-50 p-4 rounded-2xl border border-gray-200">
              <div>
                <span className="text-gray-400 block font-medium">Target Course:</span>
                <span className="font-bold text-gray-900 text-sm">{selectedLeadModal.course || 'Not specified'}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-medium">Form Name:</span>
                <span className="font-bold text-gray-900 text-sm">{selectedLeadModal.formType || selectedLeadModal.leadType || 'Direct Website Form'}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-medium">Target College:</span>
                <span className="font-bold text-gray-900">{selectedLeadModal.interestedCollege || selectedLeadModal.college || 'General'}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-medium">Entrance Exam:</span>
                <span className="font-bold text-gray-900">{selectedLeadModal.exam || 'N/A'}</span>
              </div>
            </div>

            {canAssign && (
              <label className="block space-y-1 text-sm font-semibold text-d2c-navy">
                <span>Assigned counselor</span>
                <select value={selectedLeadModal.assigneeId ?? ''} disabled={updatingId !== null}
                  className="block w-full rounded-lg border border-gray-200 bg-white p-2 text-sm"
                  onChange={(event) => void changeLead(selectedLeadModal, { assigneeId: event.target.value || null })}>
                  <option value="">Unassigned</option>
                  {selectedLeadModal.assigneeId && !assignees.some(a => a.id === selectedLeadModal.assigneeId) && (
                    <option value={selectedLeadModal.assigneeId}>Inactive counselor</option>
                  )}
                  {assignees.map(assignee => <option key={assignee.id} value={assignee.id}>{assignee.name}</option>)}
                </select>
              </label>
            )}
            {canManage && selectedLeadModal.inSheet === false && (
              <button type="button" disabled={updatingId !== null}
                className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-semibold text-d2c-navy"
                onClick={() => void changeLead(selectedLeadModal, { pushToSheet: true })}>
                Send to Google Sheets
              </button>
            )}

            {actionError && <p role="alert" className="text-sm text-red-700">{actionError}</p>}

            {/* Contact Actions */}
            <div className="flex flex-wrap items-center gap-3">
              <a
                href={`tel:${selectedLeadModal.phone}`}
                className="flex-1 px-4 py-2.5 rounded-xl bg-d2c-royal hover:bg-blue-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm"
              >
                <Phone className="w-4 h-4" /> Call: {selectedLeadModal.phone}
              </a>
              {selectedLeadModal.phone && (
                <a
                  href={`https://wa.me/${selectedLeadModal.phone.replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-sm"
                >
                  <MessageSquare className="w-4 h-4" /> Chat on WhatsApp
                </a>
              )}
            </div>

            {/* Message Body */}
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                Submitted Message / Query:
              </label>
              <div className="p-4 bg-blue-50/50 rounded-2xl border border-blue-100 text-xs md:text-sm text-gray-800 leading-relaxed">
                {selectedLeadModal.message || 'No specific text message submitted.'}
              </div>
            </div>

            {/* Counselor Notes */}
            <div>
              <label className="block text-xs font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                Counselor Follow-up Notes:
              </label>
              <div className="p-3 bg-gray-50 rounded-xl border border-gray-200 text-xs text-gray-700">
                {selectedLeadModal.notes || 'No counselor notes recorded yet.'}
              </div>
            </div>

            <div className="flex justify-between items-center pt-2 border-t border-gray-100">
              {canManage && <button
                type="button"
                disabled={updatingId !== null}
                onClick={() => handleDeleteLead(selectedLeadModal)}
                className="text-xs text-rose-600 hover:underline flex items-center gap-1 font-semibold"
              >
                <Trash2 className="w-3.5 h-3.5" /> Delete this lead
              </button>}
              <button type="button" className="inline-flex items-center gap-1 text-xs font-semibold text-d2c-royal"
                onClick={() => { setSharingId(selectedLeadModal.id); setSelectedLeadId(null); }}>
                <Share2 className="size-4" /> Share lead
              </button>
              <button
                type="button"
                onClick={() => setSelectedLeadId(null)}
                className="px-5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-xl text-xs font-bold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {sharingLead && (
        <ShareLeadDialog name={sharingLead.name || 'Lead'} onClose={() => setSharingId(null)} details={[
          'Direct2Campus lead',
          `Student: ${sharingLead.name || 'Unnamed'}`,
          sharingLead.phone && `Phone: ${sharingLead.phone}`,
          sharingLead.email && `Email: ${sharingLead.email}`,
          sharingLead.interestedCollege && `College: ${sharingLead.interestedCollege}`,
          `Status: ${sharingLead.status || 'New'}`,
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
