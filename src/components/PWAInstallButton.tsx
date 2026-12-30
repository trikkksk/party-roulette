import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { Language } from '../types/game';
import { getT } from '../i18n/translations';

interface PWAInstallButtonProps {
  lang: Language;
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ lang, compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const t = getT(lang);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 font-semibold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-95 whitespace-nowrap shrink-0 ${
          compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'w-full px-4 py-3 text-sm min-h-[48px]'
        }`}
      >
        <Download className="h-4 w-4 shrink-0" />
        <span>{t.installApp}</span>
      </button>
    );
  }

  if (isIOS || !compact) {
    const label = isIOS
      ? t.installIOS
      : lang === 'sk'
        ? 'Pridať hru na plochu mobilu'
        : 'Add App to Home Screen';

    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className={`inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/35 bg-sky-500/15 font-semibold text-sky-200 transition hover:bg-sky-500/25 active:scale-95 whitespace-nowrap shrink-0 ${
            compact ? 'px-3 py-2 text-xs min-h-[40px]' : 'w-full px-4 py-3 text-sm min-h-[48px]'
          }`}
        >
          {isIOS ? <Share className="h-4 w-4 shrink-0" /> : <Smartphone className="h-4 w-4 shrink-0" />}
          <span>{label}</span>
        </button>

        {showGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            onClick={() => setShowGuide(false)}
          >
            <div
              className="glass-panel-strong w-full max-w-sm rounded-3xl p-6 text-slate-100"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-bold">
                  {isIOS
                    ? lang === 'sk'
                      ? 'Inštalácia na iPhone / iPad'
                      : 'Install on iPhone / iPad'
                    : lang === 'sk'
                      ? 'Pridať na plochu mobilu'
                      : 'Add to Home Screen'}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowGuide(false)}
                  className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/5 hover:bg-white/10"
                  aria-label={t.close}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {isIOS ? (
                <ol className="mt-4 space-y-3 text-sm text-slate-300">
                  <li>
                    {lang === 'sk'
                      ? '1. Otvor hru v prehliadači Safari.'
                      : '1. Open the game in Safari.'}
                  </li>
                  <li>
                    {lang === 'sk'
                      ? '2. Ťukni na ikonu Zdieľať na spodnej lište.'
                      : '2. Tap the Share button in the Safari toolbar.'}
                  </li>
                  <li>
                    {lang === 'sk'
                      ? '3. Zvoľ „Pridať na plochu“ a potvrď „Pridať“.'
                      : '3. Choose "Add to Home Screen" and tap Add.'}
                  </li>
                </ol>
              ) : (
                <div className="mt-4 space-y-4 text-sm text-slate-300">
                  <div>
                    <p className="font-semibold text-white">Android (Chrome / Edge)</p>
                    <p className="mt-1">
                      {lang === 'sk'
                        ? 'Ťukni na menu ⋮ vpravo hore → „Inštalovať aplikáciu“ alebo „Pridať na plochu“.'
                        : 'Tap the ⋮ menu in the top-right corner → "Install app" or "Add to Home screen".'}
                    </p>
                  </div>
                  <div>
                    <p className="font-semibold text-white">iPhone / iPad (Safari)</p>
                    <p className="mt-1">
                      {lang === 'sk'
                        ? 'Ťukni na ikonu Zdieľať → „Pridať na plochu“ → „Pridať“.'
                        : 'Tap the Share button → "Add to Home Screen" → "Add".'}
                    </p>
                  </div>
                </div>
              )}

              <p className="mt-4 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-slate-300">
                {lang === 'sk'
                  ? 'Po pridaní sa PARTY ROULETTE spúšťa na celú obrazovku ako bežná appka a režim Jeden mobil funguje aj offline.'
                  : 'Once added, PARTY ROULETTE launches fullscreen like a native app and Single Device mode works offline.'}
              </p>

              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="btn-neon mt-5 w-full rounded-xl py-3 text-sm font-bold text-white"
              >
                {t.close}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
