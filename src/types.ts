export type RouteId = 'central' | 'eastern' | 'western';

export type TabId = 'route' | 'fuel' | 'prep';

export type MpgPreset = 24 | 26 | 28 | 30;

export type NavAppPref = 'ask' | 'google' | 'waze' | 'apple' | 'geo';

export type MealSlot = 'coffee' | 'lunch' | 'dinner';

export interface FoodOption {
  id: string;
  slot: MealSlot;
  name: string;
  stopId: string;
  stopLabel: string;
  destination: string;
  vibe: string;
  dogFriendly?: boolean;
}

export interface StopQuickLink {
  label: string;
  kind: 'fuel' | 'food' | 'dog' | 'coffee' | 'general';
  destination: string;
}

export interface RouteStop {
  id: string;
  /** Shared key for stops that exist on all routes (start & flagstaff) so check-ins survive route pivots */
  sharedKey?: 'start' | 'flagstaff' | 'finish';
  name: string;
  region: string;
  role: 'start' | 'stop' | 'optional' | 'finish';
  cumulativeMiles: number;
  legMiles: number;
  /** Drive time in minutes from the previous stop */
  driveMinutesFromPrev: number;
  /** Planned dwell time in minutes at this stop */
  plannedDwellMinutes: number;
  /** Fraction of route's active traffic/construction buffer applied on the leg arriving at this stop (0..1) */
  bufferWeight?: number;
  /** Primary navigation destination string */
  mapsDestination: string;
  /** Optional quick sub-links for specific stations, parks, or landmarks */
  quickLinks?: StopQuickLink[];
  /** Selectable coffee / lunch / dinner options available at this stop */
  foodOptions?: FoodOption[];
  /** Does this stop provide verified Top Tier 91+ AKI fuel? */
  hasTopTier91: boolean;
  /** Should the fuel projection model treat this as a fill-to-100% stop? */
  isFuelFillStop: boolean;
  /** Specific Top Tier 91 station recommendations */
  fuelNotes?: string;
  /** Warning shown on remote stretches where 91 octane is scarce or unreliable */
  remoteFuelWarning?: string;
  /** Is this a dog-friendly grassy/walkable stop? */
  isDogFriendly: boolean;
  dogNotes?: string;
  foodNotes?: string;
  /** Special badge such as Flagstaff Decision Point */
  decisionBadge?: string;
  /** Brief summary of what happens here */
  summary: string;
}

export interface RouteBufferConfig {
  id: string;
  label: string;
  description: string;
  options: { label: string; minutes: number }[];
  defaultMinutes: number;
}

export interface RouteDefinition {
  id: RouteId;
  shortName: string;
  name: string;
  subtitle: string;
  corridor: string;
  totalMiles: number;
  displayDuration: string;
  highestPass: string;
  winterRisk: 'Low-Moderate' | 'Moderate-High' | 'High (I-70)';
  hazardHeadline: string;
  hazardDetails: string;
  remoteFuelSummary?: string;
  bufferConfig?: RouteBufferConfig;
  stops: RouteStop[];
}

export interface StopCheckIn {
  arrivedAt?: number; // epoch ms
  departedAt?: number; // epoch ms
}

export interface ChecklistItem {
  id: string;
  label: string;
  detail: string;
}

export interface TripState {
  selectedRoute: RouteId;
  /** Local HH:MM 24h string, e.g. "05:30" */
  departureTime: string;
  mpg: MpgPreset;
  /** Active buffer minutes per route */
  buffers: Record<RouteId, number>;
  /** Keyed by `${routeId}:${stopId}` or `shared:${sharedKey}` */
  checkIns: Record<string, StopCheckIn>;
  /** Epoch ms of the last dog walk/break; null if not started yet */
  dogTimerStartMs: number | null;
  /** Map of checklist item ID -> checked */
  checklist: Record<string, boolean>;
  /** Live Dash Gauge Check state */
  dashGaugePct: number;
  dashGaugeStopId: string;
  /** Selected Coffee, Lunch, and Dinner option IDs keyed by `${routeId}:${slot}` or `shared:coffee` */
  selectedMeals: Record<string, string>;
  /** Preferred navigation app ('ask' opens universal Google Maps / Waze / Apple Maps / geo: chooser) */
  navApp: NavAppPref;
}

export interface FuelLegProjection {
  stop: RouteStop;
  milesSinceLastFill: number;
  gallonsUsedSinceFill: number;
  arrivalGallons: number;
  arrivalPct: number;
  isBelowReserve: boolean;
  isCritical: boolean;
  refillsHere: boolean;
  fromStopName: string;
}

export interface SyncPayload {
  v: 1;
  r: RouteId;
  d: string;
  m: MpgPreset;
  b: [number, number, number]; // central, eastern, western buffer mins
  g: number | null; // dogTimerStartMs (epoch minutes)
  c: Record<string, [number | null, number | null]>; // check-ins
  f?: Record<string, string>; // optional selected food/coffee picks
}
