import { ROUTES } from '../data/routes';
import type { MpgPreset, NavAppPref, RouteId, TripState } from '../types';

const STORAGE_KEY = 'phx_den_copilot_state_v1';

const VALID_NAV_APPS = new Set<NavAppPref>(['ask', 'google', 'waze', 'apple', 'geo']);

export function getDefaultTripState(): TripState {
  return {
    selectedRoute: 'central',
    departureTime: '05:30',
    mpg: 26,
    buffers: {
      central: ROUTES.central.bufferConfig?.defaultMinutes ?? 30,
      eastern: 0,
      western: ROUTES.western.bufferConfig?.defaultMinutes ?? 30,
    },
    checkIns: {},
    dogTimerStartMs: null,
    checklist: {},
    dashGaugePct: 75,
    dashGaugeStopId: 'flagstaff',
    selectedMeals: {},
    navApp: 'ask',
  };
}

export function loadTripState(): TripState {
  const defaults = getDefaultTripState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<TripState>;

    const selectedRoute: RouteId =
      parsed.selectedRoute === 'central' ||
      parsed.selectedRoute === 'eastern' ||
      parsed.selectedRoute === 'western'
        ? parsed.selectedRoute
        : defaults.selectedRoute;

    const mpg: MpgPreset =
      parsed.mpg === 24 || parsed.mpg === 26 || parsed.mpg === 28 || parsed.mpg === 30
        ? parsed.mpg
        : defaults.mpg;

    const departureTime =
      typeof parsed.departureTime === 'string' && /^\d{2}:\d{2}$/.test(parsed.departureTime)
        ? parsed.departureTime
        : defaults.departureTime;

    const routeStops = ROUTES[selectedRoute].stops;
    const validStopId =
      typeof parsed.dashGaugeStopId === 'string' &&
      routeStops.some((s) => s.id === parsed.dashGaugeStopId)
        ? parsed.dashGaugeStopId
        : routeStops[1]?.id ?? routeStops[0].id;

    const navApp: NavAppPref =
      parsed.navApp && VALID_NAV_APPS.has(parsed.navApp)
        ? parsed.navApp
        : defaults.navApp;

    const selectedMeals: Record<string, string> = {};
    if (parsed.selectedMeals && typeof parsed.selectedMeals === 'object') {
      for (const [k, v] of Object.entries(parsed.selectedMeals)) {
        if (typeof v === 'string') selectedMeals[k] = v;
      }
    }

    return {
      selectedRoute,
      departureTime,
      mpg,
      buffers: {
        central:
          typeof parsed.buffers?.central === 'number'
            ? parsed.buffers.central
            : defaults.buffers.central,
        eastern:
          typeof parsed.buffers?.eastern === 'number'
            ? parsed.buffers.eastern
            : defaults.buffers.eastern,
        western:
          typeof parsed.buffers?.western === 'number'
            ? parsed.buffers.western
            : defaults.buffers.western,
      },
      checkIns:
        parsed.checkIns && typeof parsed.checkIns === 'object' ? parsed.checkIns : {},
      dogTimerStartMs:
        typeof parsed.dogTimerStartMs === 'number' && Number.isFinite(parsed.dogTimerStartMs)
          ? parsed.dogTimerStartMs
          : null,
      checklist:
        parsed.checklist && typeof parsed.checklist === 'object' ? parsed.checklist : {},
      dashGaugePct:
        typeof parsed.dashGaugePct === 'number' && Number.isFinite(parsed.dashGaugePct)
          ? Math.max(0, Math.min(100, parsed.dashGaugePct))
          : defaults.dashGaugePct,
      dashGaugeStopId: validStopId,
      selectedMeals,
      navApp,
    };
  } catch {
    return defaults;
  }
}

export function saveTripState(state: TripState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}
