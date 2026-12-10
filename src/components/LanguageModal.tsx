import { Check, Languages, X } from 'lucide-react';
import { LANGUAGES, useLanguage } from '../game/i18n';

interface LanguageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function LanguageModal({ isOpen, onClose }: LanguageModalProps) {
  const { lang, setLang, t } = useLanguage();

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="language-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-3xl border-[3px] border-[#F5C542] bg-gradient-to-b from-[#0E3F99] to-[#08245A] p-5 text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border-2 border-[#F5C542] bg-[#092B6B] text-[#FFE074]">
              <Languages className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="language-modal-title" className="text-lg font-black text-white">
                {t.chooseLanguageTitle}
              </h2>
              <p className="text-[11px] leading-snug text-[#BFDBFE]">
                {t.chooseLanguageSub}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-white hover:bg-white/20"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 2-Column Language Grid */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 overflow-y-auto pr-0.5">
          {LANGUAGES.map((option) => {
            const selected = option.id === lang;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => {
                  setLang(option.id);
                  onClose();
                }}
                className={`flex min-h-[60px] items-center justify-between gap-2 rounded-2xl border-2 px-3.5 py-2.5 text-left transition-transform active:scale-[0.98] ${
                  selected
                    ? 'border-[#FFE074] bg-gradient-to-b from-[#FFE074] to-[#E5A922] text-[#1A1205] shadow-[0_3px_0_#9A6A0B]'
                    : 'border-white/20 bg-[#0A2B6B] text-white hover:border-[#F5C542]/75 hover:bg-[#113A8A]'
                }`}
              >
                <div className="min-w-0">
                  <span className="block truncate text-sm font-black">
                    {option.nativeName}
                  </span>
                  <span
                    className={`block truncate text-[11px] font-semibold ${
                      selected ? 'text-[#4A3206]' : 'text-[#BFDBFE]'
                    }`}
                  >
                    {option.englishName}
                  </span>
                </div>
                {selected ? (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#1A1205] text-[#FFE074]">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                ) : (
                  <span className="rounded-md bg-white/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FFE074]">
                    {option.shortCode}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="mt-3.5 text-center text-[11px] font-medium text-[#BFDBFE]">
          {t.languageChangedNote}
        </p>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 h-10 w-full rounded-xl border border-white/20 bg-[#071E4B] text-xs font-bold text-white hover:bg-[#0D2E6E]"
        >
          {t.close}
        </button>
      </div>
    </div>
  );
}
