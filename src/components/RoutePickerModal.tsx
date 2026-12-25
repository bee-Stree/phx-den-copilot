import { ROUTE_ORDER, ROUTES } from '../data/routes';
import type { RouteId } from '../types';
import {
  AlertTriangleIcon,
  CheckIcon,
  CloseIcon,
  FuelIcon,
  MountainIcon,
  SplitBranchIcon,
} from './Icons';

interface RoutePickerModalProps {
  isOpen: boolean;
  selectedRoute: RouteId;
  onSelectRoute: (routeId: RouteId) => void;
  onClose: () => void;
}

export function RoutePickerModal({
  isOpen,
  selectedRoute,
  onSelectRoute,
  onClose,
}: RoutePickerModalProps) {
  if (!isOpen) return null;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="route-picker-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h2 id="route-picker-title" className="modal-title">
              Morning-Of Route Picker
            </h2>
            <p className="modal-subtitle">
              Compare winter passes &amp; fuel stretches — or pivot at Flagstaff
            </p>
          </div>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            aria-label="Close route picker"
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="pivot-callout">
          <SplitBranchIcon size={16} />
          <span>
            <strong>Shared I-17 N Leg:</strong> All 3 routes share Scottsdale → Flagstaff
            (~145 mi). Switching routes preserves your Scottsdale &amp; Flagstaff check-ins.
          </span>
        </div>

        <div className="route-picker-list">
          {ROUTE_ORDER.map((id) => {
            const r = ROUTES[id];
            const isSelected = id === selectedRoute;
            const riskTone =
              r.winterRisk === 'Low-Moderate'
                ? 'good'
                : r.winterRisk === 'Moderate-High'
                  ? 'warn'
                  : 'danger';

            return (
              <div
                key={id}
                className={`route-option-card route-theme-${id} ${isSelected ? 'is-selected' : ''}`}
              >
                <div className="route-option-head">
                  <div>
                    <div className="route-option-title-row">
                      <h3 className="route-option-name">{r.name}</h3>
                      {isSelected && (
                        <span className="pill-active">
                          <CheckIcon size={13} /> Active
                        </span>
                      )}
                    </div>
                    <p className="route-option-sub">{r.subtitle}</p>
                  </div>
                </div>

                <div className="route-option-stats">
                  <div className="stat-box">
                    <span className="stat-label">Distance</span>
                    <span className="stat-val">~{r.totalMiles} mi</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Est. Time</span>
                    <span className="stat-val">{r.displayDuration}</span>
                  </div>
                  <div className="stat-box">
                    <span className="stat-label">Winter Risk</span>
                    <span className={`stat-val tone-${riskTone}`}>{r.winterRisk}</span>
                  </div>
                </div>

                <div className="route-option-meta">
                  <div className="meta-row">
                    <MountainIcon size={15} />
                    <span>
                      <strong>Passes:</strong> {r.highestPass}
                    </span>
                  </div>
                  <div className="meta-row">
                    <AlertTriangleIcon size={15} />
                    <span>{r.hazardHeadline}</span>
                  </div>
                  {r.remoteFuelSummary && (
                    <div className="meta-row">
                      <FuelIcon size={15} />
                      <span>{r.remoteFuelSummary}</span>
                    </div>
                  )}
                </div>

                <p className="route-corridor-text">{r.corridor}</p>

                <button
                  id={`btn-select-route-${id}`}
                  type="button"
                  className={`btn-primary-full ${isSelected ? 'btn-selected-state' : ''}`}
                  onClick={() => {
                    onSelectRoute(id);
                    onClose();
                  }}
                >
                  {isSelected ? 'Keep Active Route' : `Lock In ${r.shortName}`}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
