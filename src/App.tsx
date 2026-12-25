import { useEffect, useMemo, useState } from 'react';
import { DrivingHud } from './components/DrivingHud';
import { FuelTab } from './components/FuelTab';
import { FuelIcon, RouteIcon, ShieldCheckIcon } from './components/Icons';
import { NavChooserModal, type NavTarget } from './components/NavChooserModal';
import { PrepTab } from './components/PrepTab';
import { RoutePickerModal } from './components/RoutePickerModal';
import { RouteTab } from './components/RouteTab';
import { SyncImportModal, SyncModal } from './components/SyncModal';
import { getCheckInKey, getMealSelectionKey, ROUTES } from './data/routes';
import type {
  FoodOption,
  MealSlot,
  MpgPreset,
  NavAppPref,
  RouteId,
  RouteStop,
  TabId,
  TripState,
} from './types';
import { computeFuelProjections } from './utils/fuel';
import { getNavAppLabel } from './utils/navigation';
import { getDefaultTripState, loadTripState, saveTripState } from './utils/storage';
import {
  clearSyncParamFromUrl,
  decodeSyncToken,
  extractSyncTokenFromLocation,
  type DecodedSyncState,
} from './utils/sync';
import { computeDogTimerStatus, computeRouteSchedule } from './utils/time';

export default function App() {
  const [state, setState] = useState<TripState>(() => loadTripState());
  const [activeTab, setActiveTab] = useState<TabId>('route');
  const [routePickerOpen, setRoutePickerOpen] = useState(false);
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [navTarget, setNavTarget] = useState<NavTarget | null>(null);
  const [incomingSync, setIncomingSync] = useState<DecodedSyncState | null>(() => {
    const token = extractSyncTokenFromLocation();
    return token ? decodeSyncToken(token) : null;
  });
  const [dogResetPromptStop, setDogResetPromptStop] = useState<RouteStop | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [isOffline, setIsOffline] = useState(() =>
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [swReady, setSwReady] = useState(false);

  // Persist every state change to localStorage
  useEffect(() => {
    saveTripState(state);
  }, [state]);

  // Tick every 15 seconds to keep the 4-hour dog timer fresh
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    return () => window.clearInterval(id);
  }, []);

  // Listen for online/offline transitions
  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Register Service Worker, bypass HTTP cache on SW checks, and auto-reload on upgrade
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let mounted = true;
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    const swUrl = new URL('./sw.js', window.location.href).href;

    const onControllerChange = () => {
      if (hadController && !reloaded) {
        reloaded = true;
        window.location.reload();
      }
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);

    let registration: ServiceWorkerRegistration | null = null;
    const checkUpdate = () => {
      if (document.visibilityState === 'visible' && registration) {
        registration.update().catch(() => {});
      }
    };
    document.addEventListener('visibilitychange', checkUpdate);

    navigator.serviceWorker
      .register(swUrl, { updateViaCache: 'none' })
      .then((reg) => {
        registration = reg;
        reg.update().catch(() => {});
        if (mounted && (reg.active || navigator.serviceWorker.controller)) {
          setSwReady(true);
        }
        return navigator.serviceWorker.ready;
      })
      .then(() => {
        if (mounted) setSwReady(true);
      })
      .catch(() => {
        // Ignore SW errors in restricted environments
      });

    return () => {
      mounted = false;
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
      document.removeEventListener('visibilitychange', checkUpdate);
    };
  }, []);

  // Detect sync link pasted/navigated via hashchange
  useEffect(() => {
    const onHashChange = () => {
      const token = extractSyncTokenFromLocation();
      if (!token) return;
      const decoded = decodeSyncToken(token);
      if (decoded) {
        setIncomingSync(decoded);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((cur) => (cur === msg ? null : cur));
    }, 3000);
  };

  const route = ROUTES[state.selectedRoute];
  const activeBufferMinutes = state.buffers[state.selectedRoute] ?? 0;

  const scheduleSummary = useMemo(
    () =>
      computeRouteSchedule(
        route,
        state.departureTime,
        activeBufferMinutes,
        state.checkIns
      ),
    [route, state.departureTime, activeBufferMinutes, state.checkIns]
  );

  const fuelProjections = useMemo(
    () => computeFuelProjections(route, state.mpg),
    [route, state.mpg]
  );

  const hasFuelWarning = useMemo(
    () => fuelProjections.some((p) => p.isBelowReserve),
    [fuelProjections]
  );

  const dogStatus = useMemo(
    () => computeDogTimerStatus(state.dogTimerStartMs, nowMs),
    [state.dogTimerStartMs, nowMs]
  );

  const handleSelectRoute = (nextRouteId: RouteId) => {
    const nextStops = ROUTES[nextRouteId].stops;
    const keepGaugeStop = nextStops.some((s) => s.id === state.dashGaugeStopId)
      ? state.dashGaugeStopId
      : nextStops[1]?.id ?? nextStops[0].id;

    setState((prev) => ({
      ...prev,
      selectedRoute: nextRouteId,
      dashGaugeStopId: keepGaugeStop,
    }));
    setDogResetPromptStop(null);
    showToast(`Active route: ${ROUTES[nextRouteId].shortName}`);
  };

  const handleChangeDepartureTime = (departureTime: string) => {
    setState((prev) => ({ ...prev, departureTime }));
  };

  const handleChangeBuffer = (minutes: number) => {
    setState((prev) => ({
      ...prev,
      buffers: {
        ...prev.buffers,
        [prev.selectedRoute]: minutes,
      },
    }));
  };

  const handleChangeMpg = (mpg: MpgPreset) => {
    setState((prev) => ({ ...prev, mpg }));
  };

  const handleChangeNavApp = (navApp: NavAppPref) => {
    setState((prev) => ({ ...prev, navApp }));
    showToast(`Nav links: ${getNavAppLabel(navApp)}`);
  };

  const handleSelectMeal = (slot: MealSlot, option: FoodOption) => {
    const selKey = getMealSelectionKey(state.selectedRoute, slot);
    const alreadyPicked = state.selectedMeals[selKey] === option.id;
    setState((prev) => {
      const nextMeals = { ...prev.selectedMeals };
      if (alreadyPicked) {
        delete nextMeals[selKey];
      } else {
        nextMeals[selKey] = option.id;
      }
      return { ...prev, selectedMeals: nextMeals };
    });
    showToast(
      alreadyPicked ? `Cleared ${slot} pick.` : `Selected ${option.name} (${slot})`
    );
  };

  const handleResetDogTimer = () => {
    const now = Date.now();
    setNowMs(now);
    setState((prev) => ({ ...prev, dogTimerStartMs: now }));
    setDogResetPromptStop(null);
    showToast('4-hour dog break timer reset.');
  };

  const handleToggleCheckIn = (stop: RouteStop, field: 'arrivedAt' | 'departedAt') => {
    const key = getCheckInKey(state.selectedRoute, stop.id, stop.sharedKey);
    const now = Date.now();
    const existing = state.checkIns[key] ?? {};
    const isCheckingOn = existing[field] == null;

    setNowMs(now);
    setState((prev) => {
      const prevEntry = prev.checkIns[key] ?? {};
      const nextEntry = {
        ...prevEntry,
        [field]: isCheckingOn ? now : undefined,
      };
      const nextCheckIns = { ...prev.checkIns, [key]: nextEntry };

      const shouldAutoStartDog =
        isCheckingOn &&
        field === 'departedAt' &&
        stop.role === 'start' &&
        prev.dogTimerStartMs === null;

      return {
        ...prev,
        checkIns: nextCheckIns,
        dogTimerStartMs: shouldAutoStartDog ? now : prev.dogTimerStartMs,
      };
    });

    if (isCheckingOn && field === 'departedAt' && stop.isDogFriendly) {
      if (stop.role === 'start' && state.dogTimerStartMs === null) {
        showToast('Departed Scottsdale — 4h dog timer started.');
      } else {
        setDogResetPromptStop(stop);
      }
    }
  };

  const handleToggleChecklistItem = (id: string) => {
    setState((prev) => ({
      ...prev,
      checklist: {
        ...prev.checklist,
        [id]: !prev.checklist[id],
      },
    }));
  };

  const handleConfirmSyncImport = (incoming: DecodedSyncState) => {
    const nextStops = ROUTES[incoming.selectedRoute].stops;
    setNowMs(Date.now());
    setState((prev) => ({
      ...prev,
      selectedRoute: incoming.selectedRoute,
      departureTime: incoming.departureTime,
      mpg: incoming.mpg,
      buffers: incoming.buffers,
      dogTimerStartMs: incoming.dogTimerStartMs,
      checkIns: incoming.checkIns,
      selectedMeals: incoming.selectedMeals ?? prev.selectedMeals,
      dashGaugeStopId: nextStops.some((s) => s.id === prev.dashGaugeStopId)
        ? prev.dashGaugeStopId
        : nextStops[1]?.id ?? nextStops[0].id,
    }));
    setIncomingSync(null);
    clearSyncParamFromUrl();
    showToast(`Synced ${ROUTES[incoming.selectedRoute].shortName} from Co-Pilot.`);
  };

  const handleCancelSyncImport = () => {
    setIncomingSync(null);
    clearSyncParamFromUrl();
  };

  const handleResetCheckIns = () => {
    setState((prev) => ({
      ...prev,
      checkIns: {},
      dogTimerStartMs: null,
    }));
    setDogResetPromptStop(null);
    showToast('Check-ins & dog timer cleared.');
  };

  const handleResetAll = () => {
    const fresh = getDefaultTripState();
    setState(fresh);
    setDogResetPromptStop(null);
    showToast('All trip data reset to defaults.');
  };

  const handleSelectTab = (tab: TabId) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="app-shell" data-route={state.selectedRoute}>
      <DrivingHud
        route={route}
        departureTime={state.departureTime}
        onChangeDepartureTime={handleChangeDepartureTime}
        onOpenRoutePicker={() => setRoutePickerOpen(true)}
        onOpenSync={() => setSyncModalOpen(true)}
        driftMinutes={scheduleSummary.driftMinutes}
        driftSourceStopName={scheduleSummary.driftSourceStopName}
        projectedDenverArrivalMinutes={scheduleSummary.projectedDenverArrivalMinutes}
        dogStatus={dogStatus}
        onResetDogTimer={handleResetDogTimer}
        isOffline={isOffline}
        swReady={swReady}
      />

      <main className="main-content">
        {activeTab === 'route' && (
          <RouteTab
            route={route}
            activeBufferMinutes={activeBufferMinutes}
            onChangeBuffer={handleChangeBuffer}
            schedules={scheduleSummary.schedules}
            driftMinutes={scheduleSummary.driftMinutes}
            checkIns={state.checkIns}
            fuelProjections={fuelProjections}
            onToggleCheckIn={handleToggleCheckIn}
            onOpenRoutePicker={() => setRoutePickerOpen(true)}
            dogResetPromptStop={dogResetPromptStop}
            onConfirmDogResetPrompt={handleResetDogTimer}
            onDismissDogResetPrompt={() => setDogResetPromptStop(null)}
            selectedMeals={state.selectedMeals}
            onSelectMeal={handleSelectMeal}
            navApp={state.navApp}
            onChangeNavApp={handleChangeNavApp}
            onRequestNavigate={(target) => setNavTarget(target)}
          />
        )}

        {activeTab === 'fuel' && (
          <FuelTab
            route={route}
            mpg={state.mpg}
            onChangeMpg={handleChangeMpg}
            projections={fuelProjections}
            dashGaugePct={state.dashGaugePct}
            dashGaugeStopId={state.dashGaugeStopId}
            onChangeDashGaugePct={(pct) =>
              setState((prev) => ({ ...prev, dashGaugePct: pct }))
            }
            onChangeDashGaugeStopId={(stopId) =>
              setState((prev) => ({ ...prev, dashGaugeStopId: stopId }))
            }
          />
        )}

        {activeTab === 'prep' && (
          <PrepTab
            checklist={state.checklist}
            onToggleChecklistItem={handleToggleChecklistItem}
            onResetCheckIns={handleResetCheckIns}
            onResetAll={handleResetAll}
            isOffline={isOffline}
            swReady={swReady}
          />
        )}
      </main>

      {/* Bottom Sticky Tab Bar */}
      <nav className="bottom-nav" aria-label="Primary navigation">
        <div className="bottom-nav-inner">
          <button
            id="tab-btn-route"
            type="button"
            className={`nav-tab ${activeTab === 'route' ? 'is-active' : ''}`}
            onClick={() => handleSelectTab('route')}
          >
            <RouteIcon size={21} />
            <span>Route</span>
          </button>

          <button
            id="tab-btn-fuel"
            type="button"
            className={`nav-tab ${activeTab === 'fuel' ? 'is-active' : ''}`}
            onClick={() => handleSelectTab('fuel')}
          >
            <span className="nav-icon-wrap">
              <FuelIcon size={21} />
              {hasFuelWarning && <span className="nav-alert-dot" aria-label="Fuel reserve warning" />}
            </span>
            <span>Fuel (91+)</span>
          </button>

          <button
            id="tab-btn-prep"
            type="button"
            className={`nav-tab ${activeTab === 'prep' ? 'is-active' : ''}`}
            onClick={() => handleSelectTab('prep')}
          >
            <ShieldCheckIcon size={21} />
            <span>Conditions &amp; Prep</span>
          </button>
        </div>
      </nav>

      {/* Modals */}
      <RoutePickerModal
        isOpen={routePickerOpen}
        selectedRoute={state.selectedRoute}
        onSelectRoute={handleSelectRoute}
        onClose={() => setRoutePickerOpen(false)}
      />

      <SyncModal
        isOpen={syncModalOpen}
        state={state}
        onClose={() => setSyncModalOpen(false)}
        onTriggerImport={(decoded) => setIncomingSync(decoded)}
      />

      <SyncImportModal
        incoming={incomingSync}
        onConfirmImport={handleConfirmSyncImport}
        onCancel={handleCancelSyncImport}
      />

      <NavChooserModal
        target={navTarget}
        navApp={state.navApp}
        onChangeNavApp={handleChangeNavApp}
        onClose={() => setNavTarget(null)}
      />

      {/* Ephemeral Toast */}
      {toastMessage && (
        <div className="toast-banner" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
