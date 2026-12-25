import { useState } from 'react';
import { PREFLIGHT_CHECKLIST, ROAD_CONDITION_LINKS } from '../data/routes';
import {
  CheckIcon,
  ExternalLinkIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  WifiOffIcon,
} from './Icons';

interface PrepTabProps {
  checklist: Record<string, boolean>;
  onToggleChecklistItem: (id: string) => void;
  onResetCheckIns: () => void;
  onResetAll: () => void;
  isOffline: boolean;
  swReady: boolean;
}

export function PrepTab({
  checklist,
  onToggleChecklistItem,
  onResetCheckIns,
  onResetAll,
  isOffline,
  swReady,
}: PrepTabProps) {
  const [confirmMode, setConfirmMode] = useState<'none' | 'checkins' | 'all'>('none');

  const completedCount = PREFLIGHT_CHECKLIST.filter((item) => checklist[item.id]).length;
  const totalCount = PREFLIGHT_CHECKLIST.length;
  const progressPct = Math.round((completedCount / totalCount) * 100);

  return (
    <section className="tab-panel" aria-label="Road conditions and pre-flight preparation">
      {/* Live State Road Condition Dashboards */}
      <div className="panel-card">
        <div className="panel-card-head">
          <div>
            <h2 className="panel-title">Morning-Of Road Conditions</h2>
            <p className="panel-subtitle">
              Live DOT highway cams, snowpack, traction laws &amp; pass closures (requires signal)
            </p>
          </div>
        </div>

        <div className="dot-links-grid">
          {ROAD_CONDITION_LINKS.map((link) => (
            <a
              key={link.id}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className={`dot-card dot-card-${link.id}`}
            >
              <div className="dot-card-top">
                <span className="dot-state-badge">{link.state}</span>
                <ExternalLinkIcon size={16} className="dot-ext-icon" />
              </div>
              <div className="dot-name">{link.name}</div>
              <div className="dot-corridor">{link.corridor}</div>
            </a>
          ))}
        </div>

        <p className="tz-note">
          <strong>Winter Time Zone Note:</strong> Arizona (MST) and NM / UT / CO (MST) share
          UTC−7 during winter — zero clock jumps from Scottsdale to Denver.
        </p>
      </div>

      {/* Persistent Pre-Flight Checklist */}
      <div className="panel-card">
        <div className="panel-card-head">
          <div>
            <h2 className="panel-title">Pre-Flight Checklist</h2>
            <p className="panel-subtitle">Saved automatically on this phone</p>
          </div>
          <span className="checklist-counter">
            {completedCount}/{totalCount} Ready
          </span>
        </div>

        <div className="checklist-progress-track">
          <div className="checklist-progress-fill" style={{ width: `${progressPct}%` }} />
        </div>

        <div className="checklist-list">
          {PREFLIGHT_CHECKLIST.map((item) => {
            const checked = Boolean(checklist[item.id]);
            return (
              <button
                key={item.id}
                id={`checklist-${item.id}`}
                type="button"
                role="checkbox"
                aria-checked={checked}
                className={`checklist-row ${checked ? 'is-checked' : ''}`}
                onClick={() => onToggleChecklistItem(item.id)}
              >
                <span className="check-box">{checked && <CheckIcon size={15} />}</span>
                <span className="check-text">
                  <span className="check-label">{item.label}</span>
                  <span className="check-detail">{item.detail}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Offline PWA & Storage Status */}
      <div className="panel-card">
        <div className="panel-card-head">
          <div>
            <h2 className="panel-title">Offline Readiness &amp; Trip Reset</h2>
            <p className="panel-subtitle">
              Zero external CDNs — runs 100% offline through rural dead zones
            </p>
          </div>
          {isOffline ? (
            <WifiOffIcon size={20} className="icon-amber" />
          ) : (
            <ShieldCheckIcon size={20} className="icon-good" />
          )}
        </div>

        <div className="offline-status-grid">
          <div className="status-tile">
            <span className="status-tile-k">Network</span>
            <span className={`status-tile-v ${isOffline ? 'tone-warn' : 'tone-good'}`}>
              {isOffline ? 'Offline Mode' : 'Online'}
            </span>
          </div>
          <div className="status-tile">
            <span className="status-tile-k">Service Worker</span>
            <span className={`status-tile-v ${swReady ? 'tone-good' : 'tone-neutral'}`}>
              {swReady ? 'Precached' : 'Caching...'}
            </span>
          </div>
          <div className="status-tile">
            <span className="status-tile-k">Storage</span>
            <span className="status-tile-v tone-good">Local Saved</span>
          </div>
        </div>

        {/* Safe 2-step reset controls */}
        <div className="reset-controls">
          {confirmMode === 'none' ? (
            <div className="reset-btn-row">
              <button
                type="button"
                className="btn-secondary-full"
                onClick={() => setConfirmMode('checkins')}
              >
                <RotateCcwIcon size={16} />
                <span>Clear Check-ins &amp; Dog Timer</span>
              </button>
              <button
                type="button"
                className="btn-danger-outline"
                onClick={() => setConfirmMode('all')}
              >
                Reset Entire Trip
              </button>
            </div>
          ) : (
            <div className="confirm-reset-box">
              <p>
                {confirmMode === 'checkins'
                  ? 'Clear all Arrived/Departed check-ins and reset the dog timer? (Keeps checklist & route.)'
                  : 'Reset route, departure time, MPG, check-ins, dog timer, and checklist to defaults?'}
              </p>
              <div className="reset-btn-row">
                <button
                  type="button"
                  className="btn-danger-solid"
                  onClick={() => {
                    if (confirmMode === 'checkins') onResetCheckIns();
                    else onResetAll();
                    setConfirmMode('none');
                  }}
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  className="btn-secondary-full"
                  onClick={() => setConfirmMode('none')}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
