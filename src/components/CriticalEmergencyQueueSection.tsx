import React, { useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  MapPin,
  RefreshCw,
  Settings2,
  ShieldAlert,
  SlidersHorizontal,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { CriticalAssignmentBadge } from './StatusBadges';
import { useRelief } from '../context/ReliefContext';
import { hydrateTeamDefaults } from '../lib/criticalPriorityEngine';
import type { CriticalQueueItem, PriorityEngineConfig } from '../types';

export function CriticalEmergencyQueueSection({
  onSelectIncident,
}: {
  onSelectIncident: (id: string) => void;
}) {
  const {
    criticalAssessment,
    teams,
    auditLogs,
    priorityConfig,
    reassessCriticalQueue,
    assignCriticalTeam,
    escalateCriticalRequest,
    updatePriorityConfig,
  } = useRelief();

  const [selectedTeamsByReq, setSelectedTeamsByReq] = useState<Record<string, string>>({});
  const [allowOverrideByReq, setAllowOverrideByReq] = useState<Record<string, boolean>>({});
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [isReassessing, setIsReassessing] = useState(false);

  // Escalation modal state
  const [escalateTarget, setEscalateTarget] = useState<CriticalQueueItem | null>(null);
  const [escalateReason, setEscalateReason] = useState('');

  // Audit history & rules config drawers
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [showConfigPanel, setShowConfigPanel] = useState(false);
  const [draftConfig, setDraftConfig] = useState<PriorityEngineConfig>(priorityConfig);
  const [savingConfig, setSavingConfig] = useState(false);

  const hydratedAvailableTeams = useMemo(
    () =>
      teams
        .map(hydrateTeamDefaults)
        .filter(
          (tm) =>
            tm.availability === 'Available' &&
            !tm.currentAssignmentId &&
            (tm.activeMissionIds?.length ?? 0) < (tm.maxConcurrentMissions ?? 1)
        ),
    [teams]
  );

  const items = criticalAssessment?.items ?? [];
  const unassignedAlerts = criticalAssessment?.unassignedAlerts ?? [];

  const handleReassess = async () => {
    if (isReassessing) return;
    setIsReassessing(true);
    try {
      await reassessCriticalQueue();
    } finally {
      setIsReassessing(false);
    }
  };

  const getChosenTeamId = (item: CriticalQueueItem): string => {
    const explicit = selectedTeamsByReq[item.request.id];
    if (explicit !== undefined) return explicit;
    if (item.recommendedTeam) return item.recommendedTeam.id;
    if (item.suitableAvailableTeams.length > 0) return item.suitableAvailableTeams[0].team.id;
    return '';
  };

  const handleDispatchAction = async (
    item: CriticalQueueItem,
    action: 'approve' | 'hold_approval' | 'reassign' | 'resolve_tie'
  ) => {
    const teamId = getChosenTeamId(item);
    if (!teamId || busyReqId) return;
    const teamObj = teams.find((tm) => tm.id === teamId);
    const overrideSuitability = Boolean(allowOverrideByReq[item.request.id]);
    setBusyReqId(item.request.id);
    try {
      await assignCriticalTeam({
        requestId: item.request.id,
        teamId,
        action,
        expectedRequestVersion: item.request.version,
        expectedTeamVersion: teamObj?.version,
        overrideSuitability,
      });
    } finally {
      setBusyReqId(null);
    }
  };

  const handleConfirmEscalate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!escalateTarget || busyReqId) return;
    setBusyReqId(escalateTarget.request.id);
    try {
      const ok = await escalateCriticalRequest(
        escalateTarget.request.id,
        escalateReason.trim() || undefined
      );
      if (ok) {
        setEscalateTarget(null);
        setEscalateReason('');
      }
    } finally {
      setBusyReqId(null);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (savingConfig) return;
    setSavingConfig(true);
    try {
      await updatePriorityConfig(draftConfig);
      setShowConfigPanel(false);
    } finally {
      setSavingConfig(false);
    }
  };

  return (
    <section
      aria-labelledby="critical-emergency-queue-heading"
      className="rounded-2xl border-2 border-red-200 bg-white overflow-hidden shadow-xs"
    >
      {/* Command Center Unassigned Critical Alert Banner */}
      {unassignedAlerts.length > 0 && (
        <div className="bg-red-700 text-white px-5 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
          <div className="flex items-start sm:items-center gap-2.5 text-xs sm:text-sm font-semibold">
            <AlertOctagon className="w-5 h-5 shrink-0 text-red-100" />
            <span>
              Command Alert: {unassignedAlerts.length} Critical SOS{' '}
              {unassignedAlerts.length === 1 ? 'request remains' : 'requests remain'} unassigned or
              require Incident Commander intervention ({unassignedAlerts.map((a) => `${a.requestId} · ${a.city}`).join(', ')}).
            </span>
          </div>
          <span className="text-[11px] font-mono bg-red-900/60 px-2.5 py-1 rounded border border-red-400/40 shrink-0">
            Active Human Oversight Required
          </span>
        </div>
      )}

      {/* Section Header */}
      <div className="p-5 sm:p-6 border-b border-slate-200 bg-red-50/40 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <h2
              id="critical-emergency-queue-heading"
              className="text-lg sm:text-xl font-bold text-slate-900 flex items-center gap-2"
            >
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0" />
              <span>Critical Emergency Queue</span>
            </h2>
            <span className="px-2.5 py-0.5 rounded-md bg-red-100 text-red-900 font-mono text-xs font-bold border border-red-200">
              {items.length} Active Critical
            </span>
            {(criticalAssessment?.equalPriorityTiesCount ?? 0) > 0 && (
              <span className="px-2.5 py-0.5 rounded-md bg-rose-100 text-rose-950 font-mono text-xs font-bold border border-rose-300">
                {criticalAssessment?.equalPriorityTiesCount} Equal-Priority Tie
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-slate-600">
            Deterministic comparison order: (1) Immediate life-threatening danger, (2) Rapidly
            worsening conditions, (3) Vulnerable people &amp; evacuation barrier, (4) Exposed people
            count, (5) Waiting time. Final dispatch requires authorized commander approval.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void handleReassess()}
            disabled={isReassessing}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-teal-700 ${isReassessing ? 'animate-spin' : ''}`} />
            <span>Reassess Queue</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDraftConfig(priorityConfig);
              setShowConfigPanel((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-slate-700" />
            <span>Priority Rules</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAuditModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0B192C] hover:bg-[#132946] text-white text-xs font-semibold cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>Audit Log ({auditLogs.length})</span>
          </button>
        </div>
      </div>

      {/* Collapsible Configurable Rules Panel */}
      {showConfigPanel && (
        <form
          onSubmit={(e) => void handleSaveConfig(e)}
          className="p-5 bg-slate-50 border-b border-slate-200 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Settings2 className="w-4 h-4 text-teal-700" />
              <span>Configurable Critical Prioritization &amp; Team Matching Rules</span>
            </h3>
            <button
              type="button"
              onClick={() => setShowConfigPanel(false)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-semibold text-slate-700 block">
                Simultaneous Tie Window (sec)
              </span>
              <input
                type="number"
                min={0}
                max={3600}
                value={draftConfig.simultaneousTieWindowSeconds}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    simultaneousTieWindowSeconds: Math.max(0, Number(e.target.value) || 0),
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
              />
            </label>

            <label className="space-y-1">
              <span className="font-semibold text-slate-700 block">
                Auto-Escalation Wait (min)
              </span>
              <input
                type="number"
                min={1}
                max={240}
                value={draftConfig.escalationWaitThresholdMinutes}
                onChange={(e) =>
                  setDraftConfig((prev) => ({
                    ...prev,
                    escalationWaitThresholdMinutes: Math.max(1, Number(e.target.value) || 20),
                  }))
                }
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-slate-900"
              />
            </label>

            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draftConfig.requireCityMatch}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, requireCityMatch: e.target.checked }))
                }
                className="w-4 h-4 text-teal-600 rounded"
              />
              <span className="font-semibold text-slate-800">Enforce City &amp; Area Match</span>
            </label>

            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draftConfig.enforceEquipmentMatch}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, enforceEquipmentMatch: e.target.checked }))
                }
                className="w-4 h-4 text-teal-600 rounded"
              />
              <span className="font-semibold text-slate-800">Enforce Equipment Check</span>
            </label>

            <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draftConfig.enforceSkillMatch}
                onChange={(e) =>
                  setDraftConfig((prev) => ({ ...prev, enforceSkillMatch: e.target.checked }))
                }
                className="w-4 h-4 text-teal-600 rounded"
              />
              <span className="font-semibold text-slate-800">Enforce Skill Check</span>
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={savingConfig}
              className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
            >
              {savingConfig ? 'Saving...' : 'Save & Reassess Queue'}
            </button>
          </div>
        </form>
      )}

      {/* Critical Queue Cards / Rows */}
      {items.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-500">
          No active Critical emergency requests in the queue.
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {items.map((item) => {
            const req = item.request;
            const isDispatched =
              item.assignmentStatus === 'Critical - Team Dispatched' ||
              item.assignmentStatus === 'Critical - Rescue In Progress';
            const overrideEnabled = Boolean(allowOverrideByReq[req.id]);
            const teamOptions = overrideEnabled
              ? hydratedAvailableTeams
              : item.suitableAvailableTeams.map((c) => c.team);
            const selectedTeamId = getChosenTeamId(item);
            const isBusy = busyReqId === req.id;

            return (
              <div
                key={req.id}
                className={`p-5 sm:p-6 space-y-4 ${
                  item.equalPriorityTie
                    ? 'bg-rose-50/40'
                    : item.assignmentStatus === 'Critical - Escalated'
                      ? 'bg-amber-50/30'
                      : 'bg-white'
                }`}
              >
                {/* Row Top Header: Priority Rank, SOS ID, City, Assignment Status */}
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-[#0B192C] text-white font-mono text-xs font-bold">
                      Priority #{item.priorityRank}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSelectIncident(req.id)}
                      className="font-mono text-base font-bold text-slate-900 hover:text-teal-700 underline decoration-slate-300 cursor-pointer"
                    >
                      {req.id}
                    </button>
                    <span className="px-2 py-0.5 rounded bg-red-100 text-red-900 border border-red-200 text-xs font-bold">
                      Critical
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200 text-xs font-semibold">
                      {item.factors.city}
                    </span>
                    {item.equalPriorityTie && (
                      <span className="px-2 py-0.5 rounded bg-rose-700 text-white text-xs font-bold">
                        Equal-Priority Tie (with {item.tiePeerIds.join(', ')})
                      </span>
                    )}
                  </div>

                  <CriticalAssignmentBadge status={item.assignmentStatus} />
                </div>

                {/* Main Details Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs sm:text-sm">
                  {/* Left: Emergency Description, Reason for Priority, People, Vulnerabilities, Location, Wait */}
                  <div className="lg:col-span-7 space-y-2.5">
                    <div>
                      <span className="text-[11px] uppercase tracking-wide font-bold text-slate-500 block">
                        Emergency Description ({req.citizenName})
                      </span>
                      <p className="text-slate-900 font-medium leading-relaxed mt-0.5">
                        {req.description}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <span className="text-[11px] uppercase tracking-wide font-bold text-slate-600 block">
                        Reason for Priority
                      </span>
                      <p className="text-xs font-medium text-slate-900 mt-0.5">
                        {item.reasonForPriority}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div className="flex items-start gap-2">
                        <Users className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-slate-500 block">People at Risk &amp; Waiting Time</span>
                          <span className="font-bold text-slate-900">
                            {item.factors.peopleCount} people ·{' '}
                            <Clock className="w-3.5 h-3.5 inline text-slate-500 mr-0.5" />
                            Waiting {item.factors.waitingLabel}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-start gap-2">
                        <MapPin className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                        <div>
                          <span className="text-slate-500 block">
                            {typeof req.location.lat === 'number' &&
                            typeof req.location.lng === 'number'
                              ? 'GPS / Map Location'
                              : 'Manual Location'}
                          </span>
                          <span className="font-semibold text-slate-900 block">
                            {req.location.address || req.location.label}
                          </span>
                          {typeof req.location.lat === 'number' &&
                            typeof req.location.lng === 'number' && (
                              <span className="font-mono text-[11px] text-teal-800">
                                {req.location.lat.toFixed(5)}, {req.location.lng.toFixed(5)}
                              </span>
                            )}
                        </div>
                      </div>
                    </div>

                    {/* Vulnerability & Evacuation Indicators */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                      <span className="text-[11px] font-bold text-slate-500 mr-1">
                        Vulnerability Indicators:
                      </span>
                      {item.factors.vulnerabilityIndicators.length === 0 &&
                      item.factors.canEvacuateIndependently ? (
                        <span className="text-xs text-slate-600">None flagged</span>
                      ) : (
                        <>
                          {item.factors.vulnerabilityIndicators.map((ind) => (
                            <span
                              key={ind}
                              className="px-2 py-0.5 rounded bg-orange-50 border border-orange-200 text-orange-900 text-[11px] font-semibold"
                            >
                              {ind}
                            </span>
                          ))}
                          {!item.factors.canEvacuateIndependently && (
                            <span className="px-2 py-0.5 rounded bg-red-50 border border-red-200 text-red-900 text-[11px] font-semibold">
                              Unable to Evacuate Independently
                            </span>
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Recommended Rescue Team & Incident Commander Actions */}
                  <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                    <div>
                      <span className="text-[11px] uppercase tracking-wide font-bold text-slate-500 flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-teal-700" />
                        <span>
                          {isDispatched ? 'Assigned Rescue Team' : 'Recommended Rescue Team'}
                        </span>
                      </span>

                      {item.recommendedTeam ? (
                        <div className="mt-1.5 rounded-lg border border-teal-200 bg-white p-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900 text-xs sm:text-sm">
                              {item.recommendedTeam.id} — {item.recommendedTeam.name}
                            </span>
                            {item.recommendedTeamDistanceKm !== null && (
                              <span className="font-mono text-[11px] font-semibold text-teal-800">
                                {item.recommendedTeamDistanceKm.toFixed(1)} km
                              </span>
                            )}
                          </div>
                          {item.recommendedTeamReason && (
                            <p className="text-[11px] text-slate-600 mt-1">
                              {item.recommendedTeamReason}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="mt-1.5 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-950 space-y-1">
                          <p className="font-bold">
                            {item.equalPriorityTie
                              ? 'Equal-Priority Tie — Incident Commander Selection Required'
                              : 'No Suitable Available Team Matched'}
                          </p>
                          {item.rejectedTeams.slice(0, 3).map((rej) => (
                            <p key={rej.teamId} className="text-[11px] text-red-900">
                              <span className="font-mono font-semibold">{rej.teamId}</span>:{' '}
                              {rej.reasons[0]}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Authorized Administrator Controls */}
                    <div className="space-y-2 pt-1 border-t border-slate-200">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor={`crit-team-${req.id}`}
                          className="text-[11px] font-bold text-slate-700"
                        >
                          {isDispatched ? 'Reassign Available Team' : 'Select Rescue Team'}
                        </label>
                        {hydratedAvailableTeams.length > item.suitableAvailableTeams.length && (
                          <label className="inline-flex items-center gap-1 text-[11px] text-slate-600 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={overrideEnabled}
                              onChange={(e) =>
                                setAllowOverrideByReq((prev) => ({
                                  ...prev,
                                  [req.id]: e.target.checked,
                                }))
                              }
                              className="w-3.5 h-3.5 rounded text-teal-600"
                            />
                            <span>Show all available units</span>
                          </label>
                        )}
                      </div>

                      <select
                        id={`crit-team-${req.id}`}
                        value={selectedTeamId}
                        onChange={(e) =>
                          setSelectedTeamsByReq((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        disabled={isBusy}
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                      >
                        <option value="">
                          {teamOptions.length === 0
                            ? 'No available teams eligible'
                            : 'Select available rescue team...'}
                        </option>
                        {teamOptions.map((tm) => {
                          const candidateInfo = item.suitableAvailableTeams.find(
                            (c) => c.team.id === tm.id
                          );
                          return (
                            <option key={tm.id} value={tm.id}>
                              {tm.id} — {tm.name} ({tm.city || 'Bengaluru'}
                              {candidateInfo?.distanceKm !== null && candidateInfo?.distanceKm !== undefined
                                ? `, ${candidateInfo.distanceKm.toFixed(1)} km`
                                : ''}
                              )
                            </option>
                          );
                        })}
                      </select>

                      <div className="flex flex-wrap gap-2">
                        {!isDispatched ? (
                          <>
                            <button
                              type="button"
                              disabled={!selectedTeamId || isBusy}
                              onClick={() =>
                                void handleDispatchAction(
                                  item,
                                  item.equalPriorityTie ? 'resolve_tie' : 'approve'
                                )
                              }
                              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-[#0B192C] hover:bg-[#132946] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                {item.equalPriorityTie
                                  ? 'Resolve Tie & Dispatch'
                                  : 'Approve Dispatch'}
                              </span>
                            </button>

                            {item.recommendedTeam &&
                              item.assignmentStatus !== 'Critical - Awaiting Admin Approval' && (
                                <button
                                  type="button"
                                  disabled={!selectedTeamId || isBusy}
                                  onClick={() => void handleDispatchAction(item, 'hold_approval')}
                                  className="px-2.5 py-2 rounded-lg border border-amber-300 bg-amber-50 hover:bg-amber-100 disabled:opacity-40 text-amber-950 text-xs font-semibold cursor-pointer"
                                >
                                  Hold Approval
                                </button>
                              )}
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={!selectedTeamId || selectedTeamId === req.assignedTeamId || isBusy}
                            onClick={() => void handleDispatchAction(item, 'reassign')}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
                          >
                            <Truck className="w-3.5 h-3.5" />
                            <span>Change Assigned Team</span>
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setEscalateTarget(item);
                            setEscalateReason(
                              item.equalPriorityTie
                                ? `Equal-priority tie requiring Incident Commander decision (${req.id} vs ${item.tiePeerIds.join(', ')})`
                                : ''
                            );
                          }}
                          className="inline-flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-900 text-xs font-semibold cursor-pointer"
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          <span>Escalate</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Escalation Reason Modal */}
      {escalateTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Escalate Critical SOS {escalateTarget.request.id}
                </h3>
                <p className="text-xs text-slate-600 mt-1">
                  Marks this incident as <span className="font-bold">Critical - Escalated</span>{' '}
                  for Incident Commander oversight and records the decision in the audit log.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEscalateTarget(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleConfirmEscalate(e)} className="space-y-3">
              <textarea
                rows={3}
                value={escalateReason}
                onChange={(e) => setEscalateReason(e.target.value)}
                placeholder="Reason for Incident Commander escalation (e.g., specialist resource conflict, tie-break, rapid deterioration)..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-600"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEscalateTarget(null)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-700 hover:bg-rose-800 text-white text-xs font-semibold cursor-pointer"
                >
                  Confirm Escalation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Decision Audit History Modal */}
      {showAuditModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <History className="w-5 h-5 text-teal-700" />
                  <span>Critical Dispatch &amp; Prioritization Audit History</span>
                </h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Full immutable trail of submissions, priority assessments, approvals, team
                  releases, escalations, and blocked concurrency conflicts.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-200 border border-slate-200 rounded-xl">
              {auditLogs.length === 0 ? (
                <p className="p-6 text-center text-xs text-slate-500">No audit entries yet.</p>
              ) : (
                auditLogs.map((entry) => (
                  <div key={entry.id} className="p-3.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded font-mono font-bold text-[11px] ${
                            entry.action === 'CONCURRENCY_CONFLICT'
                              ? 'bg-red-100 text-red-900'
                              : entry.action === 'CRITICAL_ESCALATED'
                                ? 'bg-rose-100 text-rose-900'
                                : entry.action === 'DISPATCH_APPROVED' || entry.action === 'TIE_RESOLVED'
                                  ? 'bg-emerald-100 text-emerald-900'
                                  : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {entry.action}
                        </span>
                        {entry.requestId && (
                          <span className="font-mono font-bold text-slate-900">
                            {entry.requestId}
                          </span>
                        )}
                        {entry.teamId && (
                          <span className="font-mono text-teal-800 font-semibold">
                            → {entry.teamId}
                          </span>
                        )}
                      </div>
                      <span className="font-mono text-[11px] text-slate-500">
                        {new Date(entry.timestamp).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-slate-700">{entry.details}</p>
                    <p className="text-[11px] text-slate-500">
                      Actor: {entry.actorName} ({entry.actorRole})
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
