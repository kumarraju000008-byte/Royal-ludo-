import { useState } from 'react';
import { X } from 'lucide-react';
import { useLanguage } from '../game/i18n';

type LegalTab = 'about' | 'privacy' | 'terms';

interface LegalInfoModalProps {
  initialTab?: LegalTab;
  onClose: () => void;
}

export function LegalInfoModal({ initialTab = 'about', onClose }: LegalInfoModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);
  const { t } = useLanguage();

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#E5B94C]/35 bg-[#211712] p-6 shadow-2xl">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="legal-modal-title"
            style={{ fontFamily: 'var(--font-display)' }}
            className="text-2xl font-bold text-[#FAF4E6]"
          >
            {t.legalTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#C5B193] hover:bg-white/10 hover:text-[#FAF4E6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="mt-4 flex items-center gap-1 rounded-lg bg-[#160F0B] p-1">
          {(
            [
              { id: 'about', label: t.legalTabAbout },
              { id: 'privacy', label: t.legalTabPrivacy },
              { id: 'terms', label: t.legalTabTerms },
            ] as { id: LegalTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`h-8 flex-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-[#E5B94C] text-[#1A110B]'
                  : 'text-[#C5B193] hover:text-[#FAF4E6]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="mt-4 max-h-64 space-y-3 overflow-y-auto pr-1 text-xs leading-relaxed text-[#DFD0B7]">
          {activeTab === 'about' && (
            <>
              <p>{t.legalAbout1}</p>
              <p>{t.legalAbout2}</p>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <p>{t.legalPrivacy1}</p>
              <p>{t.legalPrivacy2}</p>
              <p>{t.legalPrivacy3}</p>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <p>{t.legalTerms1}</p>
              <p>{t.legalTerms2}</p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-10 w-full rounded-xl bg-[#E5B94C] text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662]"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}
