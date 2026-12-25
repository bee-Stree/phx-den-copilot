import type { ReactNode } from 'react';
import {
  getCheckInKey,
  getMealSelectionKey,
  getRouteMealGroups,
} from '../data/routes';
import type {
  FoodOption,
  FuelLegProjection,
  MealSlot,
  NavAppPref,
  RouteDefinition,
  RouteStop,
  StopCheckIn,
} from '../types';
import { buildNavUrl, getNavAppLabel } from '../utils/navigation';
import {
  formatDurationMinutes,
  formatEpochToClock,
  formatMinutesToClock,
  type StopSchedule,
} from '../utils/time';
import {
  AlertTriangleIcon,
  CheckIcon,
  CoffeeIcon,
  FuelIcon,
  NavigationIcon,
  PawIcon,
  RotateCcwIcon,
  SplitBranchIcon,
  UtensilsIcon,
} from './Icons';
import type { NavTarget } from './NavChooserModal';

interface RouteTabProps {
  route: RouteDefinition;
  activeBufferMinutes: number;
  onChangeBuffer: (minutes: number) => void;
  schedules: Record<string, StopSchedule>;
  driftMinutes: number | null;
  checkIns: Record<string, StopCheckIn>;
  fuelProjections: FuelLegProjection[];
  onToggleCheckIn: (stop: RouteStop, field: 'arrivedAt' | 'departedAt') => void;
  onOpenRoutePicker: () => void;
  dogResetPromptStop: RouteStop | null;
  onConfirmDogResetPrompt: () => void;
  onDismissDogResetPrompt: () => void;
  selectedMeals: Record<string, string>;
  onSelectMeal: (slot: MealSlot, option: FoodOption) => void;
  navApp: NavAppPref;
  onChangeNavApp: (pref: NavAppPref) => void;
  onRequestNavigate: (target: NavTarget) => void;
}

const NAV_APP_PILLS: { id: NavAppPref; label: string }[] = [
  { id: 'ask', label: 'Ask' },
  { id: 'google', label: 'Google' },
  { id: 'waze', label: 'Waze' },
  { id: 'apple', label: 'Apple' },
  { id: 'geo', label: 'geo:' },
];

const MEAL_META: Record<MealSlot, { title: string; badge: string }> = {
  coffee: { title: 'Morning Coffee · Flagstaff', badge: 'Coffee' },
  lunch: { title: 'Lunch Window', badge: 'Lunch' },
  dinner: { title: 'Dinner Window (En-Route or Sunnyside)', badge: 'Dinner' },
};

export function RouteTab({
  route,
  activeBufferMinutes,
  onChangeBuffer,
  schedules,
  driftMinutes,
  checkIns,
  fuelProjections,
  onToggleCheckIn,
  onOpenRoutePicker,
  dogResetPromptStop,
  onConfirmDogResetPrompt,
  onDismissDogResetPrompt,
  selectedMeals,
  onSelectMeal,
  navApp,
  onChangeNavApp,
  onRequestNavigate,
}: RouteTabProps) {
  const fuelMap = new Map(fuelProjections.map((p) => [p.stop.id, p]));
  const mealGroups = getRouteMealGroups(route);

  // Compute live trip progress miles from furthest checked-in stop
  let completedMiles = 0;
  for (let i = route.stops.length - 1; i >= 0; i--) {
    const s = route.stops[i];
    const ci = checkIns[getCheckInKey(route.id, s.id, s.sharedKey)];
    if (ci?.arrivedAt != null || ci?.departedAt != null) {
      completedMiles = s.cumulativeMiles;
      break;
    }
  }
  const tripProgressPct = Math.min(
    100,
    Math.max(4, Math.round((completedMiles / route.totalMiles) * 100))
  );
  const milesRemaining = Math.max(0, route.totalMiles - completedMiles);

  const renderNavTrigger = (
    label: string,
    destination: string,
    className: string,
    content: ReactNode,
    id?: string
  ) => {
    if (navApp === 'ask') {
      return (
        <button
          id={id}
          type="button"
          className={className}
          onClick={() => onRequestNavigate({ label, destination })}
        >
          {content}
        </button>
      );
    }
    const href = buildNavUrl(navApp, destination);
    const isGeo = navApp === 'geo';
    return (
      <a
        id={id}
        href={href}
        target={isGeo ? undefined : '_blank'}
        rel={isGeo ? undefined : 'noopener noreferrer'}
        className={className}
      >
        {content}
      </a>
    );
  };

  const getMealEtaLabel = (slot: MealSlot, options: FoodOption[]): string => {
    const firstStopId = options[0]?.stopId;
    if (!firstStopId || !schedules[firstStopId]) return '';
    if (slot === 'dinner') {
      const stopIds = Array.from(new Set(options.map((o) => o.stopId)));
      return stopIds
        .map((sid) => {
          const st = route.stops.find((s) => s.id === sid);
          const sc = schedules[sid];
          if (!st || !sc) return null;
          const shortPlace = st.id === 'denver' ? 'Denver' : st.name.split(',')[0].split('/')[0].trim();
          return `${shortPlace} ~${formatMinutesToClock(sc.adjustedArrivalMinutes)}`;
        })
        .filter(Boolean)
        .join(' · ');
    }
    const sc = schedules[firstStopId];
    return `~${formatMinutesToClock(sc.adjustedArrivalMinutes)}`;
  };

  return (
    <section className="tab-panel" aria-label="Route timeline and stops">
      {/* Playful Live MINI Trip Progress Strip + Universal Nav App Selector */}
      <div className="trip-voyage-card">
        <div className="voyage-head">
          <div className="voyage-endpoints">
            <span className="voyage-code">PHX</span>
            <span className="voyage-arrow">→</span>
            <span className="voyage-code">DEN</span>
            <span className="voyage-route-tag">{route.shortName}</span>
          </div>
          <span className="voyage-miles-left">
            {completedMiles > 0
              ? `${milesRemaining} mi left`
              : `${route.totalMiles} mi total`}
          </span>
        </div>

        <div className="voyage-track-wrap" aria-hidden="true">
          <div className="voyage-track">
            <div className="voyage-fill" style={{ width: `${tripProgressPct}%` }} />
            {route.stops.map((s) => {
              const leftPct = (s.cumulativeMiles / route.totalMiles) * 100;
              const isPassed = s.cumulativeMiles <= completedMiles && completedMiles > 0;
              return (
                <span
                  key={s.id}
                  className={`voyage-dot ${isPassed ? 'is-passed' : ''} ${
                    s.isFuelFillStop ? 'is-fuel' : ''
                  }`}
                  style={{ left: `${leftPct}%` }}
                />
              );
            })}
            <span
              className="voyage-car-badge"
              style={{ left: `${Math.min(96, Math.max(4, tripProgressPct))}%` }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <path d="M3.5 14.5L6.2 9C6.8 7.8 8 7 9.3 7H14.7C16 7 17.2 7.8 17.8 9L20.5 14.5" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round"/>
                <rect x="2.5" y="13" width="19" height="5.5" rx="2.75" fill="currentColor"/>
                <circle cx="7.5" cy="18.5" r="2.2" fill="#0B0F1A" stroke="currentColor" strokeWidth="1.8"/>
                <circle cx="16.5" cy="18.5" r="2.2" fill="#0B0F1A" stroke="currentColor" strokeWidth="1.8"/>
              </svg>
            </span>
          </div>
        </div>

        {/* Universal Navigation App Selector */}
        <div className="nav-mode-strip">
          <div className="nav-mode-head">
            <span className="nav-mode-label">
              <NavigationIcon size={13} /> Nav Links Open In:
            </span>
            <span className="nav-mode-active">{getNavAppLabel(navApp)}</span>
          </div>
          <div className="segmented-row nav-pref-row" role="group" aria-label="Preferred navigation app">
            {NAV_APP_PILLS.map((pill) => {
              const active = navApp === pill.id;
              return (
                <button
                  key={pill.id}
                  id={`route-navpref-${pill.id}`}
                  type="button"
                  className={`seg-btn seg-btn-sm ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onChangeNavApp(pill.id)}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Quick-Select Coffee, Lunch & Dinner Planner Card */}
      <div className="meal-planner-card" id="meal-planner-card">
        <div className="meal-planner-head">
          <div>
            <h2 className="panel-title">Coffee, Lunch &amp; Dinner Picks</h2>
            <p className="panel-subtitle">
              Tap to lock in your Flagstaff coffee, lunch &amp; dinner stops (syncs to both phones)
            </p>
          </div>
        </div>

        {(['coffee', 'lunch', 'dinner'] as MealSlot[]).map((slot) => {
          const options = mealGroups[slot];
          if (options.length === 0) return null;
          const selKey = getMealSelectionKey(route.id, slot);
          const selectedId = selectedMeals[selKey];
          const selectedOpt = options.find((o) => o.id === selectedId) ?? null;
          const etaLabel = getMealEtaLabel(slot, options);

          return (
            <div key={slot} className={`meal-slot-block meal-slot-${slot}`}>
              <div className="meal-slot-header">
                <span className="meal-slot-title">
                  {slot === 'coffee' ? <CoffeeIcon size={15} /> : <UtensilsIcon size={15} />}
                  <span>{MEAL_META[slot].title}</span>
                </span>
                {etaLabel && <span className="meal-slot-eta">{etaLabel}</span>}
              </div>

              <div className="meal-chips-grid">
                {options.map((opt) => {
                  const isPicked = selectedId === opt.id;
                  return (
                    <button
                      key={opt.id}
                      id={`meal-pick-${opt.id}`}
                      type="button"
                      className={`meal-chip-btn ${isPicked ? 'is-picked' : ''}`}
                      aria-pressed={isPicked}
                      onClick={() => onSelectMeal(slot, opt)}
                    >
                      <span className="meal-chip-top">
                        <span className="meal-chip-name">{opt.name}</span>
                        {isPicked && <CheckIcon size={14} />}
                      </span>
                      <span className="meal-chip-sub">
                        {opt.stopLabel}
                        {opt.dogFriendly ? ' · Dog OK' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>

              {selectedOpt && (
                <div className="meal-selected-bar">
                  <div className="meal-selected-info">
                    <strong>{selectedOpt.name}</strong>
                    <span>{selectedOpt.vibe}</span>
                  </div>
                  {renderNavTrigger(
                    `${selectedOpt.name} (${MEAL_META[slot].badge})`,
                    selectedOpt.destination,
                    'btn-meal-nav',
                    <>
                      <NavigationIcon size={14} />
                      <span>Go</span>
                    </>,
                    `btn-nav-meal-${slot}`
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Route Advisory & Buffer Toggle Banner */}
      <div className="advisory-card">
        <div className="advisory-head">
          <div className="advisory-title-row">
            <AlertTriangleIcon size={18} className="icon-amber" />
            <h2 className="advisory-title">{route.hazardHeadline}</h2>
          </div>
          <span className="advisory-pass-pill">{route.highestPass}</span>
        </div>

        <p className="advisory-body">{route.hazardDetails}</p>

        {route.remoteFuelSummary && (
          <div className="advisory-fuel-note">
            <FuelIcon size={15} />
            <span>{route.remoteFuelSummary}</span>
          </div>
        )}

        {route.bufferConfig && (
          <div className="buffer-control-box">
            <div className="buffer-meta">
              <span className="buffer-label">{route.bufferConfig.label}</span>
              <span className="buffer-desc">{route.bufferConfig.description}</span>
            </div>
            <div className="segmented-row" role="group" aria-label={route.bufferConfig.label}>
              {route.bufferConfig.options.map((opt) => {
                const active = activeBufferMinutes === opt.minutes;
                return (
                  <button
                    key={opt.minutes}
                    type="button"
                    className={`seg-btn ${active ? 'is-active' : ''}`}
                    aria-pressed={active}
                    onClick={() => onChangeBuffer(opt.minutes)}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Contextual Dog Timer Prompt after checking Departed on a dog-friendly stop */}
      {dogResetPromptStop && (
        <div className="dog-prompt-banner" role="status">
          <div className="dog-prompt-text">
            <PawIcon size={18} />
            <div>
              <strong>Departed {dogResetPromptStop.name}</strong>
              <span>Reset the 4-hour dog break countdown timer?</span>
            </div>
          </div>
          <div className="dog-prompt-actions">
            <button
              id="btn-confirm-dog-prompt"
              type="button"
              className="btn-dog-confirm"
              onClick={onConfirmDogResetPrompt}
            >
              <RotateCcwIcon size={15} />
              Reset 4h Timer
            </button>
            <button
              type="button"
              className="btn-dog-dismiss"
              onClick={onDismissDogResetPrompt}
            >
              Keep
            </button>
          </div>
        </div>
      )}

      {/* Chronological Stop Cards */}
      <div className="stop-timeline">
        {route.stops.map((stop, idx) => {
          const sched = schedules[stop.id];
          const key = getCheckInKey(route.id, stop.id, stop.sharedKey);
          const ci = checkIns[key] ?? {};
          const fuel = fuelMap.get(stop.id);
          const isCompleted =
            stop.role === 'finish'
              ? ci.arrivedAt != null
              : ci.departedAt != null;
          const isHereNow = ci.arrivedAt != null && ci.departedAt == null && stop.role !== 'finish';
          const hasDrift = driftMinutes != null && driftMinutes !== 0;

          // Check if user selected one of this stop's coffee/lunch/dinner options
          const stopFoodOptions = stop.foodOptions ?? [];
          const pickedFoodAtStop =
            stopFoodOptions.find(
              (opt) => selectedMeals[getMealSelectionKey(route.id, opt.slot)] === opt.id
            ) ?? null;

          const primaryDest = pickedFoodAtStop?.destination ?? stop.mapsDestination;
          const primaryNavLabel = pickedFoodAtStop
            ? `Navigate to ${pickedFoodAtStop.name}`
            : navApp === 'ask'
              ? 'Navigate (Maps / Waze / Apple)'
              : `Navigate in ${getNavAppLabel(navApp)}`;

          return (
            <article
              key={stop.id}
              id={`stop-card-${stop.id}`}
              className={`stop-card ${isCompleted ? 'is-completed' : ''} ${
                isHereNow ? 'is-active-stop' : ''
              } ${stop.role === 'optional' ? 'is-optional' : ''}`}
            >
              <div className="stop-card-top">
                <div className="stop-index-col">
                  <span
                    className={`stop-marker marker-${stop.role} ${
                      isCompleted ? 'marker-done' : ''
                    }`}
                  >
                    {isCompleted ? (
                      <CheckIcon size={14} />
                    ) : stop.role === 'start' ? (
                      'S'
                    ) : stop.role === 'finish' ? (
                      'F'
                    ) : (
                      idx
                    )}
                  </span>
                  <div className="stop-title-block">
                    <div className="stop-eyebrow-row">
                      <span className="stop-eyebrow">{stop.region}</span>
                      {stop.legMiles > 0 && (
                        <span className="stop-mileage-pill">
                          +{stop.legMiles} mi · {stop.cumulativeMiles} mi total
                        </span>
                      )}
                    </div>
                    <h3 className="stop-name">{stop.name}</h3>
                  </div>
                </div>

                {/* Dynamic Planned & Live ETA Block */}
                <div className="stop-eta-col">
                  <span className="stop-eta-label">
                    {stop.role === 'start'
                      ? 'Depart'
                      : hasDrift
                        ? 'Live ETA'
                        : 'Plan ETA'}
                  </span>
                  <span className="stop-eta-time">
                    {stop.role === 'start'
                      ? formatMinutesToClock(sched.plannedDepartureMinutes)
                      : formatMinutesToClock(sched.adjustedArrivalMinutes)}
                  </span>
                  {stop.role !== 'start' && hasDrift && (
                    <span className="stop-eta-sub">
                      Plan {formatMinutesToClock(sched.plannedArrivalMinutes)}
                    </span>
                  )}
                  {stop.driveMinutesFromPrev > 0 && (
                    <span className="stop-eta-sub">
                      {formatDurationMinutes(
                        stop.driveMinutesFromPrev + sched.bufferAddedMinutes
                      )}{' '}
                      leg
                      {sched.bufferAddedMinutes > 0
                        ? ` (+${sched.bufferAddedMinutes}m buf)`
                        : ''}
                    </span>
                  )}
                </div>
              </div>

              {/* Decision Point Badge (Flagstaff) */}
              {stop.decisionBadge && (
                <div className="decision-banner">
                  <div className="decision-text">
                    <SplitBranchIcon size={15} />
                    <span>{stop.decisionBadge}</span>
                  </div>
                  <button
                    type="button"
                    className="btn-pivot-inline"
                    onClick={onOpenRoutePicker}
                  >
                    Pivot Route
                  </button>
                </div>
              )}

              {/* Fuel Warning Banner if projected arrival <25% */}
              {fuel && fuel.isBelowReserve && (
                <div className="inline-danger-banner">
                  <AlertTriangleIcon size={16} />
                  <span>
                    <strong>
                      Fuel Warning ({Math.round(fuel.arrivalPct)}% /{' '}
                      {fuel.arrivalGallons.toFixed(1)} gal):
                    </strong>{' '}
                    Arrives below 25% reserve after {fuel.milesSinceLastFill} mi from{' '}
                    {fuel.fromStopName}. Check Fuel tab!
                  </span>
                </div>
              )}

              {/* Remote Fuel Unreliability Warning */}
              {stop.remoteFuelWarning && (
                <div className="inline-warn-banner">
                  <FuelIcon size={15} />
                  <span>{stop.remoteFuelWarning}</span>
                </div>
              )}

              <p className="stop-summary">{stop.summary}</p>

              {/* Tag Badges */}
              <div className="stop-tags">
                {stop.hasTopTier91 && (
                  <span className="tag tag-fuel">
                    <FuelIcon size={13} /> Top Tier 91+
                  </span>
                )}
                {stop.isDogFriendly && (
                  <span className="tag tag-dog">
                    <PawIcon size={13} /> Dog Walkable
                  </span>
                )}
                {pickedFoodAtStop ? (
                  <span className="tag tag-food-picked">
                    <CheckIcon size={13} /> {pickedFoodAtStop.name}
                  </span>
                ) : stop.foodNotes ? (
                  <span className="tag tag-food">
                    <UtensilsIcon size={13} /> Food / Coffee
                  </span>
                ) : null}
                {stop.plannedDwellMinutes > 0 && (
                  <span className="tag tag-neutral">
                    ~{stop.plannedDwellMinutes}m stop
                  </span>
                )}
                {fuel && stop.role !== 'start' && (
                  <span
                    className={`tag ${
                      fuel.isBelowReserve ? 'tag-danger' : 'tag-neutral'
                    }`}
                  >
                    Est. {Math.round(fuel.arrivalPct)}% tank
                  </span>
                )}
              </div>

              {/* Inline Selectable Coffee/Lunch/Dinner Picks for this Stop */}
              {stopFoodOptions.length > 0 && (
                <div className="stop-food-picker">
                  <span className="stop-food-label">
                    {stopFoodOptions[0].slot === 'coffee'
                      ? 'Pick Flagstaff Coffee Stop:'
                      : stopFoodOptions[0].slot === 'lunch'
                        ? 'Pick Lunch Stop:'
                        : 'Pick Dinner Stop:'}
                  </span>
                  <div className="stop-food-pills">
                    {stopFoodOptions.map((opt) => {
                      const active =
                        selectedMeals[getMealSelectionKey(route.id, opt.slot)] === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          className={`stop-food-pill ${active ? 'is-picked' : ''}`}
                          aria-pressed={active}
                          onClick={() => onSelectMeal(opt.slot, opt)}
                        >
                          {active && <CheckIcon size={13} />}
                          <span>{opt.name}</span>
                        </button>
                      );
                    })}
                  </div>
                  {pickedFoodAtStop && (
                    <p className="stop-food-vibe">{pickedFoodAtStop.vibe}</p>
                  )}
                </div>
              )}

              {/* Detailed Notes */}
              <div className="stop-details">
                {stop.fuelNotes && (
                  <div className="detail-line">
                    <span className="detail-k">91+ Fuel</span>
                    <span className="detail-v">{stop.fuelNotes}</span>
                  </div>
                )}
                {stop.dogNotes && (
                  <div className="detail-line">
                    <span className="detail-k">Dog Break</span>
                    <span className="detail-v">{stop.dogNotes}</span>
                  </div>
                )}
                {stop.foodNotes && (
                  <div className="detail-line">
                    <span className="detail-k">Food</span>
                    <span className="detail-v">{stop.foodNotes}</span>
                  </div>
                )}
              </div>

              {/* Universal Navigation & Quick Landmark Sub-Links */}
              <div className="stop-nav-block">
                {renderNavTrigger(
                  pickedFoodAtStop ? `${stop.name} · ${pickedFoodAtStop.name}` : stop.name,
                  primaryDest,
                  'btn-navigate',
                  <>
                    <NavigationIcon size={16} />
                    <span>{primaryNavLabel}</span>
                  </>,
                  `btn-nav-stop-${stop.id}`
                )}

                {stop.quickLinks && stop.quickLinks.length > 0 && (
                  <div className="quick-links-row">
                    {stop.quickLinks.map((ql) => (
                      <span key={ql.label}>
                        {renderNavTrigger(
                          `${stop.name} · ${ql.label}`,
                          ql.destination,
                          `quick-map-chip chip-${ql.kind}`,
                          `${ql.label} ↗`
                        )}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Arrived / Departed Check-In Controls */}
              <div className="checkin-row">
                {stop.role !== 'start' && (
                  <button
                    id={`btn-arrive-${stop.id}`}
                    type="button"
                    className={`btn-checkin ${ci.arrivedAt != null ? 'is-checked' : ''}`}
                    onClick={() => onToggleCheckIn(stop, 'arrivedAt')}
                  >
                    <CheckIcon size={16} />
                    <span>
                      {ci.arrivedAt != null
                        ? `Arrived ${formatEpochToClock(ci.arrivedAt)}`
                        : 'Arrived'}
                    </span>
                  </button>
                )}

                {stop.role !== 'finish' && (
                  <button
                    id={`btn-depart-${stop.id}`}
                    type="button"
                    className={`btn-checkin btn-checkin-depart ${
                      ci.departedAt != null ? 'is-checked' : ''
                    }`}
                    onClick={() => onToggleCheckIn(stop, 'departedAt')}
                  >
                    <CheckIcon size={16} />
                    <span>
                      {ci.departedAt != null
                        ? `Departed ${formatEpochToClock(ci.departedAt)}`
                        : stop.role === 'start'
                          ? 'Depart Now'
                          : 'Departed'}
                    </span>
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
