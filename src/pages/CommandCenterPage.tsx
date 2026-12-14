import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Bot,
  Loader2,
  Map as MapIcon,
  MessageSquareText,
  Search,
  ShieldAlert,
  Trash2,
  Truck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { CriticalEmergencyQueueSection } from '../components/CriticalEmergencyQueueSection';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadges';
import { useRelief } from '../context/ReliefContext';
import type { RequestStatus, UrgencyLevel } from '../types';

const URGENCY_RANK: Record<UrgencyLevel, number> = {
  Critical: 4,
  High: 3,
  Medium: 2,
  Low: 1,
};

const ALL_STATUSES: RequestStatus[] = [
  'Pending',
  'Verified',
  'Assigned',
  'Rescue In Progress',
  'Rescued',
  'Cancelled',
];

export function CommandCenterPage() {
  const {
    t,
    language,
    requests,
    teams,
    voiceNotes,
    selectedIncidentId,
    setSelectedIncidentId,
    authorizedFetch,
    refreshRequests,
    refreshTeams,
    refreshVoiceNotes,
    refreshCriticalQueue,
    assignTeamToRequest,
    updateRequestStatus,
    updateRequestAISummary,
    deleteDemoRequests,
    createOperatorAccount,
    navigate,
    addToast,
  } = useRelief();

  const [search, setSearch] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState<'ALL' | UrgencyLevel>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | RequestStatus>('ALL');
  const [sortBy, setSortBy] = useState<'newest' | 'urgency' | 'people'>('urgency');

  const [assignTeamId, setAssignTeamId] = useState('');
  const [nextStatus, setNextStatus] = useState<RequestStatus>('Verified');
  const [statusNote, setStatusNote] = useState('');
  const [aiLoading, setAiLoading] = useState(false);

  // Selected test/demo SOS IDs for authorized cleanup
  const [selectedDemoIds, setSelectedDemoIds] = useState<string[]>([]);
  const [confirmDeleteDemoIds, setConfirmDeleteDemoIds] = useState<string[] | null>(null);
  const [isDeletingDemo, setIsDeletingDemo] = useState(false);

  // Add Rescue Operator modal state
  const [showAddOperator, setShowAddOperator] = useState(false);
  const [opName, setOpName] = useState('');
  const [opEmail, setOpEmail] = useState('');
  const [opUsername, setOpUsername] = useState('');
  const [opPassword, setOpPassword] = useState('');
  const [opSubmitting, setOpSubmitting] = useState(false);
  const [opError, setOpError] = useState<string | null>(null);

  useEffect(() => {
    void refreshRequests();
    void refreshTeams();
    void refreshVoiceNotes();
    void refreshCriticalQueue();
  }, [refreshRequests, refreshTeams, refreshVoiceNotes, refreshCriticalQueue]);

  const kpis = useMemo(() => {
    const total = requests.length;
    const critical = requests.filter((r) => r.urgency === 'Critical').length;
    const high = requests.filter((r) => r.urgency === 'High').length;
    const pending = requests.filter((r) => r.status === 'Pending' || r.status === 'Verified').length;
    const active = requests.filter(
      (r) => r.status === 'Assigned' || r.status === 'Rescue In Progress'
    ).length;
    const completed = requests.filter((r) => r.status === 'Rescued').length;
    return { total, critical, high, pending, active, completed };
  }, [requests]);

  const filteredRequests = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requests
      .filter((r) => {
        if (urgencyFilter !== 'ALL' && r.urgency !== urgencyFilter) return false;
        if (statusFilter !== 'ALL' && r.status !== statusFilter) return false;
        if (!q) return true;
        return (
          r.id.toLowerCase().includes(q) ||
          r.citizenName.toLowerCase().includes(q) ||
          r.description.toLowerCase().includes(q) ||
          r.medicalInfo.toLowerCase().includes(q) ||
          r.location.label.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (sortBy === 'urgency') {
          const diff = URGENCY_RANK[b.urgency] - URGENCY_RANK[a.urgency];
          if (diff !== 0) return diff;
          return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
        }
        if (sortBy === 'people') {
          return b.peopleCount - a.peopleCount;
        }
        return new Date(b.submittedAt).getTime() - new Date(a.submittedAt).getTime();
      });
  }, [requests, search, urgencyFilter, statusFilter, sortBy]);

  useEffect(() => {
    const validDemoIds = new Set(requests.filter((r) => r.isDemoRecord).map((r) => r.id));
    setSelectedDemoIds((prev) => prev.filter((id) => validDemoIds.has(id)));
  }, [requests]);

  const selectedIncident = useMemo(
    () => requests.find((r) => r.id === selectedIncidentId) ?? filteredRequests[0] ?? null,
    [requests, selectedIncidentId, filteredRequests]
  );

  const linkedVoiceNotes = useMemo(
    () =>
      selectedIncident
        ? voiceNotes.filter((vn) => vn.requestId === selectedIncident.id)
        : [],
    [voiceNotes, selectedIncident]
  );

  const handleSelectRow = (id: string) => {
    setSelectedIncidentId(id);
    const target = requests.find((r) => r.id === id);
    if (target) {
      setNextStatus(target.status);
      setAssignTeamId(target.assignedTeamId || '');
    }
  };

  const toggleDemoSelection = (id: string) => {
    setSelectedDemoIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleConfirmDeleteDemo = async () => {
    if (!confirmDeleteDemoIds || confirmDeleteDemoIds.length === 0 || isDeletingDemo) return;
    setIsDeletingDemo(true);
    try {
      const deleted = await deleteDemoRequests(confirmDeleteDemoIds);
      const deletedSet = new Set(deleted);
      setSelectedDemoIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      setConfirmDeleteDemoIds(null);
    } catch {
      setConfirmDeleteDemoIds(null);
    } finally {
      setIsDeletingDemo(false);
    }
  };

  const handleGenerateAiSummary = async () => {
    if (!selectedIncident || aiLoading) return;
    setAiLoading(true);
    try {
      const resp = await authorizedFetch('/api/ai/summarize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ incident: selectedIncident, language }),
      });
      const data = await resp.json();
      if (!resp.ok) {
        throw new Error(data.error || 'AI brief unavailable');
      }
      if (data.summary) {
        await updateRequestAISummary(selectedIncident.id, data.summary);
        addToast(t.notifications.translationReady, 'success');
      }
    } catch (err: unknown) {
      addToast(err instanceof Error ? err.message : 'Unable to generate AI brief', 'error');
    } finally {
      setAiLoading(false);
    }
  };

  const handleCreateOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (opSubmitting) return;
    setOpError(null);
    setOpSubmitting(true);
    try {
      await createOperatorAccount({
        name: opName.trim(),
        email: opEmail.trim(),
        username: opUsername.trim(),
        password: opPassword,
      });
      setOpName('');
      setOpEmail('');
      setOpUsername('');
      setOpPassword('');
      setShowAddOperator(false);
    } catch (err: unknown) {
      setOpError(err instanceof Error ? err.message : 'Failed to create operator account.');
    } finally {
      setOpSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.command.title}</h1>
          <p className="text-sm sm:text-base text-slate-600">{t.command.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate('map')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <MapIcon className="w-4 h-4 text-teal-700" />
            <span>{t.command.openMapBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('teams')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
          >
            <Truck className="w-4 h-4 text-teal-700" />
            <span>{t.command.manageTeamsBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setOpError(null);
              setShowAddOperator(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B192C] hover:bg-[#132946] text-white text-xs font-semibold cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            <span>{t.command.addOperatorBtn}</span>
          </button>
        </div>
      </div>

      {/* 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{t.command.kpiTotal}</p>
          <p className="text-2xl font-mono font-bold text-slate-900 mt-1">{kpis.total}</p>
        </div>
        <div className="rounded-xl border border-red-200 bg-red-50/50 p-4">
          <p className="text-xs font-medium text-red-800">{t.command.kpiCritical}</p>
          <p className="text-2xl font-mono font-bold text-red-700 mt-1">{kpis.critical}</p>
        </div>
        <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4">
          <p className="text-xs font-medium text-orange-800">{t.command.kpiHigh}</p>
          <p className="text-2xl font-mono font-bold text-orange-700 mt-1">{kpis.high}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">{t.command.kpiPending}</p>
          <p className="text-2xl font-mono font-bold text-slate-900 mt-1">{kpis.pending}</p>
        </div>
        <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4">
          <p className="text-xs font-medium text-teal-800">{t.command.kpiActive}</p>
          <p className="text-2xl font-mono font-bold text-teal-700 mt-1">{kpis.active}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
          <p className="text-xs font-medium text-emerald-800">{t.command.kpiCompleted}</p>
          <p className="text-2xl font-mono font-bold text-emerald-700 mt-1">{kpis.completed}</p>
        </div>
      </div>

      {/* Critical Emergency Queue Section */}
      <CriticalEmergencyQueueSection onSelectIncident={handleSelectRow} />

      {/* Filters & Selected Demo SOS Cleanup Toolbar */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t.command.searchPlaceholder}
            className="w-full rounded-lg border border-slate-300 pl-10 pr-4 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={urgencyFilter}
            onChange={(e) => setUrgencyFilter(e.target.value as 'ALL' | UrgencyLevel)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="ALL">{t.command.filterUrgency}</option>
            <option value="Critical">{t.urgency.Critical}</option>
            <option value="High">{t.urgency.High}</option>
            <option value="Medium">{t.urgency.Medium}</option>
            <option value="Low">{t.urgency.Low}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'ALL' | RequestStatus)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="ALL">{t.command.filterStatus}</option>
            {ALL_STATUSES.map((st) => (
              <option key={st} value={st}>
                {t.status[st]}
              </option>
            ))}
          </select>

          <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-500" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'newest' | 'urgency' | 'people')}
              className="bg-transparent focus:outline-none"
            >
              <option value="urgency">{t.command.sortUrgency}</option>
              <option value="newest">{t.command.sortNewest}</option>
              <option value="people">{t.command.sortPeople}</option>
            </select>
          </div>

          {selectedDemoIds.length > 0 && (
            <button
              type="button"
              onClick={() => setConfirmDeleteDemoIds(selectedDemoIds)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>
                {t.command.deleteSelectedDemoBtn} ({selectedDemoIds.length})
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Main Split: SOS Queue Table + Incident Command Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-3 w-10 text-center" title={t.common.demoRecordTag}>
                    Demo
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.command.tableHeaders.id}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.command.tableHeaders.citizen}</th>
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    {t.command.tableHeaders.people}
                  </th>
                  <th className="py-3 px-4 min-w-[200px]">
                    {t.command.tableHeaders.description}
                  </th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.command.tableHeaders.urgency}</th>
                  <th className="py-3 px-4 min-w-[140px]">{t.command.tableHeaders.medical}</th>
                  <th className="py-3 px-4 min-w-[140px]">{t.command.tableHeaders.location}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.command.tableHeaders.time}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.command.tableHeaders.status}</th>
                  <th className="py-3 px-4 whitespace-nowrap">{t.command.tableHeaders.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredRequests.length === 0 ? (
                  <tr>
                    <td colSpan={11} className="py-10 text-center text-slate-500">
                      {t.common.noResults}
                    </td>
                  </tr>
                ) : (
                  filteredRequests.map((req) => {
                    const isSelected = selectedIncident?.id === req.id;
                    const isDemoChecked = selectedDemoIds.includes(req.id);
                    return (
                      <tr
                        key={req.id}
                        onClick={() => handleSelectRow(req.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-teal-50/60' : 'hover:bg-slate-50'
                        }`}
                      >
                        <td
                          className="py-3 px-3 align-top text-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {req.isDemoRecord ? (
                            <input
                              type="checkbox"
                              aria-label={`Select demo SOS ${req.id}`}
                              checked={isDemoChecked}
                              onChange={() => toggleDemoSelection(req.id)}
                              className="w-4 h-4 rounded border-slate-300 text-red-600 focus:ring-red-600 cursor-pointer"
                            />
                          ) : (
                            <span className="text-[10px] text-slate-300 select-none">—</span>
                          )}
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <span className="font-mono font-semibold text-slate-900 block">
                            {req.id}
                          </span>
                          <span className="text-[11px] text-slate-500">
                            {req.isDemoRecord ? t.common.demoRecordTag : t.common.userRecordTag}
                          </span>
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <p className="font-semibold text-slate-900">{req.citizenName}</p>
                          <p className="text-xs text-slate-500 font-mono">{req.phone}</p>
                        </td>
                        <td className="py-3 px-4 align-top text-right font-mono font-semibold text-slate-900">
                          {req.peopleCount}
                        </td>
                        <td className="py-3 px-4 align-top text-slate-700 text-xs leading-relaxed">
                          <p className="line-clamp-2">{req.description}</p>
                        </td>
                        <td className="py-3 px-4 align-top">
                          <UrgencyBadge urgency={req.urgency} />
                        </td>
                        <td className="py-3 px-4 align-top text-xs text-slate-700">
                          <p className="line-clamp-2">{req.medicalInfo}</p>
                        </td>
                        <td className="py-3 px-4 align-top text-xs text-slate-700">
                          <p className="font-medium text-slate-900">{req.location.label}</p>
                          <p className="text-slate-500">{req.location.sector}</p>
                          {typeof req.location.lat === 'number' &&
                            typeof req.location.lng === 'number' && (
                              <p className="font-mono text-[11px] tabular-nums text-teal-800 mt-0.5">
                                {req.location.lat.toFixed(5)}, {req.location.lng.toFixed(5)}
                              </p>
                            )}
                        </td>
                        <td className="py-3 px-4 align-top font-mono text-xs text-slate-500 whitespace-nowrap">
                          {new Date(req.submittedAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </td>
                        <td className="py-3 px-4 align-top">
                          <StatusBadge status={req.status} />
                        </td>
                        <td className="py-3 px-4 align-top whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectRow(req.id);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer"
                          >
                            {t.common.viewDetails}
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Incident Detail & Dispatch Panel */}
        <div className="xl:col-span-4 rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
          {!selectedIncident ? (
            <p className="text-sm text-slate-500">{t.common.noResults}</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-4">
                <div>
                  <p className="text-xs text-slate-500">
                    {selectedIncident.isDemoRecord
                      ? t.common.demoRecordTag
                      : t.common.userRecordTag}
                  </p>
                  <h2 className="text-xl font-mono font-bold text-slate-900">
                    {selectedIncident.id}
                  </h2>
                  <p className="text-sm font-semibold text-slate-800 mt-0.5">
                    {selectedIncident.citizenName} · {selectedIncident.phone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIncidentId(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 xl:hidden"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <UrgencyBadge urgency={selectedIncident.urgency} />
                <StatusBadge status={selectedIncident.status} />
              </div>

              <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                  <Users className="w-3.5 h-3.5 text-slate-500" />
                  {selectedIncident.peopleCount} {t.common.people}
                </span>
                {selectedIncident.hasChildren && (
                  <span className="inline-flex items-center gap-1 text-orange-800 font-medium">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {t.common.children}
                  </span>
                )}
                {selectedIncident.hasElderly && (
                  <span className="inline-flex items-center gap-1 text-red-800 font-medium">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {t.common.elderly}
                  </span>
                )}
                {selectedIncident.hasDisabled && (
                  <span className="inline-flex items-center gap-1 text-purple-800 font-medium">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    {t.common.disabled}
                  </span>
                )}
              </div>

              <div className="space-y-2 text-sm">
                <p className="text-slate-800 leading-relaxed">{selectedIncident.description}</p>
                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">{t.common.medical}:</span>{' '}
                  {selectedIncident.medicalInfo}
                </p>
                <p className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-800">{t.common.location}:</span>{' '}
                  {selectedIncident.location.address || selectedIncident.location.label}
                  {typeof selectedIncident.location.lat === 'number' &&
                    typeof selectedIncident.location.lng === 'number' && (
                      <span className="block font-mono tabular-nums text-teal-800 mt-0.5">
                        {selectedIncident.location.lat.toFixed(6)},{' '}
                        {selectedIncident.location.lng.toFixed(6)}
                      </span>
                    )}
                </p>
              </div>

              {/* AI Emergency Summary */}
              <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-900">
                    <Bot className="w-4 h-4" />
                    {t.command.aiSummaryTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleGenerateAiSummary()}
                    disabled={aiLoading}
                    className="text-xs font-semibold text-teal-800 hover:text-teal-950 underline cursor-pointer disabled:opacity-50"
                  >
                    {aiLoading ? t.command.generatingAiSummary : t.command.generateAiSummary}
                  </button>
                </div>
                <p className="text-xs text-slate-800 leading-relaxed">
                  {selectedIncident.aiSummary || t.command.generateAiSummary}
                </p>
              </div>

              {/* Linked Citizen Voice Notes & Translations */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <MessageSquareText className="w-4 h-4 text-teal-700" />
                    {t.command.citizenVoiceNotesTitle}
                  </span>
                  <button
                    type="button"
                    onClick={() => navigate('voice-notes')}
                    className="text-xs font-semibold text-teal-700 hover:text-teal-900 underline cursor-pointer"
                  >
                    {t.nav.voiceNotes}
                  </button>
                </div>
                {linkedVoiceNotes.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.command.noVoiceNotesForIncident}</p>
                ) : (
                  <div className="space-y-2 max-h-44 overflow-y-auto">
                    {linkedVoiceNotes.map((vn) => {
                      const translated = vn.translations[language] || vn.translations.en;
                      return (
                        <div
                          key={vn.id}
                          className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs space-y-1"
                        >
                          <p className="font-semibold text-slate-800">
                            {vn.senderName} ({t.languages[vn.originalLanguage]})
                          </p>
                          <p className="text-slate-700">{vn.originalTranscript}</p>
                          {translated && vn.originalLanguage !== language && (
                            <p className="text-teal-900 bg-teal-50 rounded px-2 py-1">
                              {translated}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Assign Rescue Team */}
              <div className="space-y-2 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-800">
                  <Truck className="w-3.5 h-3.5 inline mr-1.5" />
                  {t.command.assignTeamTitle}
                </label>
                <div className="flex gap-2">
                  <select
                    value={assignTeamId}
                    onChange={(e) => setAssignTeamId(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">{t.command.selectTeam}</option>
                    {teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>
                        {tm.id} — {tm.name} ({t.teamAvailability[tm.availability]})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!assignTeamId}
                    onClick={() => void assignTeamToRequest(selectedIncident.id, assignTeamId)}
                    className="px-3.5 py-2 rounded-lg bg-[#0B192C] hover:bg-[#132946] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    {t.command.assignTeamBtn}
                  </button>
                </div>
              </div>

              {/* Update Status */}
              <div className="space-y-2.5 pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-800">
                  {t.command.updateStatusTitle}
                </label>
                <select
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value as RequestStatus)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {t.status[st]}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder={t.command.statusNotePlaceholder}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="button"
                  onClick={() => {
                    void updateRequestStatus(selectedIncident.id, nextStatus, statusNote);
                    setStatusNote('');
                  }}
                  className="w-full py-2.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-semibold cursor-pointer"
                >
                  {t.command.updateStatusBtn}
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Confirm Delete Selected Demo SOS Modal */}
      {confirmDeleteDemoIds && confirmDeleteDemoIds.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  {t.command.confirmDeleteDemoTitle}
                </h2>
              </div>
              <button
                type="button"
                disabled={isDeletingDemo}
                onClick={() => setConfirmDeleteDemoIds(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-700">{t.command.confirmDeleteDemoBody}</p>

            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-slate-600">
                {t.command.confirmDeleteDemoHint}
              </p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 max-h-40 overflow-y-auto flex flex-wrap gap-1.5">
                {confirmDeleteDemoIds.map((id) => (
                  <span
                    key={id}
                    className="px-2.5 py-1 rounded-md bg-white border border-slate-300 font-mono text-xs font-bold text-slate-900"
                  >
                    {id}
                  </span>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeletingDemo}
                onClick={() => setConfirmDeleteDemoIds(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isDeletingDemo}
                onClick={() => void handleConfirmDeleteDemo()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {isDeletingDemo ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{t.track.confirmDeleteBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Rescue Operator Account Modal */}
      {showAddOperator && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">{t.auth.addOperatorTitle}</h2>
                <p className="text-xs text-slate-600 mt-1">{t.auth.addOperatorSubtitle}</p>
              </div>
              <button
                type="button"
                disabled={opSubmitting}
                onClick={() => setShowAddOperator(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleCreateOperator(e)} className="space-y-3.5">
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  {t.auth.fullNameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={opName}
                  onChange={(e) => setOpName(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  {t.auth.emailLabel}
                </label>
                <input
                  type="email"
                  required
                  value={opEmail}
                  onChange={(e) => setOpEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  {t.auth.usernameLabel}
                </label>
                <input
                  type="text"
                  required
                  value={opUsername}
                  onChange={(e) => setOpUsername(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-semibold text-slate-800">
                  {t.auth.passwordLabel}
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={opPassword}
                  onChange={(e) => setOpPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              {opError && (
                <p className="text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  {opError}
                </p>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  disabled={opSubmitting}
                  onClick={() => setShowAddOperator(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={opSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B192C] hover:bg-[#132946] text-white text-xs font-semibold cursor-pointer"
                >
                  {opSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{t.auth.createOperatorBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
