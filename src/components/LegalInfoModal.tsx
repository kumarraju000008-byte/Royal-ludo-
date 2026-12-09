import { useState } from 'react';
import { X } from 'lucide-react';

type LegalTab = 'about' | 'privacy' | 'terms';

interface LegalInfoModalProps {
  initialTab?: LegalTab;
  onClose: () => void;
}

export function LegalInfoModal({ initialTab = 'about', onClose }: LegalInfoModalProps) {
  const [activeTab, setActiveTab] = useState<LegalTab>(initialTab);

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
            Royal Ludo Info
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close information dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-[#C5B193] hover:bg-white/10 hover:text-[#FAF4E6]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="mt-4 flex items-center gap-1 rounded-lg bg-[#160F0B] p-1">
          {(
            [
              { id: 'about', label: 'About' },
              { id: 'privacy', label: 'Privacy Policy' },
              { id: 'terms', label: 'Terms' },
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
              <p>
                <strong>Royal Ludo</strong> is a classic 2-to-4 player board game inspired by traditional Pachisi and Ludo rules. Play solo against tactical AI bots or pass-and-play locally with friends and family.
              </p>
              <p>
                Features include authentic 52-square outer tracks, safe star zones, capture bonuses, three-sixes turn forfeiture, procedural audio feedback, and offline play support.
              </p>
            </>
          )}

          {activeTab === 'privacy' && (
            <>
              <p>
                <strong>Data Storage:</strong> Royal Ludo runs locally in your browser. We do not collect, sell, or store personal user accounts, phone numbers, or payment information on external servers.
              </p>
              <p>
                <strong>Local Preferences:</strong> Your sound mute setting is saved locally in your browser&apos;s storage (`localStorage`), and game assets may be cached offline via the service worker for smooth play.
              </p>
              <p>
                <strong>Third-Party Advertising:</strong> When deployed on a public web host with advertising enabled, third-party ad partners (such as Google AdSense) may use cookies to serve relevant ads in accordance with their privacy policies.
              </p>
            </>
          )}

          {activeTab === 'terms' && (
            <>
              <p>
                <strong>Free Entertainment Only:</strong> Royal Ludo is strictly a skill-and-chance board game created for casual entertainment. It does not support real-money betting, gambling, or cash wagering.
              </p>
              <p>
                <strong>Fair Use:</strong> All match outcomes, dice rolls, and bot moves are generated locally in real time during play.
              </p>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-5 h-10 w-full rounded-xl bg-[#E5B94C] text-xs font-bold text-[#1A110B] transition-colors hover:bg-[#EEC662]"
        >
          Close
        </button>
      </div>
    </div>
  );
}
