import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArchiveRestore,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  Phone,
  Search,
  ShieldCheck,
  Trash2,
  Truck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { StatusBadge, UrgencyBadge } from '../components/StatusBadges';
import { useRelief, type TrackedSosResult } from '../context/ReliefContext';
import type { RequestStatus, SOSRequest } from '../types';

const PROGRESS_STEPS: RequestStatus[] = [
  'Pending',
  'Verified',
  'Assigned',
  'Rescue In Progress',
  'Rescued',
];

export function TrackRequestPage() {
  const {
    t,
    requests,
    deletedRequests,
    citizenReceipts,
    teams,
    selectedTrackingId,
    setSelectedTrackingId,
    isLoadingRequests,
    refreshRequests,
    trackCitizenRequest,
    deleteSelectedRequests,
    restoreRequests,
    navigate,
  } = useRelief();

  const [query, setQuery] = useState(selectedTrackingId || '');
  const [phoneVerify, setPhoneVerify] = useState('');
  const [searchedRecord, setSearchedRecord] = useState<SOSRequest | null>(null);
  const [searchedTeam, setSearchedTeam] = useState<TrackedSosResult['assignedTeam']>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);
  const [isSearchingDb, setIsSearchingDb] = useState(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [pendingDeleteIds, setPendingDeleteIds] = useState<string[] | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [restoringIds, setRestoringIds] = useState<string[]>([]);
  const [showDeletedSection, setShowDeletedSection] = useState(false);

  // Sync saved device SOS requests on page open (anonymous, no login required)
  useEffect(() => {
    void refreshRequests();
  }, [refreshRequests]);

  useEffect(() => {
    if (selectedTrackingId) {
      setQuery(selectedTrackingId);
      setSearchError(null);
    }
  }, [selectedTrackingId]);

  const savedReceiptIds = new Set(citizenReceipts.map((r) => r.id));

  // Prune selected IDs that are no longer in saved active requests
  useEffect(() => {
    const validIds = new Set(requests.map((r) => r.id));
    setSelectedIds((prev) => prev.filter((id) => validIds.has(id)));
  }, [requests]);

  const effectiveTrackingId = query.trim() || requests[0]?.id || '';
  const trimmedQuery = effectiveTrackingId.toLowerCase();

  const matched =
    (trimmedQuery
      ? requests.find((r) => r.id.toLowerCase() === trimmedQuery) ??
        (searchedRecord && searchedRecord.id.toLowerCase() === trimmedQuery ? searchedRecord : null)
      : null) ?? null;

  const assignedTeam =
    matched && searchedRecord?.id === matched.id && searchedTeam
      ? searchedTeam
      : matched?.assignedTeamId
        ? teams.find((tm) => tm.id === matched.assignedTeamId)
        : undefined;

  const activeStepIndex = matched ? PROGRESS_STEPS.indexOf(matched.status) : -1;
  const allSelected = requests.length > 0 && selectedIds.length === requests.length;

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(requests.map((r) => r.id));
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim().toUpperCase();
    setSelectedTrackingId(cleaned);
    setSearchError(null);

    if (!cleaned) {
      setSearchedRecord(null);
      setSearchedTeam(null);
      setHasSearched(false);
      return;
    }

    setHasSearched(true);
    setIsSearchingDb(true);
    try {
      const result = await trackCitizenRequest(cleaned, phoneVerify);
      if (result.request) {
        setSearchedRecord(result.request);
        setSearchedTeam(result.assignedTeam ?? null);
        setSearchError(null);
      } else {
        setSearchedRecord(null);
        setSearchedTeam(null);
        if (result.status === 403) {
          setSearchError(t.track.verificationError);
        } else if (result.status === 429) {
          setSearchError(result.error || 'Too many verification attempts. Please wait.');
        } else {
          setSearchError(result.error || t.track.notFoundBody);
        }
      }
    } finally {
      setIsSearchingDb(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDeleteIds || pendingDeleteIds.length === 0 || isDeleting) return;
    setIsDeleting(true);
    try {
      const deleted = await deleteSelectedRequests(pendingDeleteIds);
      const deletedSet = new Set(deleted);
      setSelectedIds((prev) => prev.filter((id) => !deletedSet.has(id)));
      if (searchedRecord && deletedSet.has(searchedRecord.id)) {
        setSearchedRecord(null);
        setSearchedTeam(null);
      }
      if (deletedSet.has(query.trim())) {
        setQuery('');
      }
      setPendingDeleteIds(null);
    } catch {
      setPendingDeleteIds(null);
    } finally {
      setIsDeleting(false);
    }
  };

  const handleRestore = async (ids: string[]) => {
    if (ids.length === 0) return;
    setRestoringIds((prev) => [...prev, ...ids]);
    try {
      const restored = await restoreRequests(ids);
      if (restored[0]) {
        setQuery(restored[0]);
      }
    } finally {
      setRestoringIds((prev) => prev.filter((id) => !ids.includes(id)));
    }
  };

  const isMatchedSavedOnDevice = matched !== null && savedReceiptIds.has(matched.id);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header + Anonymous Device Status */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.track.title}</h1>
          <p className="text-sm sm:text-base text-slate-600">{t.track.subtitle}</p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 flex items-center gap-3 shrink-0">
          <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
          <div className="text-xs">
            <span className="block text-slate-500 font-medium">{t.track.signedInCitizenLabel}</span>
            <p className="mt-0.5 font-bold text-slate-900">{t.track.switchCitizenLabel}</p>
          </div>
        </div>
      </div>

      {/* Verified Lookup Form: SOS ID + Phone Number (or saved device token) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-3">
        <form onSubmit={(e) => void handleSearch(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5">
            <label htmlFor="track-id-input" className="block text-xs font-semibold text-slate-700 mb-1">
              {t.track.requestIdLabel} *
            </label>
            <input
              id="track-id-input"
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setHasSearched(false);
                setSearchError(null);
                if (
                  searchedRecord &&
                  searchedRecord.id.toLowerCase() !== e.target.value.trim().toLowerCase()
                ) {
                  setSearchedRecord(null);
                  setSearchedTeam(null);
                }
              }}
              placeholder={t.track.inputPlaceholder}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-sm sm:text-base font-mono text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="md:col-span-4">
            <label htmlFor="track-phone-input" className="block text-xs font-semibold text-slate-700 mb-1">
              {t.track.phoneVerifyLabel}
            </label>
            <div className="relative">
              <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="track-phone-input"
                type="tel"
                value={phoneVerify}
                onChange={(e) => {
                  setPhoneVerify(e.target.value);
                  setSearchError(null);
                }}
                placeholder={t.track.phoneVerifyPlaceholder}
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-3 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="md:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={isSearchingDb}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#0B192C] hover:bg-[#132946] disabled:opacity-60 text-white font-semibold text-sm cursor-pointer min-h-[46px]"
            >
              {isSearchingDb ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Search className="w-4 h-4" />
              )}
              <span>{t.track.searchBtn}</span>
            </button>
          </div>
        </form>
        <p className="text-xs text-slate-500">{t.track.phoneVerifyHint}</p>
        {searchError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs sm:text-sm font-medium text-red-800">
            {searchError}
          </div>
        )}
      </div>

      {/* Saved SOS Requests on This Device (Recoverable without Login) */}
      <section className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t.track.myRequestsTitle}</h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">{t.track.myRequestsSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {requests.length > 0 && (
              <>
                <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={allSelected}
                    onChange={toggleSelectAll}
                    className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600 cursor-pointer"
                  />
                  <span>{t.track.selectAllLabel}</span>
                </label>

                <span className="text-xs font-mono font-semibold text-slate-700 px-2.5 py-2 rounded-lg bg-slate-100">
                  {selectedIds.length} {t.track.selectedCountLabel}
                </span>

                <button
                  type="button"
                  disabled={selectedIds.length === 0 || isDeleting}
                  onClick={() => setPendingDeleteIds(selectedIds)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold cursor-pointer disabled:cursor-not-allowed transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.track.deleteSelectedBtn}</span>
                </button>
              </>
            )}

            {citizenReceipts.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setShowDeletedSection((prev) => !prev);
                  void refreshRequests();
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                  showDeletedSection
                    ? 'border-teal-600 bg-teal-50 text-teal-900'
                    : 'border-slate-300 bg-white hover:bg-slate-50 text-slate-700'
                }`}
              >
                <ArchiveRestore className="w-3.5 h-3.5" />
                <span>
                  {t.track.deletedSectionBtn} ({deletedRequests.length})
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Recently Deleted / Recoverable Section */}
        {showDeletedSection && (
          <div className="bg-amber-50/60 border-b border-amber-200 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-amber-950 flex items-center gap-2">
                <ArchiveRestore className="w-4 h-4 text-amber-700" />
                <span>{t.track.deletedSectionTitle}</span>
              </h3>
              {deletedRequests.length > 1 && (
                <button
                  type="button"
                  onClick={() => void handleRestore(deletedRequests.map((r) => r.id))}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold cursor-pointer"
                >
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  <span>{t.track.restoreAllBtn}</span>
                </button>
              )}
            </div>

            {deletedRequests.length === 0 ? (
              <p className="text-xs text-slate-600">{t.track.deletedEmpty}</p>
            ) : (
              <div className="divide-y divide-amber-200/70 rounded-xl border border-amber-200 bg-white overflow-hidden">
                {deletedRequests.map((delReq) => {
                  const busy = restoringIds.includes(delReq.id);
                  return (
                    <div
                      key={delReq.id}
                      className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-900">
                            {delReq.id}
                          </span>
                          <span className="text-xs font-semibold text-slate-800">
                            {delReq.citizenName}
                          </span>
                          <UrgencyBadge urgency={delReq.urgency} />
                        </div>
                        <p className="text-xs text-slate-600 truncate">
                          {delReq.location.address || delReq.location.label}
                        </p>
                        {delReq.deletedAt && (
                          <p className="text-[11px] text-slate-500 font-mono">
                            {t.track.deletedAtLabel}: {new Date(delReq.deletedAt).toLocaleString()}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRestore([delReq.id])}
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer shrink-0"
                      >
                        {busy ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <ArchiveRestore className="w-3.5 h-3.5" />
                        )}
                        <span>{t.track.restoreBtn}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {isLoadingRequests && requests.length === 0 ? (
          <div className="p-8 flex items-center justify-center gap-3 text-sm text-slate-600">
            <Loader2 className="w-5 h-5 animate-spin text-teal-700" />
            <span>{t.common.loading}</span>
          </div>
        ) : requests.length === 0 ? (
          <div className="p-8 text-center space-y-4">
            <p className="text-base font-semibold text-slate-800">{t.track.emptyDatabaseMessage}</p>
            <button
              type="button"
              onClick={() => navigate('sos')}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm cursor-pointer"
            >
              <AlertCircle className="w-4 h-4" />
              <span>{t.home.ctaEmergency}</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {requests.map((req) => {
              const isChecked = selectedIds.includes(req.id);
              const isActiveDetail = matched?.id === req.id;
              return (
                <div
                  key={req.id}
                  className={`p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                    isActiveDetail ? 'bg-teal-50/50' : 'hover:bg-slate-50/70'
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0 flex-1">
                    <input
                      type="checkbox"
                      aria-label={`Select ${req.id}`}
                      checked={isChecked}
                      onChange={() => toggleSelectOne(req.id)}
                      className="mt-1 w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-600 cursor-pointer shrink-0"
                    />
                    <div
                      onClick={() => {
                        setQuery(req.id);
                        setSelectedTrackingId(req.id);
                        setSearchedRecord(req);
                        setSearchError(null);
                      }}
                      className="min-w-0 flex-1 cursor-pointer space-y-1"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-sm font-bold text-slate-900">{req.id}</span>
                        <UrgencyBadge urgency={req.urgency} />
                        <StatusBadge status={req.status} />
                        <span className="text-[11px] font-medium text-teal-700">
                          {t.track.deviceSavedBadge}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-800">
                        {req.citizenName} ·{' '}
                        <span className="font-mono text-xs text-slate-600">
                          {req.peopleCount} {t.common.people}
                        </span>
                      </p>
                      <p className="text-xs text-slate-600 flex items-center gap-1.5 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{req.location.address || req.location.label}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pl-7 sm:pl-0 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setQuery(req.id);
                        setSelectedTrackingId(req.id);
                        setSearchedRecord(req);
                        setSearchError(null);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        isActiveDetail
                          ? 'border-teal-600 bg-teal-600 text-white'
                          : 'border-slate-300 bg-white hover:bg-slate-100 text-slate-800'
                      }`}
                    >
                      {t.track.inspectBtn}
                    </button>
                    <button
                      type="button"
                      aria-label={`${t.track.deleteSingleBtn} ${req.id}`}
                      onClick={() => setPendingDeleteIds([req.id])}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{t.track.deleteSingleBtn}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Detailed Status & Timeline Panel */}
      {hasSearched && query.trim() && !matched && !searchError ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-2">
          <h2 className="text-lg font-bold text-slate-900">{t.track.notFoundTitle}</h2>
          <p className="text-sm text-slate-600">{t.track.notFoundBody}</p>
        </div>
      ) : matched ? (
        <div className="space-y-6">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs text-slate-500">
                  {t.common.userRecordTag} · {t.track.requestIdLabel}
                </p>
                <h2 className="text-2xl font-mono font-bold text-slate-900 mt-0.5">
                  {matched.id}
                </h2>
                {!isMatchedSavedOnDevice && (
                  <p className="text-xs font-medium text-teal-800 mt-1">
                    {t.track.otherOwnerReadonly}
                  </p>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <UrgencyBadge urgency={matched.urgency} />
                <StatusBadge status={matched.status} />
                {isMatchedSavedOnDevice && (
                  <button
                    type="button"
                    onClick={() => setPendingDeleteIds([matched.id])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{t.track.deleteSingleBtn}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-teal-200 bg-teal-50/70 p-4 text-sm text-slate-900">
              <p className="font-semibold text-teal-950">{t.status[matched.status]}</p>
              <p className="text-slate-700 mt-1">{t.statusExplanations[matched.status]}</p>
            </div>

            {matched.status === 'Cancelled' ? (
              <div className="rounded-xl border border-slate-300 bg-slate-100 p-4 flex items-center gap-3 text-sm text-slate-800">
                <XCircle className="w-5 h-5 text-slate-600 shrink-0" />
                <span>{t.statusExplanations.Cancelled}</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                {PROGRESS_STEPS.map((step, idx) => {
                  const completed = activeStepIndex >= idx;
                  const current = activeStepIndex === idx;
                  const StepIcon =
                    idx === 0
                      ? Clock
                      : idx === 1
                        ? ShieldCheck
                        : idx === 2 || idx === 3
                          ? Truck
                          : CheckCircle2;
                  return (
                    <div
                      key={step}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        current
                          ? 'border-teal-600 bg-teal-50 text-teal-950'
                          : completed
                            ? 'border-emerald-200 bg-emerald-50/60 text-emerald-950'
                            : 'border-slate-200 bg-slate-50 text-slate-400'
                      }`}
                    >
                      <StepIcon className="w-4 h-4 mb-1.5" />
                      <p className="text-xs font-semibold leading-snug">{t.status[step]}</p>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-100 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Truck className="w-3.5 h-3.5" />
                  <span>{t.track.assignedTeamLabel}</span>
                </p>
                <p className="font-semibold text-slate-900">
                  {assignedTeam
                    ? `${assignedTeam.id} · ${assignedTeam.name}`
                    : t.track.unassignedTeam}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  <span>{t.track.peopleAffectedLabel}</span>
                </p>
                <p className="font-mono font-semibold text-slate-900">
                  {matched.peopleCount} {t.common.people}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{t.track.locationLabel}</span>
                </p>
                <p className="font-semibold text-slate-900">
                  {matched.location.address || matched.location.label}
                </p>
                {typeof matched.location.lat === 'number' &&
                  typeof matched.location.lng === 'number' && (
                    <p className="text-xs font-mono tabular-nums text-slate-500">
                      {matched.location.lat.toFixed(5)}, {matched.location.lng.toFixed(5)}
                    </p>
                  )}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-900">{t.track.timelineTitle}</h3>
            <div className="space-y-4">
              {[...matched.timeline].reverse().map((entry, idx) => (
                <div
                  key={idx}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 last:border-b-0 last:pb-0"
                >
                  <div className="space-y-1">
                    <StatusBadge status={entry.status} />
                    <p className="text-sm text-slate-800">{entry.note}</p>
                  </div>
                  <span className="text-xs font-mono text-slate-500 shrink-0">
                    {new Date(entry.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      {/* Accessible Confirmation Modal (never uses window.confirm) */}
      {pendingDeleteIds && pendingDeleteIds.length > 0 && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-delete-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-red-50 text-red-600 shrink-0">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <h2 id="confirm-delete-title" className="text-lg font-bold text-slate-900">
                  {t.track.confirmDeleteTitle}
                </h2>
              </div>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDeleteIds(null)}
                aria-label={t.common.close}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-slate-700">{t.track.confirmDeleteBody}</p>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 max-h-40 overflow-y-auto flex flex-wrap gap-1.5">
              {pendingDeleteIds.map((id) => (
                <span
                  key={id}
                  className="px-2.5 py-1 rounded-md bg-white border border-slate-300 font-mono text-xs font-bold text-slate-900"
                >
                  {id}
                </span>
              ))}
            </div>

            <p className="text-xs text-slate-600">{t.track.confirmDeleteHint}</p>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => setPendingDeleteIds(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
              >
                {t.common.cancel}
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={() => void handleConfirmDelete()}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
              >
                {isDeleting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>{isDeleting ? t.track.deletingLabel : t.track.confirmDeleteBtn}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
