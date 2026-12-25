import { useMemo, useState } from 'react';
import { ROUTES } from '../data/routes';
import type { TripState } from '../types';
import {
  buildSyncUrl,
  decodeSyncToken,
  type DecodedSyncState,
} from '../utils/sync';
import { formatEpochToClock, formatMinutesToClock, parseTimeToMinutes } from '../utils/time';
import { CheckIcon, CloseIcon, CopyIcon, ShareIcon } from './Icons';
import { QrCodeSvg } from './QrCodeSvg';

interface SyncModalProps {
  isOpen: boolean;
  state: TripState;
  onClose: () => void;
  onTriggerImport: (decoded: DecodedSyncState) => void;
}

export function SyncModal({
  isOpen,
  state,
  onClose,
  onTriggerImport,
}: SyncModalProps) {
  const [copied, setCopied] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const [pasteInput, setPasteInput] = useState('');
  const [pasteError, setPasteError] = useState<string | null>(null);

  const syncUrl = useMemo(() => (isOpen ? buildSyncUrl(state) : ''), [isOpen, state]);

  if (!isOpen) return null;

  const route = ROUTES[state.selectedRoute];
  const activeCheckIns = Object.values(state.checkIns).filter(
    (c) => c.arrivedAt != null || c.departedAt != null
  ).length;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(syncUrl);
      setCopied(true);
      setShareNote('Sync link copied to clipboard.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // Fallback textarea selection
      const ta = document.createElement('textarea');
      ta.value = syncUrl;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopied(true);
      setShareNote('Sync link copied.');
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleShare = async () => {
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: 'PHX → DEN Co-Pilot Trip Sync',
          text: `Sync ${route.shortName} trip state (Depart ${formatMinutesToClock(parseTimeToMinutes(state.departureTime))}, ${state.mpg} MPG)`,
          url: syncUrl,
        });
        setShareNote('Shared with Co-Pilot.');
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }
    await handleCopy();
  };

  const handlePasteImport = () => {
    const decoded = decodeSyncToken(pasteInput);
    if (!decoded) {
      setPasteError('Invalid sync link or code. Paste the full link from the other phone.');
      return;
    }
    setPasteError(null);
    setPasteInput('');
    onClose();
    onTriggerImport(decoded);
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-sheet">
        <div className="modal-header">
          <div>
            <h2 id="sync-modal-title" className="modal-title">
              Sync with Co-Pilot
            </h2>
            <p className="modal-subtitle">
              100% offline phone-to-phone sync — no backend needed
            </p>
          </div>
          <button
            type="button"
            className="btn-icon-close"
            onClick={onClose}
            aria-label="Close sync modal"
          >
            <CloseIcon size={20} />
          </button>
        </div>

        <div className="sync-qr-section">
          <QrCodeSvg value={syncUrl} size={216} />
          <p className="sync-qr-hint">
            Point the other phone&apos;s camera at this QR code to align route, departure,
            check-ins, dog timer &amp; MPG in seconds.
          </p>
        </div>

        <div className="sync-snapshot">
          <div className="snapshot-item">
            <span className="snapshot-k">Route</span>
            <span className="snapshot-v">{route.shortName}</span>
          </div>
          <div className="snapshot-item">
            <span className="snapshot-k">Depart</span>
            <span className="snapshot-v">
              {formatMinutesToClock(parseTimeToMinutes(state.departureTime))}
            </span>
          </div>
          <div className="snapshot-item">
            <span className="snapshot-k">MPG</span>
            <span className="snapshot-v">{state.mpg} mpg</span>
          </div>
          <div className="snapshot-item">
            <span className="snapshot-k">Check-ins</span>
            <span className="snapshot-v">{activeCheckIns}</span>
          </div>
        </div>

        <div className="sync-actions">
          <button
            id="btn-share-sync-link"
            type="button"
            className="btn-primary-full"
            onClick={handleShare}
          >
            <ShareIcon size={18} />
            <span>Copy / Share Sync Link</span>
          </button>
          <button
            id="btn-copy-sync-link"
            type="button"
            className="btn-secondary-full"
            onClick={handleCopy}
          >
            {copied ? <CheckIcon size={18} /> : <CopyIcon size={18} />}
            <span>{copied ? 'Link Copied' : 'Copy Raw URL'}</span>
          </button>
        </div>

        {shareNote && <p className="sync-feedback">{shareNote}</p>}

        <div className="sync-paste-box">
          <label htmlFor="input-paste-sync" className="sync-paste-label">
            Or paste a sync link received by AirDrop / text:
          </label>
          <div className="sync-paste-row">
            <input
              id="input-paste-sync"
              type="text"
              className="text-input"
              placeholder="Paste #sync=... URL"
              value={pasteInput}
              onChange={(e) => {
                setPasteInput(e.target.value);
                if (pasteError) setPasteError(null);
              }}
            />
            <button
              type="button"
              className="btn-secondary-inline"
              onClick={handlePasteImport}
              disabled={!pasteInput.trim()}
            >
              Load
            </button>
          </div>
          {pasteError && <p className="form-error">{pasteError}</p>}
        </div>
      </div>
    </div>
  );
}

interface SyncImportModalProps {
  incoming: DecodedSyncState | null;
  onConfirmImport: (incoming: DecodedSyncState) => void;
  onCancel: () => void;
}

export function SyncImportModal({
  incoming,
  onConfirmImport,
  onCancel,
}: SyncImportModalProps) {
  if (!incoming) return null;

  const route = ROUTES[incoming.selectedRoute];

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-import-title"
    >
      <div className="modal-sheet modal-sheet-compact">
        <div className="modal-header">
          <div>
            <h2 id="sync-import-title" className="modal-title">
              Import Co-Pilot Sync?
            </h2>
            <p className="modal-subtitle">
              Overwrite this phone&apos;s trip state with the synced snapshot below
            </p>
          </div>
        </div>

        <div className="sync-snapshot">
          <div className="snapshot-item">
            <span className="snapshot-k">Route</span>
            <span className="snapshot-v">{route.shortName}</span>
          </div>
          <div className="snapshot-item">
            <span className="snapshot-k">Depart</span>
            <span className="snapshot-v">
              {formatMinutesToClock(parseTimeToMinutes(incoming.departureTime))}
            </span>
          </div>
          <div className="snapshot-item">
            <span className="snapshot-k">MPG Model</span>
            <span className="snapshot-v">{incoming.mpg} mpg</span>
          </div>
          <div className="snapshot-item">
            <span className="snapshot-k">Check-ins</span>
            <span className="snapshot-v">
              {incoming.checkInCount} {incoming.checkInCount === 1 ? 'stop' : 'stops'}
            </span>
          </div>
          <div className="snapshot-item snapshot-item-wide">
            <span className="snapshot-k">Dog Break Timer</span>
            <span className="snapshot-v">
              {incoming.dogTimerStartMs != null
                ? `Last break logged at ${formatEpochToClock(incoming.dogTimerStartMs)}`
                : 'Not started yet'}
            </span>
          </div>
        </div>

        <div className="sync-actions">
          <button
            id="btn-confirm-sync-import"
            type="button"
            className="btn-primary-full"
            onClick={() => onConfirmImport(incoming)}
          >
            <CheckIcon size={18} />
            <span>Import &amp; Overwrite Local State</span>
          </button>
          <button
            id="btn-cancel-sync-import"
            type="button"
            className="btn-secondary-full"
            onClick={onCancel}
          >
            Keep My Current State
          </button>
        </div>
      </div>
    </div>
  );
}
