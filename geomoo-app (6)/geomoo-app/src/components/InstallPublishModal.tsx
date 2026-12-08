import { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FolderArchive,
  MonitorDown,
  Share,
  WifiOff,
  X,
} from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

async function downloadBundleZip(
  setDownloading: (v: boolean) => void,
  setError: (msg: string) => void
) {
  setDownloading(true);
  setError('');
  try {
    const res = await fetch('/api/bundle.zip', { cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`Download failed (${res.status})`);
    }
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('zip') && !contentType.includes('octet-stream')) {
      throw new Error('Server did not return a zip package');
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'geomoo-app.zip';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  } catch (err) {
    setError(err instanceof Error ? err.message : 'Unable to download zip package');
  } finally {
    setDownloading(false);
  }
}

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  const isFileMode =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  if (isOnline && !isFileMode) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-md border border-[#B45309]/40 bg-[#FFFBEB] px-3 py-2 text-xs font-medium text-[#92400E]"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" />
      <span>
        {isFileMode
          ? 'Standalone Local Mode — Running directly from downloaded app'
          : 'Offline Mode — Cached herd telemetry active'}
      </span>
    </div>
  );
}

interface InstallBarProps {
  onOpenDistributionModal: () => void;
}

export function InstallBar({ onOpenDistributionModal }: InstallBarProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const isFileMode =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  if (isInstalled || dismissed || isFileMode) {
    return null;
  }

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        onOpenDistributionModal();
      }
      return;
    }
    onOpenDistributionModal();
  };

  return (
    <section
      aria-label="Install Geomoo application"
      className="bg-white border border-[#15803D]/30 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <img
          src="/pwa-192x192.png"
          alt="Geomoo app icon"
          className="w-9 h-9 rounded-lg border border-[#E2E6E0] shrink-0"
        />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-[#14201B] truncate">
            Install Geomoo Application
          </p>
          <p className="text-xs text-[#52605A] truncate">
            {downloadError
              ? downloadError
              : isIOS
                ? 'Add to your iPhone or iPad Home Screen for offline ranch access'
                : 'Install as a standalone app or download the zip with Open-Geomoo.html'}
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
        >
          <MonitorDown className="w-3.5 h-3.5" />
          <span>{isIOS ? 'Install on iOS' : 'Install App'}</span>
        </button>

        <button
          type="button"
          disabled={downloading}
          onClick={() => void downloadBundleZip(setDownloading, setDownloadError)}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#E2E6E0] text-[#14201B] hover:bg-[#F3F5F2] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{downloading ? 'Preparing Zip...' : 'Download (.zip)'}</span>
        </button>

        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install bar"
          className="p-1.5 rounded-md text-[#6E7C74] hover:text-[#14201B] hover:bg-[#F3F5F2] transition-colors shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </section>
  );
}

interface PWAInstallButtonProps {
  onOpenDistributionModal: () => void;
}

export function PWAInstallButton({
  onOpenDistributionModal,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const isFileMode =
    typeof window !== 'undefined' && window.location.protocol === 'file:';

  if (isFileMode) {
    return null;
  }

  if (isInstalled) {
    return (
      <button
        type="button"
        onClick={onOpenDistributionModal}
        className="w-full flex items-center justify-between px-3 py-2 rounded-md border border-[#E2E6E0] text-xs font-medium text-[#14201B] hover:bg-[#F3F5F2] transition-colors whitespace-nowrap shrink-0"
      >
        <span className="flex items-center gap-2">
          <FolderArchive className="w-3.5 h-3.5 text-[#15803D]" />
          <span>Download &amp; Publish</span>
        </span>
      </button>
    );
  }

  if (isInstallable) {
    return (
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={() => void install()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[#15803D] text-white text-xs font-medium hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
        >
          <MonitorDown className="w-3.5 h-3.5" />
          <span>Install App</span>
        </button>
        <button
          type="button"
          onClick={onOpenDistributionModal}
          className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-md border border-[#E2E6E0] text-xs font-medium text-[#52605A] hover:text-[#14201B] hover:bg-[#F3F5F2] transition-colors whitespace-nowrap shrink-0"
        >
          <FolderArchive className="w-3.5 h-3.5" />
          <span>Download &amp; Publish</span>
        </button>
      </div>
    );
  }

  if (isIOS) {
    return (
      <>
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => setShowIOSGuide(true)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-[#15803D] text-white text-xs font-medium hover:bg-[#166534] transition-colors whitespace-nowrap shrink-0"
          >
            <Share className="w-3.5 h-3.5" />
            <span>Install on iOS</span>
          </button>
          <button
            type="button"
            onClick={onOpenDistributionModal}
            className="w-full flex items-center justify-center gap-2 px-3 py-1.5 rounded-md border border-[#E2E6E0] text-xs font-medium text-[#52605A] hover:text-[#14201B] hover:bg-[#F3F5F2] transition-colors whitespace-nowrap shrink-0"
          >
            <FolderArchive className="w-3.5 h-3.5" />
            <span>Download &amp; Publish</span>
          </button>
        </div>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#14201B]/40 p-4"
            role="dialog"
            aria-modal="true"
          >
            <div className="w-full max-w-sm rounded-lg bg-white border border-[#E2E6E0] p-5">
              <h3 className="text-base font-semibold text-[#14201B]">
                Install Geomoo on iPhone / iPad
              </h3>
              <p className="mt-2 text-xs text-[#52605A] leading-relaxed">
                1. Tap the <strong>Share</strong> button in the Safari toolbar.
                <br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full rounded-md border border-[#E2E6E0] py-2 text-xs font-medium text-[#14201B] hover:bg-[#F3F5F2]"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <button
      type="button"
      onClick={onOpenDistributionModal}
      className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-[#E2E6E0] text-xs font-medium text-[#14201B] hover:bg-[#F3F5F2] transition-colors whitespace-nowrap shrink-0"
    >
      <MonitorDown className="w-3.5 h-3.5 text-[#15803D]" />
      <span>Install &amp; Download</span>
    </button>
  );
}

interface InstallPublishModalProps {
  onClose: () => void;
}

export function InstallPublishModal({ onClose }: InstallPublishModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [copiedCmd, setCopiedCmd] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  const currentUrl =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const runCommand = 'npm install && npm run build && npm start';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(runCommand);
      setCopiedCmd(true);
      setTimeout(() => setCopiedCmd(false), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#14201B]/40 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="install-publish-title"
    >
      <div className="bg-white border border-[#E2E6E0] rounded-lg w-full max-w-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E2E6E0] flex items-center justify-between">
          <h2
            id="install-publish-title"
            className="text-base font-semibold text-[#14201B]"
          >
            Install, Download &amp; Publish Geomoo
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded text-[#52605A] hover:text-[#14201B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {/* 1. Installable PWA */}
          <div className="border border-[#E2E6E0] rounded-lg p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#14201B]">
                1. Install as Desktop or Mobile App
              </h3>
              <span className="text-xs font-medium text-[#15803D]">
                {isInstalled ? 'Installed' : 'PWA Ready'}
              </span>
            </div>
            <p className="text-xs text-[#52605A] leading-relaxed">
              Geomoo includes a Web App Manifest, offline Service Worker cache, and standalone app icons.
            </p>
            {isInstallable ? (
              <button
                type="button"
                onClick={() => void install()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#15803D] text-white hover:bg-[#166534]"
              >
                <MonitorDown className="w-3.5 h-3.5" />
                <span>Install Geomoo Now</span>
              </button>
            ) : isIOS ? (
              <p className="text-xs text-[#14201B] bg-[#FAFBF9] border border-[#E2E6E0] rounded p-2.5">
                On iPhone/iPad Safari, tap <strong>Share</strong> then{' '}
                <strong>Add to Home Screen</strong>.
              </p>
            ) : (
              <p className="text-xs text-[#14201B] bg-[#FAFBF9] border border-[#E2E6E0] rounded p-2.5">
                Open{' '}
                <span className="font-mono-tabular underline">{currentUrl}</span>{' '}
                directly in Chrome or Edge (outside an embedded preview frame) and click the{' '}
                <strong>Install Geomoo</strong> icon in the browser address bar.
              </p>
            )}
          </div>

          {/* 2. Download Portable Package */}
          <div className="border border-[#E2E6E0] rounded-lg p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#14201B]">
                2. Download &amp; Open Locally (.zip)
              </h3>
              <span className="text-xs text-[#52605A]">Python + JS + HTML</span>
            </div>
            <p className="text-xs text-[#52605A] leading-relaxed">
              Unzip and double-click <span className="font-mono-tabular font-semibold text-[#14201B]">Open-Geomoo.html</span> to open immediately in any browser, or run <span className="font-mono-tabular">Start-Geomoo.bat</span> / <span className="font-mono-tabular">Start-Geomoo.command</span> for the full Python + SQLite backend.
            </p>
            {downloadError && (
              <p className="text-xs text-[#B91C1C]">{downloadError}</p>
            )}
            <button
              type="button"
              disabled={downloading}
              onClick={() => void downloadBundleZip(setDownloading, setDownloadError)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-md bg-[#14201B] text-white hover:bg-[#23352E] disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{downloading ? 'Preparing geomoo-app.zip...' : 'Download geomoo-app.zip'}</span>
            </button>
          </div>

          {/* 3. Publish & Host */}
          <div className="border border-[#E2E6E0] rounded-lg p-4 space-y-2.5">
            <h3 className="text-sm font-semibold text-[#14201B]">
              3. Publish &amp; Self-Host
            </h3>
            <p className="text-xs text-[#52605A] leading-relaxed">
              Run directly with Python standalone (<span className="font-mono-tabular">python3 python/geomoo_engine.py --standalone --port 3000</span>) or deploy with Node 22 + Docker:
            </p>
            <div className="flex items-center justify-between gap-2 bg-[#FAFBF9] border border-[#E2E6E0] rounded px-3 py-2">
              <code className="font-mono-tabular text-xs text-[#14201B] truncate">
                {runCommand}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy()}
                aria-label="Copy build and start command"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#52605A] hover:text-[#14201B] shrink-0"
              >
                {copiedCmd ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
