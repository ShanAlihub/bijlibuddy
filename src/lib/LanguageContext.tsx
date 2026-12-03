import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { LanguagePack, LaunchLanguage } from './i18n';
import { EN_PACK } from './lang/en';
import { PA_PACK } from './lang/pa';
import { PA_RO_PACK } from './lang/paRo';
import { RO_PACK } from './lang/ro';
import { UR_PACK } from './lang/ur';
import { loadStore, saveStore } from './store';

const PACKS: Record<LaunchLanguage, LanguagePack> = {
  ur: UR_PACK,
  ro: RO_PACK,
  pa: PA_PACK,
  'pa-ro': PA_RO_PACK,
  en: EN_PACK,
};

interface LanguageContextValue {
  lang: LaunchLanguage;
  pack: LanguagePack;
  setLang: (next: LaunchLanguage) => void;
  bigText: boolean;
  toggleBigText: () => void;
}

const LanguageContext = createContext<LanguageContextValue>({
  lang: 'ro',
  pack: RO_PACK,
  setLang: () => {},
  bigText: false,
  toggleBigText: () => {},
});

function resolveLaunchLanguage(stored?: string): LaunchLanguage {
  if (
    stored === 'ur' ||
    stored === 'ro' ||
    stored === 'pa' ||
    stored === 'pa-ro' ||
    stored === 'en'
  ) {
    return stored;
  }
  return 'ro';
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LaunchLanguage>(() => {
    const store = loadStore();
    return resolveLaunchLanguage(store.users.language);
  });

  const [bigText, setBigText] = useState<boolean>(() => {
    const store = loadStore();
    return Boolean(store.users.bigText);
  });

  const pack = PACKS[lang];

  useEffect(() => {
    // Both Urdu and Punjabi Shahmukhi use Noto Nastaliq Urdu + RTL
    document.documentElement.lang = lang === 'ur' || lang === 'pa' ? 'ur' : 'en';
    document.documentElement.dir = pack.dir;
  }, [lang, pack.dir]);

  useEffect(() => {
    document.documentElement.classList.toggle('bb-big-text', bigText);
  }, [bigText]);

  const setLang = (next: LaunchLanguage) => {
    setLangState(next);
    const store = loadStore();
    saveStore({
      ...store,
      users: { ...store.users, language: next },
    });
  };

  const toggleBigText = () => {
    const next = !bigText;
    setBigText(next);
    const store = loadStore();
    saveStore({
      ...store,
      users: { ...store.users, bigText: next },
    });
  };

  return (
    <LanguageContext.Provider value={{ lang, pack, setLang, bigText, toggleBigText }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  return useContext(LanguageContext);
}
