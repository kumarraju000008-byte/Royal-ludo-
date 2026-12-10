import { useEffect, useRef } from 'react';

declare global {
  interface Window {
    adsbygoogle?: Record<string, unknown>[];
  }
}

interface AdBannerSlotProps {
  slotId?: string;
}

export function AdBannerSlot({ slotId }: AdBannerSlotProps) {
  const pushedRef = useRef(false);
  const clientId = import.meta.env.VITE_ADSENSE_CLIENT_ID?.trim();
  const cleanSlotId = slotId?.trim();

  const isConfigured = Boolean(
    clientId && clientId.startsWith('ca-pub-') && cleanSlotId && /^\d+$/.test(cleanSlotId)
  );

  useEffect(() => {
    if (!isConfigured || pushedRef.current) return;
    pushedRef.current = true;
    try {
      window.adsbygoogle = window.adsbygoogle || [];
      window.adsbygoogle.push({});
    } catch {
      // Ignore ad blocker or delayed script load errors
    }
  }, [isConfigured]);

  if (!isConfigured) {
    return null;
  }

  return (
    <div className="w-full overflow-hidden rounded-xl border border-[#E5B94C]/15 bg-[#1C130E]/80 p-2 text-center">
      <ins
        className="adsbygoogle block"
        style={{ display: 'block' }}
        data-ad-client={clientId}
        data-ad-slot={cleanSlotId}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  );
}
