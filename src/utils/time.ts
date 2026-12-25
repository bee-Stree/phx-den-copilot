import { getCheckInKey } from '../data/routes';
import type { RouteDefinition, StopCheckIn } from '../types';

export interface StopSchedule {
  stopId: string;
  plannedArrivalMinutes: number; // minutes from midnight (may exceed 1440 for next day)
  plannedDepartureMinutes: number;
  adjustedArrivalMinutes: number;
  adjustedDepartureMinutes: number;
  bufferAddedMinutes: number;
}

export function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number.parseInt(hStr ?? '5', 10);
  const m = Number.parseInt(mStr ?? '30', 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 330; // 05:30 fallback
  return h * 60 + m;
}

export function formatMinutesToClock(totalMinutes: number): string {
  const normalized = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(normalized / 60);
  const mins = normalized % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const dayOffset = Math.floor(Math.round(totalMinutes) / 1440);
  const suffix = dayOffset > 0 ? ` +${dayOffset}d` : '';
  return `${h12}:${String(mins).padStart(2, '0')} ${period}${suffix}`;
}

export function formatEpochToClock(epochMs: number): string {
  const d = new Date(epochMs);
  const mins = d.getHours() * 60 + d.getMinutes();
  return formatMinutesToClock(mins);
}

export function formatDurationMinutes(totalMinutes: number): string {
  const rounded = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(rounded / 60);
  const m = rounded % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Computes planned schedules for all stops along a route, plus live schedule drift
 * (in minutes: positive = behind schedule, negative = ahead of schedule) derived
 * from the furthest checked-in stop.
 */
export function computeRouteSchedule(
  route: RouteDefinition,
  departureTime: string,
  activeBufferMinutes: number,
  checkIns: Record<string, StopCheckIn>
): {
  schedules: Record<string, StopSchedule>;
  driftMinutes: number | null;
  driftSourceStopName: string | null;
  totalTripMinutes: number;
  plannedDenverArrivalMinutes: number;
  projectedDenverArrivalMinutes: number;
} {
  const startMinutes = parseTimeToMinutes(departureTime);

  // First pass: pure planned arrival & departure times
  let cursor = startMinutes;
  const basePlanned: Record<
    string,
    { arrival: number; departure: number; bufferAdded: number }
  > = {};

  for (const stop of route.stops) {
    const bufferAdded = stop.bufferWeight
      ? Math.round(activeBufferMinutes * stop.bufferWeight)
      : 0;
    const arrival = cursor + stop.driveMinutesFromPrev + bufferAdded;
    const departure = arrival + stop.plannedDwellMinutes;
    basePlanned[stop.id] = { arrival, departure, bufferAdded };
    cursor = departure;
  }

  // Second pass: find latest check-in to determine live schedule drift
  let driftMinutes: number | null = null;
  let driftSourceStopName: string | null = null;

  for (let i = route.stops.length - 1; i >= 0; i--) {
    const stop = route.stops[i];
    const key = getCheckInKey(route.id, stop.id, stop.sharedKey);
    const ci = checkIns[key];
    if (!ci) continue;

    // Prefer departedAt if present, else arrivedAt
    const actualEpoch = ci.departedAt ?? ci.arrivedAt;
    if (actualEpoch == null) continue;

    const plannedTarget =
      ci.departedAt != null
        ? basePlanned[stop.id].departure
        : basePlanned[stop.id].arrival;

    const d = new Date(actualEpoch);
    let actualMins = d.getHours() * 60 + d.getMinutes();

    // Handle midnight rollover gracefully (e.g., planned 12:15 AM next day = 1455m)
    const diffRaw = actualMins - (plannedTarget % 1440);
    if (diffRaw < -720) {
      actualMins += 1440;
    } else if (diffRaw > 720) {
      actualMins -= 1440;
    }
    const dayBase = Math.floor(plannedTarget / 1440) * 1440;
    const alignedActual = dayBase + (actualMins % 1440);
    let drift = alignedActual - plannedTarget;
    if (drift < -720) drift += 1440;
    if (drift > 720) drift -= 1440;

    driftMinutes = Math.round(drift);
    driftSourceStopName = stop.name;
    break;
  }

  const effectiveDrift = driftMinutes ?? 0;
  const schedules: Record<string, StopSchedule> = {};

  for (const stop of route.stops) {
    const base = basePlanned[stop.id];
    schedules[stop.id] = {
      stopId: stop.id,
      plannedArrivalMinutes: base.arrival,
      plannedDepartureMinutes: base.departure,
      adjustedArrivalMinutes: base.arrival + effectiveDrift,
      adjustedDepartureMinutes: base.departure + effectiveDrift,
      bufferAddedMinutes: base.bufferAdded,
    };
  }

  const lastStop = route.stops[route.stops.length - 1];
  const plannedDenverArrivalMinutes = basePlanned[lastStop.id].arrival;
  const projectedDenverArrivalMinutes = plannedDenverArrivalMinutes + effectiveDrift;
  const totalTripMinutes = plannedDenverArrivalMinutes - startMinutes;

  return {
    schedules,
    driftMinutes,
    driftSourceStopName,
    totalTripMinutes,
    plannedDenverArrivalMinutes,
    projectedDenverArrivalMinutes,
  };
}

export interface DogTimerStatus {
  isRunning: boolean;
  elapsedMs: number;
  remainingMs: number;
  progressPct: number; // 0 to 100
  level: 'idle' | 'green' | 'amber' | 'red';
  headline: string;
  sublabel: string;
}

export function computeDogTimerStatus(
  dogTimerStartMs: number | null,
  nowMs: number
): DogTimerStatus {
  const FOUR_HOURS_MS = 4 * 60 * 60 * 1000;
  const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

  if (dogTimerStartMs == null) {
    return {
      isRunning: false,
      elapsedMs: 0,
      remainingMs: FOUR_HOURS_MS,
      progressPct: 0,
      level: 'idle',
      headline: '4:00 left',
      sublabel: 'Tap Reset when departing',
    };
  }

  const elapsedMs = Math.max(0, nowMs - dogTimerStartMs);
  const remainingMs = FOUR_HOURS_MS - elapsedMs;
  const progressPct = Math.min(100, (elapsedMs / FOUR_HOURS_MS) * 100);

  let level: DogTimerStatus['level'] = 'green';
  if (elapsedMs >= FOUR_HOURS_MS) {
    level = 'red';
  } else if (elapsedMs >= THREE_HOURS_MS) {
    level = 'amber';
  }

  const formatHm = (ms: number) => {
    const totalSecs = Math.floor(Math.abs(ms) / 1000);
    const hrs = Math.floor(totalSecs / 3600);
    const mins = Math.floor((totalSecs % 3600) / 60);
    return `${hrs}h ${String(mins).padStart(2, '0')}m`;
  };

  if (remainingMs >= 0) {
    return {
      isRunning: true,
      elapsedMs,
      remainingMs,
      progressPct,
      level,
      headline: `${formatHm(remainingMs)} left`,
      sublabel: `${formatHm(elapsedMs)} since walk`,
    };
  }

  return {
    isRunning: true,
    elapsedMs,
    remainingMs,
    progressPct: 100,
    level: 'red',
    headline: `+${formatHm(remainingMs)} OVERDUE`,
    sublabel: `${formatHm(elapsedMs)} since walk`,
  };
}
