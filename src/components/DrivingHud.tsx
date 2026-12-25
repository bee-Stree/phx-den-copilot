import {
  ChevronDownIcon,
  ClockIcon,
  PawIcon,
  RotateCcwIcon,
  SyncIcon,
  WifiOffIcon,
} from './Icons';
import type { RouteDefinition } from '../types';
import {
  type DogTimerStatus,
  formatMinutesToClock,
} from '../utils/time';

interface DrivingHudProps {
  route: RouteDefinition;
  departureTime: string;
  onChangeDepartureTime: (val: string) => void;
  onOpenRoutePicker: () => void;
  onOpenSync: () => void;
  driftMinutes: number | null;
  driftSourceStopName: string | null;
  projectedDenverArrivalMinutes: number;
  dogStatus: DogTimerStatus;
  onResetDogTimer: () => void;
  isOffline: boolean;
  swReady: boolean;
}

export function DrivingHud({
  route,
  departureTime,
  onChangeDepartureTime,
  onOpenRoutePicker,
  onOpenSync,
  driftMinutes,
  driftSourceStopName,
  projectedDenverArrivalMinutes,
  dogStatus,
  onResetDogTimer,
  isOffline,
  swReady,
}: DrivingHudProps) {
  const driftDisplay =
    driftMinutes === null
      ? 'No check-in'
      : driftMinutes === 0
        ? 'On plan'
        : driftMinutes > 0
          ? `+${driftMinutes}m late`
          : `${driftMinutes}m early`;

  const driftTone =
    driftMinutes === null
      ? 'neutral'
      : driftMinutes <= 5
        ? 'good'
        : driftMinutes <= 20
          ? 'warn'
          : 'danger';

  return (
    <header className="hud-sticky">
      <div className="hud-inner">
        {/* Top bar: Brand + Offline Status + Sync Button */}
        <div className="hud-topbar">
          <div className="brand-block">
            <div className="brand-title-row">
              <span className="brand-emblem" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                  <path d="M4 15.5L6.5 9.5C7 8.3 8.1 7.5 9.4 7.5H14.6C15.9 7.5 17 8.3 17.5 9.5L20 15.5" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"/>
                  <rect x="3" y="13.5" width="18" height="5" rx="2.5" fill="currentColor"/>
                  <circle cx="7.5" cy="18.5" r="2.2" fill="#0B0F1A" stroke="currentColor" strokeWidth="1.8"/>
                  <circle cx="16.5" cy="18.5" r="2.2" fill="#0B0F1A" stroke="currentColor" strokeWidth="1.8"/>
                </svg>
              </span>
              <h1 className="brand-title">PHX → DEN Co-Pilot</h1>
              {isOffline ? (
                <span className="status-chip status-offline" title="Running offline from local cache">
                  <WifiOffIcon size={12} />
                  Offline
                </span>
              ) : swReady ? (
                <span className="status-chip status-cached" title="All assets cached for offline highway driving">
                  Offline Ready
                </span>
              ) : null}
            </div>
            <p className="brand-sub">MINI JCW ALL4 · 16.1g · 91+ AKI</p>
          </div>

          <button
            id="btn-open-sync"
            type="button"
            className="btn-sync"
            onClick={onOpenSync}
          >
            <SyncIcon size={17} />
            <span>Sync Co-Pilot</span>
          </button>
        </div>

        {/* Telemetry + Controls Row */}
        <div className="hud-grid">
          <button
            id="btn-route-picker"
            type="button"
            className="hud-route-chip"
            onClick={onOpenRoutePicker}
            aria-label={`Active route: ${route.shortName}. Tap to change route.`}
          >
            <span className="hud-label">Active Route</span>
            <span className="hud-route-value">
              <span>{route.shortName}</span>
              <ChevronDownIcon size={16} />
            </span>
          </button>

          <label className="hud-time-chip" htmlFor="input-departure-time">
            <span className="hud-label">
              <ClockIcon size={12} /> Depart
            </span>
            <input
              id="input-departure-time"
              type="time"
              className="hud-time-input"
              value={departureTime}
              onChange={(e) => {
                if (e.target.value) onChangeDepartureTime(e.target.value);
              }}
            />
          </label>

          <div className="hud-metric-chip">
            <span className="hud-label">Schedule Drift</span>
            <span
              className={`hud-metric-value tone-${driftTone}`}
              title={
                driftSourceStopName
                  ? `Calculated from check-in at ${driftSourceStopName}`
                  : 'Check into any stop to calculate live drift'
              }
            >
              {driftDisplay}
            </span>
          </div>

          <div className="hud-metric-chip">
            <span className="hud-label">Denver ETA</span>
            <span className="hud-metric-value tone-accent">
              {formatMinutesToClock(projectedDenverArrivalMinutes)}
            </span>
          </div>
        </div>

        {/* 4-Hour Dog Break Countdown Strip */}
        <div className={`dog-hud-bar dog-level-${dogStatus.level}`}>
          <div className="dog-hud-info">
            <div className="dog-hud-top">
              <span className="dog-hud-title">
                <PawIcon size={15} />
                <span>Dog Break (4h)</span>
              </span>
              <span className="dog-hud-countdown">{dogStatus.headline}</span>
              <span className="dog-hud-sub">{dogStatus.sublabel}</span>
            </div>
            <div
              className="dog-progress-track"
              role="progressbar"
              aria-valuenow={Math.round(dogStatus.progressPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="4-hour dog break countdown progress"
            >
              <div
                className="dog-progress-fill"
                style={{ width: `${dogStatus.progressPct}%` }}
              />
            </div>
          </div>

          <button
            id="btn-reset-dog-timer"
            type="button"
            className="btn-dog-reset"
            onClick={onResetDogTimer}
            title="Start or reset the 4-hour dog break timer now"
          >
            <RotateCcwIcon size={15} />
            <span>{dogStatus.isRunning ? 'Reset' : 'Start'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
