import { useState } from 'react';
import { Check, Copy, Download, ExternalLink, X } from 'lucide-react';
import { useLanguage } from '../game/i18n';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { t } = useLanguage();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  const currentUrl =
    typeof window !== 'undefined' ? window.location.href : '/';
  const isInIframe =
    typeof window !== 'undefined' && window.self !== window.top;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(currentUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in some contexts
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        aria-label={t.pwaInstallFull}
        className={`flex items-center justify-center gap-1.5 rounded-xl border-2 border-[#E5B94C]/65 bg-[#0A3075]/95 text-xs font-semibold text-[#FFE074] transition-colors hover:border-[#E5B94C] focus-visible:outline-2 focus-visible:outline-[#E5B94C] whitespace-nowrap shrink-0 ${
          compact ? 'h-9 w-9 sm:h-10 sm:w-auto sm:px-3' : 'h-10 px-3.5'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden sm:inline' : ''}>
          {compact ? t.pwaInstallCompact : t.pwaInstallFull}
        </span>
      </button>

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[#E5B94C]/40 bg-[#211712] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <h3
                id="pwa-guide-title"
                style={{ fontFamily: 'var(--font-display)' }}
                className="text-xl font-bold text-[#FAF4E6]"
              >
                {isIOS ? t.pwaTitleIOS : t.pwaTitleDefault}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={t.close}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-[#C5B193] hover:bg-white/10 hover:text-[#FAF4E6]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#DFD0B7]">
                <li>{t.pwaIOS1}</li>
                <li>{t.pwaIOS2}</li>
                <li>{t.pwaIOS3}</li>
              </ol>
            ) : isInIframe ? (
              <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-[#DFD0B7]">
                <p>{t.pwaIframeIntro}</p>
                <ol className="space-y-1.5 text-xs text-[#CBB99C]">
                  <li>{t.pwaIframe1}</li>
                  <li>{t.pwaIframe2}</li>
                </ol>
              </div>
            ) : (
              <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#DFD0B7]">
                <li>{t.pwaBrowser1}</li>
                <li>{t.pwaBrowser2}</li>
                <li>{t.pwaBrowser3}</li>
              </ol>
            )}

            <div className="mt-5 flex flex-col gap-2">
              {isInIframe && (
                <a
                  href={currentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#E5B94C] px-4 text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662] whitespace-nowrap"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.pwaOpenTab}</span>
                </a>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-[#E5B94C]/30 bg-[#2B1E17] px-3 text-xs font-semibold text-[#FAF4E6] transition-colors hover:border-[#E5B94C]/65 whitespace-nowrap"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#E5B94C]" aria-hidden="true" />
                      <span>{t.pwaCopied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{t.pwaCopyLink}</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className={`h-10 flex-1 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
                    isInIframe
                      ? 'border border-white/15 bg-[#1B120E] text-[#D5C3A5] hover:text-[#FAF4E6]'
                      : 'bg-[#E5B94C] text-[#1A110B] hover:bg-[#EEC662]'
                  }`}
                >
                  {t.close}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
