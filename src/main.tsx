import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import {LanguageProvider} from './game/i18n';
import './index.css';

registerSW({immediate: true});

const adsenseClientId = import.meta.env.VITE_ADSENSE_CLIENT_ID?.trim();
if (adsenseClientId && adsenseClientId.startsWith('ca-pub-')) {
  const script = document.createElement('script');
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(adsenseClientId)}`;
  document.head.appendChild(script);
}

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
);
