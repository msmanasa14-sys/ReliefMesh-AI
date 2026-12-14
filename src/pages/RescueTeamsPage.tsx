import React, { useEffect, useMemo, useState } from 'react';
import { Anchor, HeartPulse, MapPin, Plane, Plus, Truck, Users, Wrench } from 'lucide-react';
import { AvailabilityBadge } from '../components/StatusBadges';
import { useRelief } from '../context/ReliefContext';
import { EQUIPMENT_LABELS, SKILL_LABELS, hydrateTeamDefaults } from '../lib/criticalPriorityEngine';
import type { TeamAvailability, TeamCategory } from '../types';

const CATEGORIES: TeamCategory[] = [
  'Boat Rescue',
  'Medical',
  'Ground Support',
  'Helicopter Support',
];

const AVAILABILITIES: TeamAvailability[] = [
  'Available',
  'Deployed',
  'Standby',
  'Maintenance',
];

export function RescueTeamsPage() {
  const {
    t,
    teams,
    requests,
    refreshTeams,
    refreshRequests,
    assignTeamToRequest,
    updateTeamAvailability,
    addRescueTeam,
  } = useRelief();

  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TeamCategory>('ALL');
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | TeamAvailability>('ALL');
  const [pendingAssignments, setPendingAssignments] = useState<Record<string, string>>({});

  // Register New Rescue Team form
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamCategory, setNewTeamCategory] = useState<TeamCategory>('Boat Rescue');
  const [newTeamCity, setNewTeamCity] = useState('Bengaluru');
  const [newTeamZone, setNewTeamZone] = useState('Sector 2 · West Weir');
  const [newTeamPersonnel, setNewTeamPersonnel] = useState(5);
  const [isAddingTeam, setIsAddingTeam] = useState(false);

  useEffect(() => {
    void refreshTeams();
    void refreshRequests();
  }, [refreshTeams, refreshRequests]);

  const filteredTeams = useMemo(() => {
    return teams
      .map(hydrateTeamDefaults)
      .filter((tm) => {
        if (categoryFilter !== 'ALL' && tm.category !== categoryFilter) return false;
        if (availabilityFilter !== 'ALL' && tm.availability !== availabilityFilter) return false;
        return true;
      });
  }, [teams, categoryFilter, availabilityFilter]);

  const activeIncidents = useMemo(
    () => requests.filter((r) => r.status !== 'Rescued' && r.status !== 'Cancelled'),
    [requests]
  );

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim() || isAddingTeam) return;
    setIsAddingTeam(true);
    try {
      await addRescueTeam(newTeamName, newTeamCategory, newTeamZone, newTeamPersonnel, {
        city: newTeamCity.trim() || undefined,
      });
      setNewTeamName('');
    } finally {
      setIsAddingTeam(false);
    }
  };

  const CategoryIcon = ({ category }: { category: TeamCategory }) => {
    if (category === 'Boat Rescue') return <Anchor className="w-5 h-5 text-teal-700" />;
    if (category === 'Medical') return <HeartPulse className="w-5 h-5 text-red-600" />;
    if (category === 'Helicopter Support') return <Plane className="w-5 h-5 text-orange-600" />;
    return <Truck className="w-5 h-5 text-[#0B192C]" />;
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t.teams.title}</h1>
        <p className="text-sm sm:text-base text-slate-600">{t.teams.subtitle}</p>
      </div>

      {/* Register New Rescue Team Form */}
      <form
        onSubmit={(e) => void handleAddTeam(e)}
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
      >
        <h2 className="text-base font-bold text-slate-900">{t.teams.addTeamTitle}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            required
            value={newTeamName}
            onChange={(e) => setNewTeamName(e.target.value)}
            placeholder={t.teams.teamNamePlaceholder}
            className="sm:col-span-2 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <select
            value={newTeamCategory}
            onChange={(e) => setNewTeamCategory(e.target.value as TeamCategory)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {t.teamCategories[cat]}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={newTeamCity}
            onChange={(e) => setNewTeamCity(e.target.value)}
            placeholder="City (e.g. Bengaluru, Davangere)"
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <input
            type="text"
            value={newTeamZone}
            onChange={(e) => setNewTeamZone(e.target.value)}
            placeholder={t.teams.baseZonePlaceholder}
            className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
          <div className="flex gap-2">
            <input
              type="number"
              min={2}
              max={30}
              value={newTeamPersonnel}
              onChange={(e) => setNewTeamPersonnel(Math.max(2, Number(e.target.value) || 2))}
              aria-label={t.teams.personnel}
              className="w-20 rounded-xl border border-slate-300 px-3 py-2.5 text-sm font-mono text-slate-900"
            />
            <button
              type="submit"
              disabled={!newTeamName.trim() || isAddingTeam}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0B192C] hover:bg-[#132946] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.teams.addTeamBtn}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Category & Availability Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
              categoryFilter === 'ALL'
                ? 'bg-[#0B192C] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {t.teams.filterCategory}
          </button>
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-[#0B192C] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {t.teamCategories[cat]}
            </button>
          ))}
        </div>

        <select
          value={availabilityFilter}
          onChange={(e) => setAvailabilityFilter(e.target.value as 'ALL' | TeamAvailability)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-600"
        >
          <option value="ALL">{t.teams.filterAvailability}</option>
          {AVAILABILITIES.map((av) => (
            <option key={av} value={av}>
              {t.teamAvailability[av]}
            </option>
          ))}
        </select>
      </div>

      {/* Teams Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredTeams.map((team) => {
          const assignedReq = team.currentAssignmentId
            ? requests.find((r) => r.id === team.currentAssignmentId)
            : undefined;
          const selectedReqId = pendingAssignments[team.id] ?? team.currentAssignmentId ?? '';

          return (
            <div
              key={team.id}
              className="rounded-2xl border border-slate-200 bg-white p-6 flex flex-col justify-between gap-5"
            >
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-slate-100 shrink-0">
                      <CategoryIcon category={team.category} />
                    </div>
                    <div>
                      <p className="text-xs font-mono text-slate-500">
                        {team.id} · {t.teamCategories[team.category]}
                      </p>
                      <h2 className="text-lg font-bold text-slate-900 mt-0.5">{team.name}</h2>
                    </div>
                  </div>
                  <AvailabilityBadge availability={team.availability} />
                </div>

                <dl className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-xl border border-slate-200 p-3.5">
                  <div>
                    <dt className="text-slate-500">{t.teams.baseZone}</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">{team.baseZone}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">City &amp; Capacity</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5 inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-teal-700" />
                      <span>{team.city || 'Bengaluru'}</span>
                      <span className="font-mono text-slate-500">
                        ({team.activeMissionIds?.length ?? 0}/{team.maxConcurrentMissions ?? 1} active)
                      </span>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{t.teams.personnel}</dt>
                    <dd className="font-mono font-semibold text-slate-900 mt-0.5 inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {team.personnelCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Flooded Access</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {team.canCrossFloodedAccess ? 'Water/Airlift Capable' : 'Road / Shallow Access'}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500 flex items-center gap-1">
                      <Wrench className="w-3 h-3 text-slate-400" />
                      <span>Equipment &amp; Skills</span>
                    </dt>
                    <dd className="flex flex-wrap gap-1 mt-1">
                      {(team.equipment || []).map((eq) => (
                        <span
                          key={eq}
                          className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[11px] font-medium text-slate-700"
                        >
                          {EQUIPMENT_LABELS[eq] || eq}
                        </span>
                      ))}
                      {(team.skills || []).map((sk) => (
                        <span
                          key={sk}
                          className="px-2 py-0.5 rounded bg-teal-50 border border-teal-200 text-[11px] font-medium text-teal-800"
                        >
                          {SKILL_LABELS[sk] || sk}
                        </span>
                      ))}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">{t.teams.currentAssignment}</dt>
                    <dd className="font-semibold text-slate-900 mt-0.5">
                      {assignedReq
                        ? `${assignedReq.id} — ${assignedReq.citizenName} (${assignedReq.location.label})`
                        : t.teams.noneAssigned}
                    </dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-slate-500">{t.teams.operationalStatus}</dt>
                    <dd className="text-slate-700 mt-0.5">{team.operationalStatus}</dd>
                  </div>
                </dl>
              </div>

              {/* Interactive Controls */}
              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor={`avail-${team.id}`}
                    className="text-xs font-semibold text-slate-700 whitespace-nowrap"
                  >
                    {t.teams.updateAvailability}
                  </label>
                  <select
                    id={`avail-${team.id}`}
                    value={team.availability}
                    onChange={(e) =>
                      void updateTeamAvailability(team.id, e.target.value as TeamAvailability)
                    }
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {AVAILABILITIES.map((av) => (
                      <option key={av} value={av}>
                        {t.teamAvailability[av]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedReqId}
                    onChange={(e) =>
                      setPendingAssignments((prev) => ({ ...prev, [team.id]: e.target.value }))
                    }
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">{t.teams.selectIncident}</option>
                    {activeIncidents.map((inc) => (
                      <option key={inc.id} value={inc.id}>
                        {inc.id} — {inc.citizenName} ({t.urgency[inc.urgency]})
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!selectedReqId}
                    onClick={() => void assignTeamToRequest(selectedReqId, team.id)}
                    className="px-4 py-2 rounded-lg bg-[#0B192C] hover:bg-[#132946] disabled:opacity-40 text-white text-xs font-semibold cursor-pointer shrink-0"
                  >
                    {t.teams.confirmAssign}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
