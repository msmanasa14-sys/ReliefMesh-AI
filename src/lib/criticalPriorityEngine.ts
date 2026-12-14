import type {
  CriticalAssessment,
  CriticalAssignmentStatus,
  CriticalQueueAssessment,
  CriticalQueueItem,
  EvaluatedCriticalFactors,
  PriorityEngineConfig,
  RescueTeam,
  SOSRequest,
  TeamCategory,
  TeamMatchCandidate,
  TeamMatchRejection,
  WorseningSpeed,
} from '../types';

/**
 * Explicit, documented, and configurable rule parameters for the
 * ReliefMesh AI Critical Emergency Prioritization & Team Matching Engine.
 *
 * IMPORTANT SAFETY GUARANTEES:
 * - Deterministic rule-based evaluation only (never delegates life-or-death decisions to AI).
 * - Never automatically downgrades any Critical request.
 * - Never ignores a Critical request when rescue teams are unavailable.
 * - Never assigns unavailable teams or exceeds safe concurrent mission capacity.
 * - Escalates equal-priority ties to the authorized Human Incident Commander.
 */
export const DEFAULT_PRIORITY_CONFIG: PriorityEngineConfig = {
  simultaneousTieWindowSeconds: 120,
  escalationWaitThresholdMinutes: 20,
  defaultMaxTravelKmByCategory: {
    'Boat Rescue': 35,
    Medical: 35,
    'Ground Support': 35,
    'Helicopter Support': 150,
  },
  requireCityMatch: true,
  enforceEquipmentMatch: true,
  enforceSkillMatch: true,
};

interface CityProfile {
  name: string;
  lat: number;
  lng: number;
  aliases: string[];
}

const CITY_PROFILES: CityProfile[] = [
  {
    name: 'Bengaluru',
    lat: 12.9716,
    lng: 77.5946,
    aliases: [
      'bengaluru',
      'bangalore',
      'indiranagar',
      'jayanagar',
      'kaveri nagar',
      'kr circle',
      'north weir',
      'central pier',
      'south weir',
      'east depot',
      'north ridge',
      'district hospital',
      'relief hub',
      'south staging',
      'regional airfield',
      'sector 1',
      'sector 2',
      'sector 3',
      'sector 4',
      'sector 5',
    ],
  },
  {
    name: 'Davangere',
    lat: 14.4644,
    lng: 75.9218,
    aliases: [
      'davangere',
      'davanagere',
      'harihar',
      'tungabhadra',
      'vidyanagar davangere',
      'pj extension',
      'kb extension',
      'mcc block',
      'kunduwada',
      'shamnur',
    ],
  },
  {
    name: 'Mysuru',
    lat: 12.2958,
    lng: 76.6394,
    aliases: ['mysuru', 'mysore'],
  },
  {
    name: 'Hubballi',
    lat: 15.3647,
    lng: 75.124,
    aliases: ['hubballi', 'hubli', 'dharwad'],
  },
  {
    name: 'Mangaluru',
    lat: 12.9141,
    lng: 74.856,
    aliases: ['mangaluru', 'mangalore'],
  },
];

export const EQUIPMENT_LABELS: Record<string, string> = {
  inflatable_boat: 'Inflatable Rescue Boat',
  life_jackets: 'Life Jackets & Throw Bags',
  medical_trauma_kit: 'Medical Trauma Kit',
  oxygen_supply: 'Portable Oxygen Supply',
  cold_chain_insulin: 'Cold-Chain Insulin Kit',
  stretcher: 'Waterproof Stretcher',
  rope_extraction: 'Rope & Terrace Extraction Gear',
  high_clearance_4x4: 'High-Clearance 4x4 Vehicle',
  airlift_winch: 'Helicopter Airlift Winch',
};

export const SKILL_LABELS: Record<string, string> = {
  swift_water_rescue: 'Swift-Water Rescue',
  boat_extraction: 'Boat Extraction',
  trauma_triage: 'Trauma & Medical Triage',
  pediatric_elder_care: 'Pediatric & Elderly Care',
  vertical_extraction: 'Vertical / Terrace Extraction',
  airlift_ops: 'Rotary Airlift Operations',
};

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function normalizeCityName(raw: string | undefined): string {
  const clean = (raw || '').trim();
  if (!clean) return '';
  const lower = clean.toLowerCase();
  for (const profile of CITY_PROFILES) {
    if (profile.name.toLowerCase() === lower) return profile.name;
    if (profile.aliases.some((alias) => lower.includes(alias))) return profile.name;
  }
  return clean;
}

export function resolveRequestCity(req: Pick<SOSRequest, 'city' | 'criticalAssessment' | 'location'>): string {
  const explicit = req.city || req.criticalAssessment?.city || req.location.city;
  if (explicit && explicit.trim()) {
    return normalizeCityName(explicit);
  }

  const combinedText = `${req.location.address || ''} ${req.location.label || ''} ${req.location.sector || ''}`.toLowerCase();
  for (const profile of CITY_PROFILES) {
    if (profile.aliases.some((alias) => combinedText.includes(alias))) {
      return profile.name;
    }
  }

  if (typeof req.location.lat === 'number' && typeof req.location.lng === 'number') {
    let bestCity: string | null = null;
    let bestDist = Infinity;
    for (const profile of CITY_PROFILES) {
      const dist = haversineDistanceKm(req.location.lat, req.location.lng, profile.lat, profile.lng);
      if (dist <= 45 && dist < bestDist) {
        bestDist = dist;
        bestCity = profile.name;
      }
    }
    if (bestCity) return bestCity;
  }

  return req.location.sector || 'Reported Zone';
}

export function resolveTeamCity(team: RescueTeam): string {
  if (team.city && team.city.trim()) {
    return normalizeCityName(team.city);
  }
  const combined = `${team.name} ${team.baseZone} ${(team.serviceAreas || []).join(' ')}`.toLowerCase();
  for (const profile of CITY_PROFILES) {
    if (profile.aliases.some((alias) => combined.includes(alias))) {
      return profile.name;
    }
  }
  if (typeof team.lat === 'number' && typeof team.lng === 'number') {
    let bestCity: string | null = null;
    let bestDist = Infinity;
    for (const profile of CITY_PROFILES) {
      const dist = haversineDistanceKm(team.lat, team.lng, profile.lat, profile.lng);
      if (dist <= 45 && dist < bestDist) {
        bestDist = dist;
        bestCity = profile.name;
      }
    }
    if (bestCity) return bestCity;
  }
  return 'Bengaluru';
}

const DEFAULT_TEAM_META: Record<
  string,
  {
    city: string;
    serviceAreas: string[];
    lat: number;
    lng: number;
    equipment: string[];
    skills: string[];
    canCrossFloodedAccess: boolean;
    maxTravelDistanceKm: number;
  }
> = {
  'BT-01': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 1', 'Sector 2', 'Sector 3', 'Riverfront', 'North Weir'],
    lat: 12.9612,
    lng: 77.575,
    equipment: ['inflatable_boat', 'life_jackets', 'stretcher', 'medical_trauma_kit'],
    skills: ['swift_water_rescue', 'boat_extraction', 'pediatric_elder_care'],
    canCrossFloodedAccess: true,
    maxTravelDistanceKm: 35,
  },
  'BT-02': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 1', 'Sector 2', 'Sector 4', 'Central Pier'],
    lat: 12.9716,
    lng: 77.5946,
    equipment: ['inflatable_boat', 'life_jackets', 'stretcher'],
    skills: ['swift_water_rescue', 'boat_extraction', 'pediatric_elder_care'],
    canCrossFloodedAccess: true,
    maxTravelDistanceKm: 35,
  },
  'MD-01': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 1', 'Sector 2', 'Sector 4', 'District Hospital'],
    lat: 12.9702,
    lng: 77.598,
    equipment: [
      'medical_trauma_kit',
      'oxygen_supply',
      'cold_chain_insulin',
      'stretcher',
      'high_clearance_4x4',
    ],
    skills: ['trauma_triage', 'pediatric_elder_care'],
    canCrossFloodedAccess: false,
    maxTravelDistanceKm: 35,
  },
  'MD-02': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 4', 'Sector 5', 'East Depot'],
    lat: 12.978,
    lng: 77.638,
    equipment: [
      'medical_trauma_kit',
      'oxygen_supply',
      'cold_chain_insulin',
      'stretcher',
      'high_clearance_4x4',
    ],
    skills: ['trauma_triage', 'pediatric_elder_care'],
    canCrossFloodedAccess: false,
    maxTravelDistanceKm: 35,
  },
  'GS-01': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 1', 'Sector 3', 'Sector 5', 'Relief Hub'],
    lat: 12.974,
    lng: 77.589,
    equipment: ['high_clearance_4x4', 'stretcher', 'rope_extraction'],
    skills: ['vertical_extraction', 'pediatric_elder_care'],
    canCrossFloodedAccess: false,
    maxTravelDistanceKm: 35,
  },
  'GS-02': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 3', 'South Staging'],
    lat: 12.928,
    lng: 77.585,
    equipment: ['rope_extraction', 'stretcher', 'high_clearance_4x4'],
    skills: ['vertical_extraction'],
    canCrossFloodedAccess: false,
    maxTravelDistanceKm: 35,
  },
  'HS-01': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Sector 1', 'Sector 2', 'Sector 3', 'Sector 4', 'Sector 5', 'North Ridge'],
    lat: 12.995,
    lng: 77.62,
    equipment: ['airlift_winch', 'medical_trauma_kit', 'stretcher', 'inflatable_boat'],
    skills: ['airlift_ops', 'swift_water_rescue', 'trauma_triage', 'vertical_extraction'],
    canCrossFloodedAccess: true,
    maxTravelDistanceKm: 120,
  },
  'HS-02': {
    city: 'Bengaluru',
    serviceAreas: ['Bengaluru', 'Regional Airfield'],
    lat: 13.02,
    lng: 77.64,
    equipment: ['airlift_winch', 'medical_trauma_kit', 'stretcher'],
    skills: ['airlift_ops', 'trauma_triage'],
    canCrossFloodedAccess: true,
    maxTravelDistanceKm: 120,
  },
  'DVG-BT-01': {
    city: 'Davangere',
    serviceAreas: ['Davangere', 'PJ Extension', 'Vidyanagar', 'Tungabhadra', 'Harihar'],
    lat: 14.4644,
    lng: 75.9218,
    equipment: ['inflatable_boat', 'life_jackets', 'stretcher', 'medical_trauma_kit'],
    skills: ['swift_water_rescue', 'boat_extraction', 'pediatric_elder_care'],
    canCrossFloodedAccess: true,
    maxTravelDistanceKm: 40,
  },
  'DVG-MD-01': {
    city: 'Davangere',
    serviceAreas: ['Davangere', 'PJ Extension', 'MCC Block', 'District Hospital'],
    lat: 14.468,
    lng: 75.915,
    equipment: [
      'medical_trauma_kit',
      'oxygen_supply',
      'cold_chain_insulin',
      'stretcher',
      'high_clearance_4x4',
    ],
    skills: ['trauma_triage', 'pediatric_elder_care'],
    canCrossFloodedAccess: false,
    maxTravelDistanceKm: 40,
  },
};

export function categoryDefaultEquipment(category: TeamCategory): string[] {
  switch (category) {
    case 'Boat Rescue':
      return ['inflatable_boat', 'life_jackets', 'stretcher'];
    case 'Medical':
      return ['medical_trauma_kit', 'oxygen_supply', 'cold_chain_insulin', 'stretcher'];
    case 'Ground Support':
      return ['high_clearance_4x4', 'rope_extraction', 'stretcher'];
    case 'Helicopter Support':
      return ['airlift_winch', 'medical_trauma_kit', 'stretcher'];
  }
}

export function categoryDefaultSkills(category: TeamCategory): string[] {
  switch (category) {
    case 'Boat Rescue':
      return ['swift_water_rescue', 'boat_extraction', 'pediatric_elder_care'];
    case 'Medical':
      return ['trauma_triage', 'pediatric_elder_care'];
    case 'Ground Support':
      return ['vertical_extraction', 'pediatric_elder_care'];
    case 'Helicopter Support':
      return ['airlift_ops', 'swift_water_rescue', 'trauma_triage', 'vertical_extraction'];
  }
}

export function hydrateTeamDefaults(team: RescueTeam): RescueTeam {
  const meta = DEFAULT_TEAM_META[team.id];
  const city = team.city ? normalizeCityName(team.city) : meta?.city || resolveTeamCity(team);
  const activeMissionIds = Array.isArray(team.activeMissionIds)
    ? Array.from(new Set(team.activeMissionIds.filter(Boolean)))
    : team.currentAssignmentId
      ? [team.currentAssignmentId]
      : [];

  return {
    ...team,
    city,
    serviceAreas:
      Array.isArray(team.serviceAreas) && team.serviceAreas.length > 0
        ? team.serviceAreas
        : meta?.serviceAreas || [city, team.baseZone],
    lat:
      typeof team.lat === 'number'
        ? team.lat
        : meta?.lat ?? CITY_PROFILES.find((c) => c.name === city)?.lat,
    lng:
      typeof team.lng === 'number'
        ? team.lng
        : meta?.lng ?? CITY_PROFILES.find((c) => c.name === city)?.lng,
    equipment:
      Array.isArray(team.equipment) && team.equipment.length > 0
        ? team.equipment
        : meta?.equipment || categoryDefaultEquipment(team.category),
    skills:
      Array.isArray(team.skills) && team.skills.length > 0
        ? team.skills
        : meta?.skills || categoryDefaultSkills(team.category),
    activeMissionIds,
    maxConcurrentMissions: Math.max(1, team.maxConcurrentMissions ?? 1),
    maxTravelDistanceKm:
      team.maxTravelDistanceKm ??
      meta?.maxTravelDistanceKm ??
      DEFAULT_PRIORITY_CONFIG.defaultMaxTravelKmByCategory[team.category],
    canCrossFloodedAccess:
      team.canCrossFloodedAccess ??
      meta?.canCrossFloodedAccess ??
      (team.category === 'Boat Rescue' || team.category === 'Helicopter Support'),
    version: typeof team.version === 'number' ? team.version : 1,
  };
}

export function formatWaitingDuration(waitingMinutes: number): string {
  if (waitingMinutes < 1) return '<1m';
  if (waitingMinutes < 60) return `${Math.round(waitingMinutes)}m`;
  const hrs = Math.floor(waitingMinutes / 60);
  const mins = Math.round(waitingMinutes % 60);
  return mins > 0 ? `${hrs}h ${mins}m` : `${hrs}h`;
}

function hasAnyKeyword(text: string, patterns: string[]): string[] {
  return patterns.filter((p) => text.includes(p));
}

export function evaluateCriticalFactors(
  req: SOSRequest,
  nowMs: number = Date.now()
): EvaluatedCriticalFactors {
  const assessment: CriticalAssessment = req.criticalAssessment || {};
  const descLower = `${req.description || ''}`.toLowerCase();
  const medLower = `${req.medicalInfo || ''}`.toLowerCase();
  const fullText = `${descLower} ${medLower}`;

  // 1. Immediate threat to human life
  const lifeThreatPatterns = [
    'drowning',
    'submerged',
    'chest height',
    'chest-high',
    'chest deep',
    'neck deep',
    'neck-high',
    'head height',
    'sinking',
    'swept away',
    'strong current',
    'collapsing',
    'collapse',
    'unconscious',
    'not breathing',
    'breathing difficulty',
    'shortness of breath',
    'oxygen',
    'cardiac',
    'heart attack',
    'severe bleeding',
    'heavy bleeding',
    'electrocut',
    'life-threatening',
    'life threatening',
    'water inside',
    'trapped inside',
    'water up to',
  ];
  const matchedLifePatterns = hasAnyKeyword(fullText, lifeThreatPatterns);

  let immediateLifeThreat = false;
  const immediateLifeThreatReasons: string[] = [];

  if (typeof assessment.immediateLifeThreat === 'boolean') {
    immediateLifeThreat = assessment.immediateLifeThreat;
    if (immediateLifeThreat) {
      immediateLifeThreatReasons.push('Confirmed immediate life-threatening emergency');
    }
  } else {
    if (assessment.waterDepthLevel === 'chest_or_above') {
      immediateLifeThreat = true;
      immediateLifeThreatReasons.push('Chest-deep or higher flood water');
    }
    if (assessment.hasSevereInjury) {
      immediateLifeThreat = true;
      immediateLifeThreatReasons.push('Severe medical injury reported');
    }
    if (matchedLifePatterns.length > 0) {
      immediateLifeThreat = true;
      immediateLifeThreatReasons.push(
        `Life-safety indicators: ${matchedLifePatterns.slice(0, 3).join(', ')}`
      );
    }
  }
  if (immediateLifeThreat && immediateLifeThreatReasons.length === 0) {
    immediateLifeThreatReasons.push('Immediate life-safety threat');
  }

  // 2. Speed at which danger is worsening
  const rapidPatterns = [
    'rising rapidly',
    'rapidly rising',
    'fast rising',
    'rising fast',
    'quickly',
    'surge',
    'flash flood',
    'breach',
    'overflowing',
    'pouring in',
    'worsening fast',
    'every minute',
    'rising around',
    'water level rising',
  ];
  const moderatePatterns = [
    'rising',
    'water entered',
    'power is cut off',
    'power out',
    'low supplies',
    'insulin',
    'medication',
    'increasing',
    'flooded',
  ];
  const stablePatterns = ['water level stable', 'level stable', 'water stable'];

  let worseningSpeed: WorseningSpeed = 'moderate';
  const worseningReasons: string[] = [];
  if (assessment.worseningSpeed) {
    worseningSpeed = assessment.worseningSpeed;
    worseningReasons.push(`Condition worsening: ${worseningSpeed}`);
  } else {
    const rapidHits = hasAnyKeyword(fullText, rapidPatterns);
    const stableHits = hasAnyKeyword(fullText, stablePatterns);
    const moderateHits = hasAnyKeyword(fullText, moderatePatterns);
    if (rapidHits.length > 0) {
      worseningSpeed = 'rapid';
      worseningReasons.push(`Rapidly worsening (${rapidHits.slice(0, 2).join(', ')})`);
    } else if (stableHits.length > 0) {
      worseningSpeed = 'stable';
      worseningReasons.push('Water level reported stable');
    } else if (moderateHits.length > 0) {
      worseningSpeed = 'moderate';
      worseningReasons.push(`Active flood deterioration (${moderateHits.slice(0, 2).join(', ')})`);
    } else {
      worseningSpeed = 'stable';
      worseningReasons.push('No rapid escalation indicators');
    }
  }

  const worseningSpeedRank =
    worseningSpeed === 'rapid' ? 3 : worseningSpeed === 'moderate' ? 2 : 1;

  // 3. Vulnerability of people in danger
  const vulnerabilityIndicators: string[] = [];
  const hasElderly =
    Boolean(req.hasElderly) ||
    /\b(elderly|senior|aged|grandmother|grandfather)\b/.test(fullText);
  const hasChildren =
    Boolean(req.hasChildren) ||
    /\b(child|children|infant|infants|baby|babies|toddler|kids)\b/.test(fullText);
  const hasDisabled =
    Boolean(req.hasDisabled) ||
    /\b(disabled|disability|wheelchair|paralyzed|blind|bedridden)\b/.test(fullText);
  const hasPregnantOrInfant =
    Boolean(assessment.hasPregnantOrInfant) ||
    /\b(pregnant|maternity|newborn|infant|infants)\b/.test(fullText);

  const hasNonTrivialMed =
    Boolean(assessment.hasSevereInjury) ||
    (medLower.trim().length > 0 &&
      !['none', 'none reported', 'no injuries', 'no injuries reported', 'reported via ai voice assistant'].includes(
        medLower.trim()
      ));

  if (hasElderly) vulnerabilityIndicators.push('Elderly');
  if (hasChildren) vulnerabilityIndicators.push('Children');
  if (hasDisabled) vulnerabilityIndicators.push('Persons with Disabilities');
  if (hasPregnantOrInfant) vulnerabilityIndicators.push('Pregnant / Infant');
  if (hasNonTrivialMed) vulnerabilityIndicators.push('Medical / Injured');

  const vulnerabilityScore = vulnerabilityIndicators.length;
  const hasVulnerablePeople = vulnerabilityScore > 0;

  // 4. Ability to evacuate independently
  const immobilityPatterns = [
    'trapped',
    'cannot walk',
    "can't walk",
    'unable to walk',
    'non-ambulatory',
    'stranded',
    'isolated',
    'submerged',
    'cannot evacuate',
    'wheelchair',
    'bedridden',
    'upper floor',
    'terrace',
    'rooftop',
    'single-story',
    'no boat',
    'road blocked',
  ];
  const immobilityHits = hasAnyKeyword(fullText, immobilityPatterns);
  let canEvacuateIndependently = true;
  const evacuationReasons: string[] = [];

  if (typeof assessment.canEvacuateIndependently === 'boolean') {
    canEvacuateIndependently = assessment.canEvacuateIndependently;
    evacuationReasons.push(
      canEvacuateIndependently
        ? 'Able to relocate with guidance'
        : 'Unable to evacuate independently'
    );
  } else if (hasDisabled || assessment.accessBlocked || immobilityHits.length > 0) {
    canEvacuateIndependently = false;
    if (hasDisabled) evacuationReasons.push('Mobility/disability support required');
    if (assessment.accessBlocked) evacuationReasons.push('Exit/access route blocked');
    if (immobilityHits.length > 0) {
      evacuationReasons.push(`Immobility/trapped (${immobilityHits.slice(0, 2).join(', ')})`);
    }
  } else {
    canEvacuateIndependently = true;
    evacuationReasons.push('No independent evacuation barrier flagged');
  }

  // 5. People count & 6. Waiting time
  const peopleCount = Math.max(1, Number(req.peopleCount) || 1);
  const submittedMs = new Date(req.submittedAt).getTime();
  const waitingMinutes = Number.isFinite(submittedMs)
    ? Math.max(0, (nowMs - submittedMs) / 60000)
    : 0;

  const city = resolveRequestCity(req);

  // Required equipment & skills derivation
  const reqEquipmentSet = new Set<string>(assessment.requiredEquipment || []);
  const reqSkillSet = new Set<string>(assessment.requiredSkills || []);

  const waterPatterns = [
    'boat',
    'chest height',
    'chest-high',
    'chest deep',
    'neck',
    'submerged',
    'deep water',
    'river',
    'canal',
    'weir',
    'culvert',
    'flood water entered',
    'water has entered',
    'water rising',
    'swift water',
    'swept',
  ];
  const requiresWaterAccess =
    assessment.waterDepthLevel === 'chest_or_above' ||
    hasAnyKeyword(fullText, waterPatterns).length > 0;

  if (requiresWaterAccess) {
    reqEquipmentSet.add('inflatable_boat');
    reqSkillSet.add('swift_water_rescue');
  }
  if (/\b(oxygen|breathing|respiratory|asthma|ventilator)\b/.test(fullText)) {
    reqEquipmentSet.add('oxygen_supply');
    reqSkillSet.add('trauma_triage');
  }
  if (/\b(insulin|diabetic|diabetes)\b/.test(fullText)) {
    reqEquipmentSet.add('cold_chain_insulin');
    reqSkillSet.add('trauma_triage');
  }
  if (
    assessment.hasSevereInjury ||
    /\b(bleeding|trauma|unconscious|cardiac|heart|fracture|severe injury|injured)\b/.test(
      fullText
    )
  ) {
    reqEquipmentSet.add('stretcher');
    if (/\b(bleeding|trauma|unconscious|cardiac|heart|fracture|severe)\b/.test(fullText)) {
      reqEquipmentSet.add('medical_trauma_kit');
      reqSkillSet.add('trauma_triage');
    }
  }
  if (/\b(cannot walk|non-ambulatory|bedridden|wheelchair|leg injury)\b/.test(fullText)) {
    reqEquipmentSet.add('stretcher');
  }
  if (
    !requiresWaterAccess &&
    /\b(terrace|rooftop|rope|2nd floor|second floor|upper floor)\b/.test(fullText)
  ) {
    reqEquipmentSet.add('rope_extraction');
    reqSkillSet.add('vertical_extraction');
  }
  if (/\b(helicopter|airlift|chopper|bridge collapsed)\b/.test(fullText)) {
    reqEquipmentSet.add('airlift_winch');
    reqSkillSet.add('airlift_ops');
  }

  return {
    immediateLifeThreat,
    immediateLifeThreatReasons,
    worseningSpeed,
    worseningSpeedRank,
    worseningReasons,
    hasVulnerablePeople,
    vulnerabilityScore,
    vulnerabilityIndicators,
    canEvacuateIndependently,
    evacuationReasons,
    peopleCount,
    waitingMinutes,
    waitingLabel: formatWaitingDuration(waitingMinutes),
    city,
    requiresWaterAccess,
    requiredEquipment: Array.from(reqEquipmentSet),
    requiredSkills: Array.from(reqSkillSet),
  };
}

/**
 * Deterministic 5-Step Priority Comparison:
 * 1. Immediate life-threatening danger
 * 2. Rapidly worsening conditions
 * 3. Vulnerable people in immediate danger (and inability to evacuate independently)
 * 4. Number of people exposed to danger
 * 5. Waiting time (with configurable simultaneous arrival tie window)
 *
 * Returns negative if `a` has HIGHER priority than `b`,
 * positive if `b` has HIGHER priority than `a`,
 * and `0` if they are an equal-priority tie.
 */
export function compareEvaluatedCritical(
  a: { req: SOSRequest; factors: EvaluatedCriticalFactors },
  b: { req: SOSRequest; factors: EvaluatedCriticalFactors },
  config: PriorityEngineConfig = DEFAULT_PRIORITY_CONFIG
): number {
  // 1. Immediate life-threatening danger
  if (a.factors.immediateLifeThreat !== b.factors.immediateLifeThreat) {
    return a.factors.immediateLifeThreat ? -1 : 1;
  }

  // 2. Rapidly worsening conditions
  if (a.factors.worseningSpeedRank !== b.factors.worseningSpeedRank) {
    return b.factors.worseningSpeedRank - a.factors.worseningSpeedRank;
  }

  // 3. Vulnerable people in immediate danger + ability to evacuate independently
  if (a.factors.hasVulnerablePeople !== b.factors.hasVulnerablePeople) {
    return a.factors.hasVulnerablePeople ? -1 : 1;
  }
  if (a.factors.vulnerabilityScore !== b.factors.vulnerabilityScore) {
    return b.factors.vulnerabilityScore - a.factors.vulnerabilityScore;
  }
  if (a.factors.canEvacuateIndependently !== b.factors.canEvacuateIndependently) {
    return !a.factors.canEvacuateIndependently ? -1 : 1;
  }

  // 4. Number of people exposed to danger
  if (a.factors.peopleCount !== b.factors.peopleCount) {
    return b.factors.peopleCount - a.factors.peopleCount;
  }

  // 5. Waiting time (within simultaneous tie window -> equal-priority tie)
  const msA = new Date(a.req.submittedAt).getTime();
  const msB = new Date(b.req.submittedAt).getTime();
  if (Number.isFinite(msA) && Number.isFinite(msB)) {
    const diffMs = Math.abs(msA - msB);
    const tieWindowMs = Math.max(0, config.simultaneousTieWindowSeconds) * 1000;
    if (diffMs > tieWindowMs) {
      // Earlier timestamp = longer waiting time = higher priority
      return msA - msB;
    }
  }

  return 0;
}

export function buildPriorityReasonSummary(
  factors: EvaluatedCriticalFactors,
  equalPriorityTie: boolean
): string {
  const parts: string[] = [];
  if (factors.immediateLifeThreat) {
    parts.push(factors.immediateLifeThreatReasons[0] || 'Immediate life-threatening danger');
  }
  parts.push(
    factors.worseningSpeed === 'rapid'
      ? 'Rapidly worsening conditions'
      : factors.worseningSpeed === 'moderate'
        ? 'Moderately worsening conditions'
        : 'Stable conditions'
  );
  if (factors.vulnerabilityIndicators.length > 0) {
    parts.push(`Vulnerable: ${factors.vulnerabilityIndicators.join(', ')}`);
  }
  if (!factors.canEvacuateIndependently) {
    parts.push('Cannot evacuate independently');
  }
  parts.push(`${factors.peopleCount} people at risk`);
  parts.push(`Waiting ${factors.waitingLabel}`);
  if (equalPriorityTie) {
    parts.push('Equal-priority tie — escalated to Incident Commander');
  }
  return parts.join(' · ');
}

function equipmentSatisfied(teamEquipment: string[], requiredItem: string): boolean {
  if (teamEquipment.includes(requiredItem)) return true;
  // Helicopter airlift winch can satisfy boat/rope extraction in flooded terrain
  if (
    (requiredItem === 'inflatable_boat' || requiredItem === 'rope_extraction') &&
    teamEquipment.includes('airlift_winch')
  ) {
    return true;
  }
  // Boat extraction can evacuate terrace/upper-floor residents surrounded by floodwater
  if (requiredItem === 'rope_extraction' && teamEquipment.includes('inflatable_boat')) {
    return true;
  }
  return false;
}

function skillSatisfied(teamSkills: string[], requiredSkill: string): boolean {
  if (teamSkills.includes(requiredSkill)) return true;
  if (
    (requiredSkill === 'swift_water_rescue' || requiredSkill === 'vertical_extraction') &&
    teamSkills.includes('airlift_ops')
  ) {
    return true;
  }
  return false;
}

/**
 * Evaluates whether a rescue team is strictly eligible and safe to dispatch
 * to a Critical SOS request.
 */
export function evaluateTeamForRequest(
  rawTeam: RescueTeam,
  req: SOSRequest,
  factors: EvaluatedCriticalFactors,
  config: PriorityEngineConfig = DEFAULT_PRIORITY_CONFIG
): { eligible: boolean; candidate?: TeamMatchCandidate; rejection?: TeamMatchRejection } {
  const team = hydrateTeamDefaults(rawTeam);
  const rejections: string[] = [];

  // 1. Availability check
  if (team.availability !== 'Available') {
    rejections.push(`Team status is ${team.availability} (not Available)`);
  }

  // 2. Active missions & safe capacity check
  const activeCount = team.activeMissionIds?.length ?? 0;
  const maxConcurrent = team.maxConcurrentMissions ?? 1;
  if (team.currentAssignmentId || activeCount >= maxConcurrent) {
    rejections.push(
      `At safe mission capacity (${Math.max(activeCount, team.currentAssignmentId ? 1 : 0)}/${maxConcurrent} active)`
    );
  }

  // 3. City and service-area match
  const teamCity = resolveTeamCity(team);
  const reqCity = factors.city;
  const knownCities = new Set(CITY_PROFILES.map((c) => c.name.toLowerCase()));
  const bothKnownCities =
    knownCities.has(teamCity.toLowerCase()) && knownCities.has(reqCity.toLowerCase());

  if (config.requireCityMatch) {
    const serviceAreasLower = (team.serviceAreas || []).map((s) => s.toLowerCase());
    const areaMatch =
      teamCity.toLowerCase() === reqCity.toLowerCase() ||
      serviceAreasLower.includes(reqCity.toLowerCase()) ||
      serviceAreasLower.some((sa) => (req.location.sector || '').toLowerCase().includes(sa));

    if (bothKnownCities && teamCity.toLowerCase() !== reqCity.toLowerCase()) {
      rejections.push(`City mismatch: team is in ${teamCity}, SOS is in ${reqCity}`);
    } else if (!areaMatch && bothKnownCities) {
      rejections.push(`Outside service area (${team.serviceAreas?.join(', ') || teamCity})`);
    }
  }

  // 4. Location, travel feasibility & safe flood access
  let distanceKm: number | null = null;
  if (
    typeof req.location.lat === 'number' &&
    typeof req.location.lng === 'number' &&
    typeof team.lat === 'number' &&
    typeof team.lng === 'number'
  ) {
    distanceKm = haversineDistanceKm(req.location.lat, req.location.lng, team.lat, team.lng);
    const maxKm =
      team.maxTravelDistanceKm ?? config.defaultMaxTravelKmByCategory[team.category];
    if (distanceKm > maxKm) {
      rejections.push(
        `Travel distance ${distanceKm.toFixed(1)} km exceeds safe limit (${maxKm} km)`
      );
    }
  }

  if (factors.requiresWaterAccess && !team.canCrossFloodedAccess) {
    rejections.push('Unsafe access: deep/flooded approach requires Boat or Airlift unit');
  }

  // 5. Required equipment check
  if (config.enforceEquipmentMatch && factors.requiredEquipment.length > 0) {
    const teamEq = team.equipment || [];
    const missingEq = factors.requiredEquipment.filter((eq) => !equipmentSatisfied(teamEq, eq));
    if (missingEq.length > 0) {
      rejections.push(
        `Missing required equipment: ${missingEq.map((e) => EQUIPMENT_LABELS[e] || e).join(', ')}`
      );
    }
  }

  // 6. Required team skills check
  if (config.enforceSkillMatch && factors.requiredSkills.length > 0) {
    const teamSkills = team.skills || [];
    const missingSkills = factors.requiredSkills.filter(
      (sk) => !skillSatisfied(teamSkills, sk)
    );
    if (missingSkills.length > 0) {
      rejections.push(
        `Missing required skill: ${missingSkills.map((s) => SKILL_LABELS[s] || s).join(', ')}`
      );
    }
  }

  if (rejections.length > 0) {
    return {
      eligible: false,
      rejection: {
        teamId: team.id,
        teamName: team.name,
        reasons: rejections,
      },
    };
  }

  // Deterministic suitability score for ranking eligible teams
  let score = 100;
  const matchReasons: string[] = [`Available in ${teamCity}`];

  const sectorLower = (req.location.sector || '').toLowerCase();
  if (
    sectorLower &&
    (team.serviceAreas || []).some((sa) => sectorLower.includes(sa.toLowerCase()))
  ) {
    score += 25;
    matchReasons.push(`Direct service-area match (${team.baseZone})`);
  }

  if (distanceKm !== null) {
    score += Math.max(0, Math.round(30 - distanceKm));
    matchReasons.push(`${distanceKm.toFixed(1)} km away`);
  }

  if (factors.requiredEquipment.length > 0) {
    score += 15;
    matchReasons.push('All required equipment verified');
  }

  if (factors.requiredSkills.length > 0) {
    score += 15;
    matchReasons.push('Team skills verified');
  }

  return {
    eligible: true,
    candidate: {
      team,
      score,
      distanceKm,
      matchReasons,
    },
  };
}

export function deriveCriticalAssignmentStatus(
  req: SOSRequest,
  waitingMinutes: number,
  hasRecommendedTeam: boolean,
  equalPriorityTie: boolean,
  config: PriorityEngineConfig = DEFAULT_PRIORITY_CONFIG
): CriticalAssignmentStatus {
  if (req.status === 'Rescue In Progress') {
    return 'Critical - Rescue In Progress';
  }
  if (req.status === 'Assigned' && req.assignedTeamId) {
    return 'Critical - Team Dispatched';
  }
  if (req.escalated || equalPriorityTie) {
    return 'Critical - Escalated';
  }
  if (req.awaitingAdminApproval && hasRecommendedTeam) {
    return 'Critical - Awaiting Admin Approval';
  }
  if (hasRecommendedTeam) {
    return 'Critical - Assignment Recommended';
  }
  if (waitingMinutes >= config.escalationWaitThresholdMinutes) {
    return 'Critical - Escalated';
  }
  return 'Critical - Awaiting Assignment';
}

/**
 * Assesses ALL active Critical SOS requests and computes:
 * - Deterministic priority rankings
 * - Equal-priority tie detection & escalation
 * - Simultaneous multi-team recommendations (1 team per request max)
 * - Unassigned Critical alerts for Command Center notification
 */
export function assessCriticalEmergencyQueue(
  allRequests: SOSRequest[],
  allTeams: RescueTeam[],
  config: PriorityEngineConfig = DEFAULT_PRIORITY_CONFIG,
  nowMs: number = Date.now()
): CriticalQueueAssessment {
  const hydratedTeams = allTeams.map(hydrateTeamDefaults);

  const activeCritical = allRequests.filter(
    (r) =>
      !r.deletedAt &&
      r.urgency === 'Critical' &&
      r.status !== 'Rescued' &&
      r.status !== 'Cancelled'
  );

  // Separate unassigned Critical requests (competing for dispatch) from already dispatched/in-progress
  const unassignedCritical = activeCritical.filter(
    (r) => !(r.assignedTeamId && (r.status === 'Assigned' || r.status === 'Rescue In Progress'))
  );
  const activeDispatchedCritical = activeCritical.filter(
    (r) => Boolean(r.assignedTeamId) && (r.status === 'Assigned' || r.status === 'Rescue In Progress')
  );

  const evaluatedUnassigned = unassignedCritical.map((req) => ({
    req,
    factors: evaluateCriticalFactors(req, nowMs),
  }));

  // Deterministic sort of unassigned Critical requests
  evaluatedUnassigned.sort((a, b) => {
    const cmp = compareEvaluatedCritical(a, b, config);
    if (cmp !== 0) return cmp;
    // Stable deterministic tie-breaker for display ordering ONLY (both still get identical rank & tie flag)
    return a.req.id.localeCompare(b.req.id);
  });

  // Assign ranks and detect equal-priority ties
  const rankMap = new Map<string, number>();
  const tiePeersMap = new Map<string, string[]>();

  for (let i = 0; i < evaluatedUnassigned.length; i += 1) {
    const current = evaluatedUnassigned[i];
    const peers: string[] = [];
    for (let j = 0; j < evaluatedUnassigned.length; j += 1) {
      if (i === j) continue;
      if (compareEvaluatedCritical(current, evaluatedUnassigned[j], config) === 0) {
        peers.push(evaluatedUnassigned[j].req.id);
      }
    }
    tiePeersMap.set(current.req.id, peers);

    if (i === 0) {
      rankMap.set(current.req.id, 1);
    } else {
      const prev = evaluatedUnassigned[i - 1];
      const prevRank = rankMap.get(prev.req.id) ?? i;
      if (compareEvaluatedCritical(prev, current, config) === 0) {
        rankMap.set(current.req.id, prevRank);
      } else {
        rankMap.set(current.req.id, i + 1);
      }
    }
  }

  // Reserve teams across simultaneous Critical requests so no team is recommended twice
  const reservedTeamIds = new Set<string>();
  const unassignedItems: CriticalQueueItem[] = evaluatedUnassigned.map(({ req, factors }) => {
    const tiePeerIds = tiePeersMap.get(req.id) || [];
    const equalPriorityTie = tiePeerIds.length > 0;
    const priorityRank = rankMap.get(req.id) ?? 1;

    const suitableCandidates: TeamMatchCandidate[] = [];
    const rejectedTeams: TeamMatchRejection[] = [];

    for (const tm of hydratedTeams) {
      if (reservedTeamIds.has(tm.id)) {
        rejectedTeams.push({
          teamId: tm.id,
          teamName: tm.name,
          reasons: ['Reserved for higher-priority simultaneous Critical request'],
        });
        continue;
      }
      const res = evaluateTeamForRequest(tm, req, factors, config);
      if (res.eligible && res.candidate) {
        suitableCandidates.push(res.candidate);
      } else if (res.rejection) {
        rejectedTeams.push(res.rejection);
      }
    }

    suitableCandidates.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const dA = a.distanceKm ?? 9999;
      const dB = b.distanceKm ?? 9999;
      if (dA !== dB) return dA - dB;
      return a.team.id.localeCompare(b.team.id);
    });

    // If this request is in an equal-priority tie AND there are not enough distinct suitable teams
    // for all tied peers, do NOT auto-pick a winner — escalate to Incident Commander!
    const tiedGroupSize = 1 + tiePeerIds.length;
    const holdTieForCommander =
      equalPriorityTie && suitableCandidates.length < tiedGroupSize;

    let recommendedTeam: RescueTeam | null = null;
    let recommendedTeamReason: string | null = null;
    let recommendedTeamDistanceKm: number | null = null;

    if (!holdTieForCommander && suitableCandidates.length > 0) {
      // Honor explicit recommendedTeamId if still suitable & unreserved, else pick top candidate
      const preferred =
        req.recommendedTeamId &&
        suitableCandidates.find((c) => c.team.id === req.recommendedTeamId);
      const chosen = preferred || suitableCandidates[0];
      recommendedTeam = chosen.team;
      recommendedTeamReason = chosen.matchReasons.join(' · ');
      recommendedTeamDistanceKm = chosen.distanceKm;
      reservedTeamIds.add(chosen.team.id);
    }

    const assignmentStatus = deriveCriticalAssignmentStatus(
      req,
      factors.waitingMinutes,
      Boolean(recommendedTeam),
      equalPriorityTie,
      config
    );

    const reasonForPriority = buildPriorityReasonSummary(factors, equalPriorityTie);

    return {
      request: {
        ...req,
        city: factors.city,
        priorityRank,
        priorityReason: reasonForPriority,
        equalPriorityTie,
        recommendedTeamId: recommendedTeam ? recommendedTeam.id : null,
        criticalAssignmentStatus: assignmentStatus,
      },
      priorityRank,
      assignmentStatus,
      reasonForPriority,
      factors,
      equalPriorityTie,
      tiePeerIds,
      recommendedTeam,
      recommendedTeamReason,
      recommendedTeamDistanceKm,
      suitableAvailableTeams: suitableCandidates,
      rejectedTeams,
    };
  });

  // Active dispatched / in-progress Critical items (displayed after unassigned urgent items)
  const dispatchedItems: CriticalQueueItem[] = activeDispatchedCritical
    .map((req, idx) => {
      const factors = evaluateCriticalFactors(req, nowMs);
      const assignedTeam =
        hydratedTeams.find((tm) => tm.id === req.assignedTeamId) || null;
      const assignmentStatus: CriticalAssignmentStatus =
        req.status === 'Rescue In Progress'
          ? 'Critical - Rescue In Progress'
          : 'Critical - Team Dispatched';
      const reasonForPriority = buildPriorityReasonSummary(factors, false);
      return {
        request: {
          ...req,
          city: factors.city,
          priorityRank: unassignedItems.length + idx + 1,
          priorityReason: reasonForPriority,
          equalPriorityTie: false,
          criticalAssignmentStatus: assignmentStatus,
        },
        priorityRank: unassignedItems.length + idx + 1,
        assignmentStatus,
        reasonForPriority,
        factors,
        equalPriorityTie: false,
        tiePeerIds: [],
        recommendedTeam: assignedTeam,
        recommendedTeamReason: assignedTeam
          ? `Dispatched unit: ${assignedTeam.name} (${assignedTeam.baseZone})`
          : null,
        recommendedTeamDistanceKm: null,
        suitableAvailableTeams: [],
        rejectedTeams: [],
      };
    });

  const allItems = [...unassignedItems, ...dispatchedItems];

  const unassignedAlerts = unassignedItems
    .filter(
      (item) =>
        item.assignmentStatus === 'Critical - Awaiting Assignment' ||
        item.assignmentStatus === 'Critical - Escalated' ||
        !item.recommendedTeam
    )
    .map((item) => ({
      requestId: item.request.id,
      citizenName: item.request.citizenName,
      city: item.factors.city,
      assignmentStatus: item.assignmentStatus,
      waitingMinutes: Math.round(item.factors.waitingMinutes),
      reason: item.equalPriorityTie
        ? `Equal-priority tie with ${item.tiePeerIds.join(', ')} — Incident Commander decision required`
        : item.rejectedTeams.length > 0
          ? item.rejectedTeams[0].reasons[0]
          : 'No suitable available rescue team in service area',
    }));

  return {
    assessedAt: new Date(nowMs).toISOString(),
    config,
    items: allItems,
    unassignedCriticalCount: unassignedItems.length,
    escalatedCount: unassignedItems.filter(
      (i) => i.assignmentStatus === 'Critical - Escalated'
    ).length,
    equalPriorityTiesCount: unassignedItems.filter((i) => i.equalPriorityTie).length,
    recommendedDispatchCount: unassignedItems.filter((i) => Boolean(i.recommendedTeam)).length,
    unassignedAlerts,
  };
}
