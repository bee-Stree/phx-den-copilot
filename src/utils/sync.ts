import { ROUTE_ORDER } from '../data/routes';
import type { MpgPreset, RouteId, StopCheckIn, SyncPayload, TripState } from '../types';

const VALID_ROUTES = new Set<RouteId>(ROUTE_ORDER);
const VALID_MPGS = new Set<number>([24, 26, 28, 30]);

/**
 * Compact URL-safe Base64 encoding for trip sync state (keeps QR codes low-density & fast to scan).
 * Timestamps are stored as integer epoch minutes to dramatically shrink payload size.
 */
function toBase64Url(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

export function encodeTripStateToSyncToken(state: TripState): string {
  const compactCheckIns: Record<string, [number | null, number | null]> = {};
  for (const [key, val] of Object.entries(state.checkIns)) {
    if (val.arrivedAt == null && val.departedAt == null) continue;
    compactCheckIns[key] = [
      val.arrivedAt != null ? Math.floor(val.arrivedAt / 60000) : null,
      val.departedAt != null ? Math.floor(val.departedAt / 60000) : null,
    ];
  }

  const payload: SyncPayload = {
    v: 1,
    r: state.selectedRoute,
    d: state.departureTime,
    m: state.mpg,
    b: [state.buffers.central, state.buffers.eastern, state.buffers.western],
    g: state.dogTimerStartMs != null ? Math.floor(state.dogTimerStartMs / 60000) : null,
    c: compactCheckIns,
  };

  if (Object.keys(state.selectedMeals).length > 0) {
    payload.f = state.selectedMeals;
  }

  return toBase64Url(JSON.stringify(payload));
}

export function buildSyncUrl(state: TripState): string {
  const token = encodeTripStateToSyncToken(state);
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#sync=${token}`;
}

export interface DecodedSyncState {
  selectedRoute: RouteId;
  departureTime: string;
  mpg: MpgPreset;
  buffers: Record<RouteId, number>;
  dogTimerStartMs: number | null;
  checkIns: Record<string, StopCheckIn>;
  checkInCount: number;
  selectedMeals?: Record<string, string>;
}

export function decodeSyncToken(rawInput: string): DecodedSyncState | null {
  try {
    let token = rawInput.trim();
    const hashMatch = token.match(/[#?&]sync=([A-Za-z0-9\-_]+)/);
    if (hashMatch?.[1]) {
      token = hashMatch[1];
    }

    const json = fromBase64Url(token);
    const parsed = JSON.parse(json) as Partial<SyncPayload>;
    if (parsed.v !== 1) return null;
    if (!parsed.r || !VALID_ROUTES.has(parsed.r)) return null;
    if (typeof parsed.d !== 'string' || !/^\d{2}:\d{2}$/.test(parsed.d)) return null;
    if (typeof parsed.m !== 'number' || !VALID_MPGS.has(parsed.m)) return null;

    const b = Array.isArray(parsed.b) && parsed.b.length === 3 ? parsed.b : [30, 0, 30];
    const buffers: Record<RouteId, number> = {
      central: Number.isFinite(b[0]) ? Math.max(0, Math.min(180, Math.round(b[0]))) : 30,
      eastern: Number.isFinite(b[1]) ? Math.max(0, Math.min(180, Math.round(b[1]))) : 0,
      western: Number.isFinite(b[2]) ? Math.max(0, Math.min(180, Math.round(b[2]))) : 30,
    };

    const dogTimerStartMs =
      typeof parsed.g === 'number' && Number.isFinite(parsed.g) ? parsed.g * 60000 : null;

    const checkIns: Record<string, StopCheckIn> = {};
    let checkInCount = 0;

    if (parsed.c && typeof parsed.c === 'object') {
      for (const [key, pair] of Object.entries(parsed.c)) {
        if (!Array.isArray(pair) || pair.length !== 2) continue;
        const arrivedAt =
          typeof pair[0] === 'number' && Number.isFinite(pair[0]) ? pair[0] * 60000 : undefined;
        const departedAt =
          typeof pair[1] === 'number' && Number.isFinite(pair[1]) ? pair[1] * 60000 : undefined;
        if (arrivedAt != null || departedAt != null) {
          checkIns[key] = { arrivedAt, departedAt };
          checkInCount++;
        }
      }
    }

    let selectedMeals: Record<string, string> | undefined;
    if (parsed.f && typeof parsed.f === 'object') {
      selectedMeals = {};
      for (const [k, v] of Object.entries(parsed.f)) {
        if (typeof v === 'string') selectedMeals[k] = v;
      }
    }

    return {
      selectedRoute: parsed.r,
      departureTime: parsed.d,
      mpg: parsed.m as MpgPreset,
      buffers,
      dogTimerStartMs,
      checkIns,
      checkInCount,
      selectedMeals,
    };
  } catch {
    return null;
  }
}

export function extractSyncTokenFromLocation(): string | null {
  const hash = window.location.hash;
  if (hash) {
    const match = hash.match(/sync=([A-Za-z0-9\-_]+)/);
    if (match?.[1]) return match[1];
  }
  const params = new URLSearchParams(window.location.search);
  const q = params.get('sync');
  return q && q.length > 4 ? q : null;
}

export function clearSyncParamFromUrl(): void {
  const url = new URL(window.location.href);
  url.searchParams.delete('sync');
  if (url.hash.includes('sync=')) {
    url.hash = '';
  }
  window.history.replaceState(null, '', url.pathname + url.search);
}
