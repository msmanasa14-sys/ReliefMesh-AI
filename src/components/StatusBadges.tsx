import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  ShieldCheck,
  Truck,
  XCircle,
} from 'lucide-react';
import { useRelief } from '../context/ReliefContext';
import type {
  CriticalAssignmentStatus,
  RequestStatus,
  TeamAvailability,
  UrgencyLevel,
} from '../types';

export function UrgencyBadge({ urgency }: { urgency: UrgencyLevel }) {
  const { t } = useRelief();
  const label = t.urgency[urgency];

  const styles: Record<UrgencyLevel, string> = {
    Critical: 'bg-red-50 text-red-800 border-red-200',
    High: 'bg-orange-50 text-orange-800 border-orange-200',
    Medium: 'bg-amber-50 text-amber-800 border-amber-200',
    Low: 'bg-slate-100 text-slate-700 border-slate-200',
  };

  const Icon =
    urgency === 'Critical'
      ? AlertOctagon
      : urgency === 'High'
        ? AlertTriangle
        : Info;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded border whitespace-nowrap ${styles[urgency]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {label}
    </span>
  );
}

export function StatusBadge({ status }: { status: RequestStatus }) {
  const { t } = useRelief();
  const label = t.status[status];

  const styles: Record<RequestStatus, string> = {
    Pending: 'bg-slate-100 text-slate-800 border-slate-300',
    Verified: 'bg-sky-50 text-sky-800 border-sky-200',
    Assigned: 'bg-teal-50 text-teal-800 border-teal-200',
    'Rescue In Progress': 'bg-orange-50 text-orange-800 border-orange-200',
    Rescued: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Cancelled: 'bg-neutral-100 text-neutral-600 border-neutral-300',
  };

  const Icon =
    status === 'Rescued'
      ? CheckCircle2
      : status === 'Cancelled'
        ? XCircle
        : status === 'Rescue In Progress' || status === 'Assigned'
          ? Truck
          : status === 'Verified'
            ? ShieldCheck
            : Clock;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded border whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      {label}
    </span>
  );
}

export function AvailabilityBadge({ availability }: { availability: TeamAvailability }) {
  const { t } = useRelief();
  const label = t.teamAvailability[availability];

  const styles: Record<TeamAvailability, string> = {
    Available: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Deployed: 'bg-orange-50 text-orange-800 border-orange-200',
    Standby: 'bg-teal-50 text-teal-800 border-teal-200',
    Maintenance: 'bg-slate-100 text-slate-700 border-slate-300',
  };

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded border whitespace-nowrap ${styles[availability]}`}
    >
      {label}
    </span>
  );
}

export function CriticalAssignmentBadge({ status }: { status: CriticalAssignmentStatus }) {
  const styles: Record<CriticalAssignmentStatus, string> = {
    'Critical - Awaiting Assignment': 'bg-red-50 text-red-900 border-red-300',
    'Critical - Assignment Recommended': 'bg-teal-50 text-teal-900 border-teal-300',
    'Critical - Awaiting Admin Approval': 'bg-amber-50 text-amber-900 border-amber-300',
    'Critical - Team Dispatched': 'bg-sky-50 text-sky-900 border-sky-300',
    'Critical - Rescue In Progress': 'bg-orange-50 text-orange-900 border-orange-300',
    'Critical - Escalated': 'bg-rose-100 text-rose-950 border-rose-400',
  };

  const Icon =
    status === 'Critical - Escalated'
      ? ShieldAlert
      : status === 'Critical - Assignment Recommended'
        ? ShieldCheck
        : status === 'Critical - Team Dispatched' || status === 'Critical - Rescue In Progress'
          ? Truck
          : status === 'Critical - Awaiting Admin Approval'
            ? Clock
            : AlertOctagon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md border whitespace-nowrap ${styles[status]}`}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span>{status}</span>
    </span>
  );
}

