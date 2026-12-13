import { useEffect, useState } from 'react';
import { Cat, Heart, Settings2, Sparkles, Languages } from 'lucide-react';
import { usePanelStore } from './store';
import { t, type StringKey } from './i18n';
import { DashboardPage } from './pages/DashboardPage';
import { BehaviorPage } from './pages/BehaviorPage';
import { SettingsPage } from './pages/SettingsPage';
import { AboutPage } from './pages/AboutPage';

type PageId = 'dashboard' | 'behavior' | 'settings' | 'about';

const NAV: { id: PageId; label: StringKey; icon: JSX.Element }[] = [
  { id: 'dashboard', label: 'navMyCat', icon: <Cat size={18} /> },
  { id: 'behavior', label: 'navPersonality', icon: <Sparkles size={18} /> },
  { id: 'settings', label: 'navSettings', icon: <Settings2 size={18} /> },
  { id: 'about', label: 'navAbout', icon: <Heart size={18} /> },
];

export function App(): JSX.Element {
  const [page, setPage] = useState<PageId>('dashboard');
  const { load, ready, settings, lang, setLang } = usePanelStore();

  useEffect(() => {
    void load();
  }, [load]);

  // RTL for Arabic, LTR for English
  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  if (!ready || !settings) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center">
          <div className="text-5xl mb-3 animate-bounce">🐱</div>
          <div className="text-sm font-semibold text-[#8d7b7f]">{t(lang, 'waking')}</div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex">
      <aside className="w-56 shrink-0 bg-white/70 border-e border-[rgba(122,44,62,0.08)] p-5 flex flex-col">
        <div className="flex items-center gap-2.5 mb-8">
          <div className="w-10 h-10 rounded-2xl bg-[#7a2c3e] text-white flex items-center justify-center text-xl">
            🐱
          </div>
          <div>
            <div className="font-bold text-[#3d2b2f] leading-tight">Desktop Cat</div>
            <div className="text-[11px] text-[#8d7b7f]">
              {t(lang, 'home', { name: settings.petName })}
            </div>
          </div>
        </div>
        <nav className="space-y-1.5">
          {NAV.map((item) => (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`w-full flex items-center gap-2.5 px-4 py-2.5 rounded-2xl text-sm font-semibold transition-all ${
                page === item.id
                  ? 'bg-[#7a2c3e] text-white shadow-md shadow-[rgba(122,44,62,0.25)]'
                  : 'text-[#8d7b7f] hover:bg-[rgba(122,44,62,0.06)] hover:text-[#3d2b2f]'
              }`}
            >
              {item.icon}
              {t(lang, item.label)}
            </button>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          <button
            onClick={() => setLang(lang === 'ar' ? 'en' : 'ar')}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-2xl text-xs font-bold text-[#7a2c3e] bg-[rgba(122,44,62,0.07)] hover:bg-[rgba(122,44,62,0.14)] transition-colors"
          >
            <Languages size={15} />
            {t(lang, 'langSwitch')}
          </button>
          <div className="text-[11px] text-[#b4a3a7] px-1">
            {t(lang, 'footer1')}
            <br />
            {t(lang, 'footer2')}
          </div>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-8 bg-[#faf6f0]">
        {page === 'dashboard' && <DashboardPage />}
        {page === 'behavior' && <BehaviorPage />}
        {page === 'settings' && <SettingsPage />}
        {page === 'about' && <AboutPage />}
      </main>
    </div>
  );
}
