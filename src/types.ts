export type Language = 'en' | 'hi' | 'kn';

export type UserRole = 'citizen' | 'operator';

export type PageId =
  | 'home'
  | 'sos'
  | 'voice-assistant'
  | 'track'
  | 'operator-login'
  | 'command'
  | 'map'
  | 'teams'
  | 'voice-notes';

export type UrgencyLevel = 'Critical' | 'High' | 'Medium' | 'Low';

export type WorseningSpeed = 'rapid' | 'moderate' | 'stable';

export type CriticalAssignmentStatus =
  | 'Critical - Awaiting Assignment'
  | 'Critical - Assignment Recommended'
  | 'Critical - Awaiting Admin Approval'
  | 'Critical - Team Dispatched'
  | 'Critical - Rescue In Progress'
  | 'Critical - Escalated';

export type RequestStatus =
  | 'Pending'
  | 'Verified'
  | 'Assigned'
  | 'Rescue In Progress'
  | 'Rescued'
  | 'Cancelled';

export type TeamCategory =
  | 'Boat Rescue'
  | 'Medical'
  | 'Ground Support'
  | 'Helicopter Support';

export type TeamAvailability =
  | 'Available'
  | 'Deployed'
  | 'Standby'
  | 'Maintenance';

export type LocationSource =
  | 'gps'
  | 'map_click'
  | 'map_drag'
  | 'search'
  | 'manual_address'
  | 'demo';

export interface TimelineEntry {
  status: RequestStatus;
  timestamp: string;
  note: string;
}

export interface IncidentLocation {
  label: string;
  address: string;
  sector: string;
  city?: string;
  x: number;
  y: number;
  lat?: number;
  lng?: number;
  source: LocationSource;
  permissionGranted: boolean;
  isDeviceLocation: boolean;
}

export interface CriticalAssessment {
  immediateLifeThreat?: boolean;
  worseningSpeed?: WorseningSpeed;
  canEvacuateIndependently?: boolean;
  hasPregnantOrInfant?: boolean;
  hasSevereInjury?: boolean;
  waterDepthLevel?: 'chest_or_above' | 'waist' | 'ankle_or_road' | 'unknown';
  accessBlocked?: boolean;
  requiredEquipment?: string[];
  requiredSkills?: string[];
  city?: string;
}

export interface AuthUser {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  username?: string;
  phone?: string;
}

export interface CitizenTrackingReceipt {
  id: string;
  trackingToken: string;
  phoneLast4: string;
  citizenName: string;
  locationLabel: string;
  submittedAt: string;
}

export interface SOSRequest {
  id: string;
  ownerId?: string;
  ownerName?: string;
  citizenName: string;
  phone: string;
  peopleCount: number;
  description: string;
  medicalInfo: string;
  hasChildren: boolean;
  hasElderly: boolean;
  hasDisabled?: boolean;
  preferredLanguage: Language;
  urgency: UrgencyLevel;
  status: RequestStatus;
  location: IncidentLocation;
  submittedAt: string;
  assignedTeamId?: string;
  aiSummary?: string;
  isDemoRecord: boolean;
  deletedAt?: string | null;
  trackingSecretHash?: string;
  timeline: TimelineEntry[];
  city?: string;
  criticalAssessment?: CriticalAssessment;
  criticalAssignmentStatus?: CriticalAssignmentStatus;
  recommendedTeamId?: string | null;
  recommendedAt?: string | null;
  priorityRank?: number;
  priorityReason?: string;
  equalPriorityTie?: boolean;
  tieGroupId?: string | null;
  escalated?: boolean;
  escalationReason?: string | null;
  awaitingAdminApproval?: boolean;
  approvedBy?: string | null;
  approvedAt?: string | null;
  version?: number;
}

export interface RescueTeam {
  id: string;
  name: string;
  category: TeamCategory;
  availability: TeamAvailability;
  currentAssignmentId?: string;
  operationalStatus: string;
  baseZone: string;
  personnelCount: number;
  isDemoRecord: boolean;
  city?: string;
  serviceAreas?: string[];
  lat?: number;
  lng?: number;
  equipment?: string[];
  skills?: string[];
  activeMissionIds?: string[];
  maxConcurrentMissions?: number;
  maxTravelDistanceKm?: number;
  canCrossFloodedAccess?: boolean;
  version?: number;
}

export interface PriorityEngineConfig {
  simultaneousTieWindowSeconds: number;
  escalationWaitThresholdMinutes: number;
  defaultMaxTravelKmByCategory: Record<TeamCategory, number>;
  requireCityMatch: boolean;
  enforceEquipmentMatch: boolean;
  enforceSkillMatch: boolean;
}

export interface EvaluatedCriticalFactors {
  immediateLifeThreat: boolean;
  immediateLifeThreatReasons: string[];
  worseningSpeed: WorseningSpeed;
  worseningSpeedRank: number;
  worseningReasons: string[];
  hasVulnerablePeople: boolean;
  vulnerabilityScore: number;
  vulnerabilityIndicators: string[];
  canEvacuateIndependently: boolean;
  evacuationReasons: string[];
  peopleCount: number;
  waitingMinutes: number;
  waitingLabel: string;
  city: string;
  requiresWaterAccess: boolean;
  requiredEquipment: string[];
  requiredSkills: string[];
}

export interface TeamMatchCandidate {
  team: RescueTeam;
  score: number;
  distanceKm: number | null;
  matchReasons: string[];
}

export interface TeamMatchRejection {
  teamId: string;
  teamName: string;
  reasons: string[];
}

export interface CriticalQueueItem {
  request: SOSRequest;
  priorityRank: number;
  assignmentStatus: CriticalAssignmentStatus;
  reasonForPriority: string;
  factors: EvaluatedCriticalFactors;
  equalPriorityTie: boolean;
  tiePeerIds: string[];
  recommendedTeam: RescueTeam | null;
  recommendedTeamReason: string | null;
  recommendedTeamDistanceKm: number | null;
  suitableAvailableTeams: TeamMatchCandidate[];
  rejectedTeams: TeamMatchRejection[];
}

export interface CriticalQueueAssessment {
  assessedAt: string;
  config: PriorityEngineConfig;
  items: CriticalQueueItem[];
  unassignedCriticalCount: number;
  escalatedCount: number;
  equalPriorityTiesCount: number;
  recommendedDispatchCount: number;
  unassignedAlerts: Array<{
    requestId: string;
    citizenName: string;
    city: string;
    assignmentStatus: CriticalAssignmentStatus;
    waitingMinutes: number;
    reason: string;
  }>;
}

export type AuditActionType =
  | 'SOS_SUBMITTED'
  | 'QUEUE_ASSESSED'
  | 'TEAM_RECOMMENDED'
  | 'DISPATCH_APPROVED'
  | 'DISPATCH_HELD_FOR_APPROVAL'
  | 'TEAM_REASSIGNED'
  | 'CRITICAL_ESCALATED'
  | 'TIE_RESOLVED'
  | 'CONCURRENCY_CONFLICT'
  | 'TEAM_RELEASED'
  | 'MISSION_STATUS_UPDATED'
  | 'CONFIG_UPDATED';

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: 'system' | 'operator' | 'citizen';
  action: AuditActionType;
  requestId?: string;
  teamId?: string;
  previousStatus?: string;
  nextStatus?: string;
  details: string;
  metadata?: Record<string, unknown>;
}

export interface VoiceNoteMessage {
  id: string;
  requestId: string;
  senderRole: 'citizen' | 'operator';
  senderName: string;
  originalLanguage: Language;
  originalTranscript: string;
  translations: Partial<Record<Language, string>>;
  audioDataUrl?: string;
  createdAt: string;
  isDemoRecord: boolean;
}

export interface CitizenRecord {
  id: string;
  name: string;
  phone: string;
  preferredLanguage: Language;
  zone: string;
  requestsCount: number;
  status: 'Active' | 'Safe' | 'Needs Follow-up';
  isDemoRecord: boolean;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  detail: string;
  category: 'sos' | 'dispatch' | 'status' | 'voice' | 'admin';
}

export interface AssistantExtractedData {
  citizenName?: string | null;
  phone?: string | null;
  peopleCount?: number | null;
  description?: string | null;
  injuries?: string | null;
  hasChildren?: boolean | null;
  hasElderly?: boolean | null;
  hasDisabled?: boolean | null;
  locationMentioned?: string | null;
  urgency?: UrgencyLevel | null;
  summary?: string | null;
  readyToConfirm?: boolean;
  missingFields?: string[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  text: string;
}

