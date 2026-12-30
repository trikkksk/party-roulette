import React from 'react';
import { ExternalLink, LogIn, ShieldCheck } from 'lucide-react';
import { Language } from '../types/game';
import { getT } from '../i18n/translations';
import { firebaseProjectId } from '../services/firebase';

interface AuthBannerProps {
  lang: Language;
  needsGoogleFallback: boolean;
  busy: boolean;
  onGoogleSignIn: () => void;
  onRetryGuest?: () => void;
  errorText?: string;
}

export const AuthBanner: React.FC<AuthBannerProps> = ({
  lang,
  needsGoogleFallback,
  busy,
  onGoogleSignIn,
  onRetryGuest,
  errorText,
}) => {
  const t = getT(lang);

  return (
    <div className="glass-panel rounded-2xl border border-amber-400/30 p-4 text-sm">
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="font-semibold text-amber-100">{t.authNoticeTitle}</p>
          <p className="text-xs leading-relaxed text-slate-300">
            {needsGoogleFallback
              ? t.authAnonFallback
              : errorText || t.errors.authRequired}
          </p>
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onGoogleSignIn}
              className="btn-neon inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
            >
              <LogIn className="h-4 w-4" />
              <span>{t.signInGoogle}</span>
            </button>
            {onRetryGuest && (
              <button
                type="button"
                disabled={busy}
                onClick={onRetryGuest}
                className="inline-flex min-h-[42px] items-center justify-center rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-60"
              >
                {t.signInGuest}
              </button>
            )}
            {needsGoogleFallback && (
              <a
                href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
              >
                <span>Firebase Console</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
