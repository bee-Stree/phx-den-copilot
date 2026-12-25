import { MPG_PRESETS, VEHICLE_SPECS } from '../data/routes';
import type { FuelLegProjection, MpgPreset, RouteDefinition } from '../types';
import { computeDashGaugeCheck } from '../utils/fuel';
import { AlertTriangleIcon, FuelIcon } from './Icons';

interface FuelTabProps {
  route: RouteDefinition;
  mpg: MpgPreset;
  onChangeMpg: (mpg: MpgPreset) => void;
  projections: FuelLegProjection[];
  dashGaugePct: number;
  dashGaugeStopId: string;
  onChangeDashGaugePct: (pct: number) => void;
  onChangeDashGaugeStopId: (stopId: string) => void;
}

const MINI_BARS = [1, 2, 3, 4, 5, 6, 7, 8] as const;

export function FuelTab({
  route,
  mpg,
  onChangeMpg,
  projections,
  dashGaugePct,
  dashGaugeStopId,
  onChangeDashGaugePct,
  onChangeDashGaugeStopId,
}: FuelTabProps) {
  const fullRangeMiles = Math.round(VEHICLE_SPECS.tankGallons * mpg);
  const safeRangeMiles = Math.round(
    (VEHICLE_SPECS.tankGallons - VEHICLE_SPECS.reserveGallonsThreshold) * mpg
  );

  const flaggedLegs = projections.filter((p) => p.isBelowReserve);
  const gaugeCheck = computeDashGaugeCheck(route, dashGaugeStopId, dashGaugePct, mpg);

  return (
    <section className="tab-panel" aria-label="Fuel 91+ projections and live gauge check">
      {/* Vehicle & MPG Preset Selector Card */}
      <div className="panel-card">
        <div className="panel-card-head">
          <div>
            <h2 className="panel-title">MINI JCW 91+ Fuel Model</h2>
            <p className="panel-subtitle">
              {VEHICLE_SPECS.tankGallons} gal tank · {VEHICLE_SPECS.minOctane} · Flag &lt;25%
              (~4.0 gal)
            </p>
          </div>
          <FuelIcon size={22} className="icon-accent" />
        </div>

        <div className="mpg-selector-block">
          <span className="field-label">Select Mountain / Headwind MPG</span>
          <div className="segmented-row" role="group" aria-label="MPG preset selector">
            {MPG_PRESETS.map((preset) => {
              const active = mpg === preset;
              return (
                <button
                  key={preset}
                  id={`btn-mpg-${preset}`}
                  type="button"
                  className={`seg-btn ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onChangeMpg(preset)}
                >
                  {preset} mpg
                </button>
              );
            })}
          </div>
        </div>

        <div className="range-summary-grid">
          <div className="range-box">
            <span className="range-label">100% Tank Range</span>
            <span className="range-val">{fullRangeMiles} mi</span>
            <span className="range-sub">{VEHICLE_SPECS.tankGallons} gal @ {mpg} mpg</span>
          </div>
          <div className="range-box">
            <span className="range-label">Safe Range (to 25%)</span>
            <span className="range-val tone-good">{safeRangeMiles} mi</span>
            <span className="range-sub">Leaves ~4.0 gal reserve</span>
          </div>
        </div>
      </div>

      {/* Remote Stretch Alert */}
      {(route.remoteFuelSummary || flaggedLegs.length > 0) && (
        <div className={`fuel-alert-card ${flaggedLegs.length > 0 ? 'is-danger' : 'is-warn'}`}>
          <div className="fuel-alert-head">
            <AlertTriangleIcon size={18} />
            <strong>
              {flaggedLegs.length > 0
                ? `${flaggedLegs.length} Leg${flaggedLegs.length > 1 ? 's' : ''} Below 25% Reserve at ${mpg} MPG`
                : 'Remote 91+ Octane Advisory'}
            </strong>
          </div>
          {route.remoteFuelSummary && <p>{route.remoteFuelSummary}</p>}
          {flaggedLegs.length > 0 && (
            <p className="fuel-alert-highlight">
              Flagged:{' '}
              {flaggedLegs
                .map(
                  (l) =>
                    `${l.fromStopName} → ${l.stop.name} (${l.milesSinceLastFill} mi · arrives ${Math.round(
                      l.arrivalPct
                    )}% / ${l.arrivalGallons.toFixed(1)} gal)`
                )
                .join('; ')}
            </p>
          )}
        </div>
      )}

      {/* Live Dash Gauge Check */}
      <div className="panel-card">
        <div className="panel-card-head">
          <div>
            <h2 className="panel-title">Live Dash Gauge Check</h2>
            <p className="panel-subtitle">
              Enter your current MINI gauge reading to check buffer to the next Top Tier 91 stop
            </p>
          </div>
        </div>

        <div className="gauge-controls">
          <label className="select-field" htmlFor="select-gauge-stop">
            <span className="field-label">Current Stop / Position</span>
            <select
              id="select-gauge-stop"
              className="native-select"
              value={dashGaugeStopId}
              onChange={(e) => onChangeDashGaugeStopId(e.target.value)}
            >
              {route.stops.slice(0, -1).map((stop) => (
                <option key={stop.id} value={stop.id}>
                  {stop.name} ({stop.cumulativeMiles} mi)
                </option>
              ))}
            </select>
          </label>

          {/* MINI 8-Bar Quick Selector */}
          <div className="mini-bars-block">
            <div className="slider-header">
              <span className="field-label">MINI Dash Fuel Bars (1/8 to 8/8)</span>
              <span className="gauge-readout-big">
                {Math.round(dashGaugePct)}% · {gaugeCheck.gallonsRemaining.toFixed(1)} gal
              </span>
            </div>

            <div className="mini-bars-row" role="group" aria-label="Fuel gauge eighth-tank bars">
              {MINI_BARS.map((bar) => {
                const pct = Math.round((bar / 8) * 100);
                const filled = dashGaugePct >= pct - 6;
                return (
                  <button
                    key={bar}
                    type="button"
                    className={`mini-bar-btn ${filled ? 'is-filled' : ''} ${
                      bar <= 2 && filled
                        ? 'is-low'
                        : bar <= 4 && filled
                          ? 'is-mid'
                          : ''
                    }`}
                    onClick={() => onChangeDashGaugePct(pct)}
                    aria-label={`Set fuel gauge to ${bar} of 8 bars (${pct}%)`}
                  >
                    <span className="mini-bar-pip" />
                    <span className="mini-bar-num">{bar}/8</span>
                  </button>
                );
              })}
            </div>

            <input
              id="slider-dash-gauge"
              type="range"
              min={5}
              max={100}
              step={1}
              value={dashGaugePct}
              onChange={(e) => onChangeDashGaugePct(Number(e.target.value))}
              className="fuel-slider"
              aria-label="Fine-tune current fuel tank percentage"
            />
          </div>
        </div>

        {/* Live Gauge Projection Output */}
        {gaugeCheck.nextFuelStop ? (
          <div className={`gauge-result-box status-${gaugeCheck.status}`}>
            <div className="gauge-result-head">
              <span className="gauge-dest-label">
                Next Verified 91+ Stop:{' '}
                <strong>{gaugeCheck.nextFuelStop.name}</strong> ({gaugeCheck.milesToNextFuel}{' '}
                mi ahead)
              </span>
              <span className={`gauge-status-pill pill-${gaugeCheck.status}`}>
                {gaugeCheck.status === 'safe'
                  ? 'SAFE'
                  : gaugeCheck.status === 'caution'
                    ? 'BELOW 25%'
                    : 'CRITICAL'}
              </span>
            </div>

            <div className="gauge-metrics-grid">
              <div className="gm-cell">
                <span className="gm-label">Projected Arrival</span>
                <span className="gm-val">
                  {Math.max(0, Math.round(gaugeCheck.projectedArrivalPct))}% (
                  {Math.max(0, gaugeCheck.projectedArrivalGallons).toFixed(1)} gal)
                </span>
              </div>
              <div className="gm-cell">
                <span className="gm-label">Buffer to 25% Floor</span>
                <span className="gm-val">
                  {gaugeCheck.bufferTo25PctMiles >= 0
                    ? `+${Math.round(gaugeCheck.bufferTo25PctMiles)} mi`
                    : `${Math.round(gaugeCheck.bufferTo25PctMiles)} mi short`}
                </span>
              </div>
              <div className="gm-cell">
                <span className="gm-label">Buffer to Empty</span>
                <span className="gm-val">
                  {gaugeCheck.bufferToEmptyMiles >= 0
                    ? `+${Math.round(gaugeCheck.bufferToEmptyMiles)} mi`
                    : `EMPTY (${Math.round(gaugeCheck.bufferToEmptyMiles)} mi)`}
                </span>
              </div>
              <div className="gm-cell">
                <span className="gm-label">Current Range @ {mpg}</span>
                <span className="gm-val">{Math.round(gaugeCheck.totalRangeMiles)} mi</span>
              </div>
            </div>
          </div>
        ) : (
          <div className="gauge-result-box status-safe">
            <p>You are at the final destination.</p>
          </div>
        )}
      </div>

      {/* Leg-by-Leg Fuel Projection Table */}
      <div className="panel-card">
        <div className="panel-card-head">
          <div>
            <h2 className="panel-title">Leg-by-Leg Fuel Projection</h2>
            <p className="panel-subtitle">
              {route.shortName} · Assumes 100% Top Tier 91+ fills at marked fuel stops
            </p>
          </div>
        </div>

        <div className="fuel-table-wrap">
          <table className="fuel-table">
            <thead>
              <tr>
                <th>Stop</th>
                <th>Since Fill</th>
                <th>Used</th>
                <th>Arrival Tank</th>
              </tr>
            </thead>
            <tbody>
              {projections.map((leg) => {
                const isStart = leg.stop.role === 'start';
                const pctRounded = Math.round(leg.arrivalPct);
                return (
                  <tr
                    key={leg.stop.id}
                    className={
                      leg.isCritical
                        ? 'row-critical'
                        : leg.isBelowReserve
                          ? 'row-warn'
                          : ''
                    }
                  >
                    <td>
                      <div className="ft-stop-name">{leg.stop.name}</div>
                      <div className="ft-stop-meta">
                        {isStart ? (
                          <span className="ft-badge ft-badge-fill">Start 100%</span>
                        ) : leg.refillsHere ? (
                          <span className="ft-badge ft-badge-fill">Fill 91+ Here</span>
                        ) : !leg.stop.hasTopTier91 ? (
                          <span className="ft-badge ft-badge-no91">No 91 Reliance</span>
                        ) : (
                          <span className="ft-badge ft-badge-pass">Pass-through</span>
                        )}
                      </div>
                    </td>
                    <td className="num-cell">
                      {isStart ? '—' : `${leg.milesSinceLastFill} mi`}
                    </td>
                    <td className="num-cell">
                      {isStart ? '—' : `${leg.gallonsUsedSinceFill.toFixed(1)} g`}
                    </td>
                    <td className="num-cell">
                      <div className="ft-arrival-cell">
                        <span
                          className={`ft-pct ${
                            leg.isCritical
                              ? 'tone-danger'
                              : leg.isBelowReserve
                                ? 'tone-warn'
                                : 'tone-good'
                          }`}
                        >
                          {pctRounded}% ({leg.arrivalGallons.toFixed(1)}g)
                        </span>
                        <div className="mini-fuel-track">
                          <div
                            className={`mini-fuel-fill ${
                              leg.isCritical
                                ? 'fill-danger'
                                : leg.isBelowReserve
                                  ? 'fill-warn'
                                  : 'fill-good'
                            }`}
                            style={{ width: `${Math.max(4, Math.min(100, pctRounded))}%` }}
                          />
                        </div>
                        {leg.isBelowReserve && (
                          <span className="ft-reserve-flag">&lt;25% RESERVE</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
