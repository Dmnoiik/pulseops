import { Globe } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import type { LanguageCode } from '../types';

interface LanguageSwitcherProps {
  compact?: boolean;
}

export function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { lang, setLang, t } = useI18n();

  const handleSelect = (code: LanguageCode) => {
    setLang(code);
  };

  return (
    <div
      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-0.5 shadow-2xs"
      role="group"
      aria-label={t('common.language')}
    >
      {!compact && <Globe className="ml-1.5 h-3.5 w-3.5 text-slate-400" />}
      {(['en', 'pl'] as LanguageCode[]).map((code) => {
        const active = lang === code;
        return (
          <button
            key={code}
            type="button"
            onClick={() => handleSelect(code)}
            aria-pressed={active}
            className={`rounded-md px-2 py-1 text-xs font-semibold uppercase tracking-wide transition ${
              active
                ? 'bg-indigo-600 text-white shadow-2xs'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
