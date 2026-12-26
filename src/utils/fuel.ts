import { VEHICLE_SPECS } from '../data/routes';
import type { FuelLegProjection, MpgPreset, RouteDefinition, RouteStop } from '../types';

export function computeFuelProjections(
  route: RouteDefinition,
  mpg: MpgPreset
): FuelLegProjection[] {
  const tank = VEHICLE_SPECS.tankGallons;
  const projections: FuelLegProjection[] = [];

  let lastFillMiles = 0;
  let lastFillStopName = route.stops[0]?.name ?? 'Start';

  for (let i = 0; i < route.stops.length; i++) {
    const stop = route.stops[i];
    if (i === 0) {
      projections.push({
        stop,
        milesSinceLastFill: 0,
        gallonsUsedSinceFill: 0,
        arrivalGallons: tank,
        arrivalPct: 100,
        isBelowReserve: false,
        isCritical: false,
        refillsHere: true,
        fromStopName: stop.name,
      });
      lastFillMiles = stop.cumulativeMiles;
      lastFillStopName = stop.name;
      continue;
    }

    const milesSinceLastFill = Math.max(0, stop.cumulativeMiles - lastFillMiles);
    const gallonsUsedSinceFill = milesSinceLastFill / mpg;
    const arrivalGallons = Math.max(0, tank - gallonsUsedSinceFill);
    const arrivalPct = (arrivalGallons / tank) * 100;
    const isBelowReserve = arrivalPct < VEHICLE_SPECS.reservePctThreshold;
    const isCritical = arrivalPct < 15;

    projections.push({
      stop,
      milesSinceLastFill,
      gallonsUsedSinceFill,
      arrivalGallons,
      arrivalPct,
      isBelowReserve,
      isCritical,
      refillsHere: stop.isFuelFillStop,
      fromStopName: lastFillStopName,
    });

    if (stop.isFuelFillStop) {
      lastFillMiles = stop.cumulativeMiles;
      lastFillStopName = stop.name;
    }
  }

  return projections;
}

export interface DashGaugeCheckResult {
  currentStop: RouteStop;
  nextFuelStop: RouteStop | null;
  gallonsRemaining: number;
  totalRangeMiles: number;
  safeRangeTo25PctMiles: number;
  milesToNextFuel: number;
  projectedArrivalGallons: number;
  projectedArrivalPct: number;
  /** Miles of range remaining ABOVE empty at arrival */
  bufferToEmptyMiles: number;
  /** Miles of range remaining ABOVE the 25% reserve floor at arrival */
  bufferTo25PctMiles: number;
  status: 'safe' | 'caution' | 'danger' | 'arrived';
}

export function computeDashGaugeCheck(
  route: RouteDefinition,
  currentStopId: string,
  gaugePct: number,
  mpg: MpgPreset
): DashGaugeCheckResult {
  const tank = VEHICLE_SPECS.tankGallons;
  const reserveGal = VEHICLE_SPECS.reserveGallonsThreshold;

  const idx = Math.max(
    0,
    route.stops.findIndex((s) => s.id === currentStopId)
  );
  const currentStop = route.stops[idx] ?? route.stops[0];

  // Find next planned Top Tier 91 fill stop after currentStop (falling back to any 91 stop or destination)
  let nextFuelStop: RouteStop | null = null;
  for (let i = idx + 1; i < route.stops.length; i++) {
    if (route.stops[i].isFuelFillStop) {
      nextFuelStop = route.stops[i];
      break;
    }
  }
  if (!nextFuelStop) {
    for (let i = idx + 1; i < route.stops.length; i++) {
      if (route.stops[i].hasTopTier91) {
        nextFuelStop = route.stops[i];
        break;
      }
    }
  }
  if (!nextFuelStop && idx < route.stops.length - 1) {
    nextFuelStop = route.stops[route.stops.length - 1];
  }

  const clampedPct = Math.max(0, Math.min(100, gaugePct));
  const gallonsRemaining = (clampedPct / 100) * tank;
  const totalRangeMiles = gallonsRemaining * mpg;
  const safeRangeTo25PctMiles = Math.max(0, (gallonsRemaining - reserveGal) * mpg);

  if (!nextFuelStop) {
    return {
      currentStop,
      nextFuelStop: null,
      gallonsRemaining,
      totalRangeMiles,
      safeRangeTo25PctMiles,
      milesToNextFuel: 0,
      projectedArrivalGallons: gallonsRemaining,
      projectedArrivalPct: clampedPct,
      bufferToEmptyMiles: totalRangeMiles,
      bufferTo25PctMiles: safeRangeTo25PctMiles,
      status: 'arrived',
    };
  }

  const milesToNextFuel = Math.max(
    0,
    nextFuelStop.cumulativeMiles - currentStop.cumulativeMiles
  );
  const gallonsNeeded = milesToNextFuel / mpg;
  const projectedArrivalGallons = gallonsRemaining - gallonsNeeded;
  const projectedArrivalPct = (projectedArrivalGallons / tank) * 100;
  const bufferToEmptyMiles = projectedArrivalGallons * mpg;
  const bufferTo25PctMiles = (projectedArrivalGallons - reserveGal) * mpg;

  let status: DashGaugeCheckResult['status'] = 'safe';
  if (projectedArrivalPct < 15) {
    status = 'danger';
  } else if (projectedArrivalPct < VEHICLE_SPECS.reservePctThreshold) {
    status = 'caution';
  }

  return {
    currentStop,
    nextFuelStop,
    gallonsRemaining,
    totalRangeMiles,
    safeRangeTo25PctMiles,
    milesToNextFuel,
    projectedArrivalGallons,
    projectedArrivalPct,
    bufferToEmptyMiles,
    bufferTo25PctMiles,
    status,
  };
}
