import { useState } from 'react';
import type { NavAppPref } from '../types';
import { NAV_PROVIDERS } from '../utils/navigation';
import { CheckIcon, CloseIcon, CopyIcon, NavigationIcon } from './Icons';

export interface NavTarget {
  label: string;
  destination: string;
}

interface NavChooserModalProps {
  target: NavTarget | null;
  navApp: NavAppPref;
  onChangeNavApp: (pref: NavAppPref) => void;
  onClose: () => void;
}

const PREF_OPTIONS: { id: NavAppPref; label: string }[] = [
  { id: 'ask', label: 'Ask' },
  { id: 'google', label: 'Google' },
  { id: 'waze', label: 'Waze' },
  { id: 'apple', label: 'Apple' },
  { id: 'geo', label: 'geo:' },
];

export function NavChooserModal({
  target,
  navApp,
  onChangeNavApp,
  onClose,
}: NavChooserModalProps) {
  const [copied, setCopied] = useState(false);

  if (!target) return null;

  const handleCopyAddress = async () => {
    try {
      await navigator.clipboard.writeText(target.destination);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = target.destination;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nav-chooser-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet modal-sheet-compact">
        <div className="modal-header">
          <div>
            <h2 id="nav-chooser-title" className="modal-title">
              Open Navigation
            </h2>
            <p className="modal-subtitle">{target.label}</p>
          </div>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            aria-label="Close navigation chooser"
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="nav-target-box">
          <NavigationIcon size={16} className="icon-accent" />
          <span>{target.destination}</span>
        </div>

        <div className="nav-provider-list">
          {NAV_PROVIDERS.map((provider) => {
            const href = provider.buildUrl(target.destination);
            const isGeo = provider.id === 'geo';
            return (
              <a
                key={provider.id}
                id={`nav-launch-${provider.id}`}
                href={href}
                target={isGeo ? undefined : '_blank'}
                rel={isGeo ? undefined : 'noopener noreferrer'}
                className={`nav-provider-btn nav-provider-${provider.id}`}
                onClick={() => onClose()}
              >
                <div className="nav-provider-text">
                  <strong>{provider.name}</strong>
                  <span>{provider.subtitle}</span>
                </div>
                <span className="nav-provider-arrow">Go ↗</span>
              </a>
            );
          })}

          <button
            id="nav-copy-address"
            type="button"
            className="btn-secondary-full"
            onClick={handleCopyAddress}
          >
            {copied ? <CheckIcon size={17} /> : <CopyIcon size={17} />}
            <span>{copied ? 'Address Copied' : 'Copy Address (CarPlay / MINI Nav)'}</span>
          </button>
        </div>

        <div className="nav-pref-bar">
          <span className="field-label">Default Tap Behavior</span>
          <div className="segmented-row nav-pref-row" role="group" aria-label="Default navigation app">
            {PREF_OPTIONS.map((opt) => {
              const active = navApp === opt.id;
              return (
                <button
                  key={opt.id}
                  id={`btn-navpref-${opt.id}`}
                  type="button"
                  className={`seg-btn seg-btn-sm ${active ? 'is-active' : ''}`}
                  aria-pressed={active}
                  onClick={() => onChangeNavApp(opt.id)}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
