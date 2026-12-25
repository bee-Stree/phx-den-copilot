import { buildGoogleMapsUrl, getCheckInKey } from '../data/routes';
import type { FuelLegProjection, RouteDefinition, RouteStop, StopCheckIn } from '../types';
import {
  formatDurationMinutes,
  formatEpochToClock,
  formatMinutesToClock,
  type StopSchedule,
} from '../utils/time';
import {
  AlertTriangleIcon,
  CheckIcon,
  FuelIcon,
  NavigationIcon,
  PawIcon,
  RotateCcwIcon,
  SplitBranchIcon,
  UtensilsIcon,
} from './Icons';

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
}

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
}: RouteTabProps) {
  const fuelMap = new Map(fuelProjections.map((p) => [p.stop.id, p]));

  return (
    <section className="tab-panel" aria-label="Route timeline and stops">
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
                    <strong>Fuel Warning ({Math.round(fuel.arrivalPct)}% / {fuel.arrivalGallons.toFixed(1)} gal):</strong>{' '}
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
                {stop.foodNotes && (
                  <span className="tag tag-food">
                    <UtensilsIcon size={13} /> Food / Coffee
                  </span>
                )}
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

              {/* Navigation & Quick Landmark Sub-Links */}
              <div className="stop-nav-block">
                <a
                  href={buildGoogleMapsUrl(stop.mapsDestination)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-navigate"
                >
                  <NavigationIcon size={16} />
                  <span>Navigate (Google Maps)</span>
                </a>

                {stop.quickLinks && stop.quickLinks.length > 0 && (
                  <div className="quick-links-row">
                    {stop.quickLinks.map((ql) => (
                      <a
                        key={ql.label}
                        href={buildGoogleMapsUrl(ql.destination)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`quick-map-chip chip-${ql.kind}`}
                      >
                        {ql.label} ↗
                      </a>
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
