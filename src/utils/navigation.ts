import type { NavAppPref } from '../types';

export interface NavProviderOption {
  id: Exclude<NavAppPref, 'ask'>;
  name: string;
  subtitle: string;
  buildUrl: (destination: string) => string;
}

export const NAV_PROVIDERS: NavProviderOption[] = [
  {
    id: 'google',
    name: 'Google Maps',
    subtitle: 'Universal link · iOS & Android',
    buildUrl: (destination) =>
      `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`,
  },
  {
    id: 'waze',
    name: 'Waze',
    subtitle: 'Universal link · Live traffic & hazards',
    buildUrl: (destination) =>
      `https://waze.com/ul?q=${encodeURIComponent(destination)}&navigate=yes`,
  },
  {
    id: 'apple',
    name: 'Apple Maps',
    subtitle: 'Universal link · Native iPhone & CarPlay',
    buildUrl: (destination) =>
      `https://maps.apple.com/?daddr=${encodeURIComponent(destination)}&dirflg=d`,
  },
  {
    id: 'geo',
    name: 'System Default (geo:)',
    subtitle: 'Android app chooser (Waze / OsmAnd / Maps)',
    buildUrl: (destination) => `geo:0,0?q=${encodeURIComponent(destination)}`,
  },
];

export function buildNavUrl(app: Exclude<NavAppPref, 'ask'>, destination: string): string {
  const provider = NAV_PROVIDERS.find((p) => p.id === app) ?? NAV_PROVIDERS[0];
  return provider.buildUrl(destination);
}

export function getNavAppLabel(pref: NavAppPref): string {
  switch (pref) {
    case 'google':
      return 'Google Maps';
    case 'waze':
      return 'Waze';
    case 'apple':
      return 'Apple Maps';
    case 'geo':
      return 'System (geo:)';
    case 'ask':
    default:
      return 'Universal Picker';
  }
}
