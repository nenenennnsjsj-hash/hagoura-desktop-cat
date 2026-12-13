import { useState } from 'react';
import { CatPreview } from '../components/CatPreview';
import { Button, Card, SectionTitle, StatCard } from '../components/ui';
import { usePanelStore } from '../store';
import { t } from '../i18n';

export function DashboardPage(): JSX.Element {
  const { settings, manifest, stats, setSetting, command, lang } = usePanelStore();
  const [previewName, setPreviewName] = useState('idle');

  if (!settings || !manifest) return <div />;

  const anims = manifest.animations;
  const previewAnim = anims[previewName] ?? anims['idle'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">
          {t(lang, 'greeting', { name: settings.petName })}{' '}
          <span className="text-[#7a2c3e]">♥</span>
        </h1>
        <p className="text-sm text-[#8d7b7f] mt-1">
          {settings.paused ? t(lang, 'napping') : t(lang, 'upAndAbout')}
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatCard label={t(lang, 'happiness')} value={stats.happiness} icon="😺" tint="#fde8d8" />
        <StatCard label={t(lang, 'energy')} value={stats.energy} icon="⚡" tint="#e3ecfb" />
        <StatCard label={t(lang, 'affection')} value={stats.affection} icon="💗" tint="#fbe0e6" />
      </div>

      <div className="grid grid-cols-5 gap-6">
        <Card className="col-span-2 flex flex-col">
          <SectionTitle sub={t(lang, 'clickPose')}>{t(lang, 'livePreview')}</SectionTitle>
          <CatPreview animation={previewAnim} />
          <div className="flex flex-wrap gap-2 mt-4 justify-center">
            {['idle', 'walk', 'run', 'sit', 'sleep', 'play', 'love', 'surprise'].map((n) => (
              <button
                key={n}
                onClick={() => setPreviewName(n)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize transition-colors ${
                  previewName === n
                    ? 'bg-[#7a2c3e] text-white'
                    : 'bg-[#f1e9dd] text-[#7a2c3e] hover:bg-[#e8dbcb]'
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </Card>

        <Card className="col-span-3">
          <SectionTitle sub={t(lang, 'talkNow')}>{t(lang, 'quickActions')}</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={() => void command('call')}>
              📣 {t(lang, 'callX', { name: settings.petName })}
            </Button>
            <Button onClick={() => void command('feed')}>🍣 {t(lang, 'feedTreat')}</Button>
            <Button onClick={() => void command('play')}>🧶 {t(lang, 'playTogether')}</Button>
            <Button onClick={() => void command('pet')}>🖐 {t(lang, 'petCat')}</Button>
            <Button variant="ghost" onClick={() => void command('sleep')}>
              🌙 {t(lang, 'letSleep')}
            </Button>
            <Button variant="ghost" onClick={() => void command('wake')}>
              ☀️ {t(lang, 'wakeUp')}
            </Button>
          </div>

          <div className="mt-6">
            <SectionTitle sub={t(lang, 'howShows')}>{t(lang, 'windowSec')}</SectionTitle>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="ghost"
                onClick={() => void setSetting('paused', !settings.paused)}
              >
                {settings.paused ? `▶ ${t(lang, 'resume')}` : `⏸ ${t(lang, 'pause')}`}
              </Button>
              <Button variant="ghost" onClick={() => void setSetting('visible', !settings.visible)}>
                {settings.visible
                  ? `🙈 ${t(lang, 'hideCat')}`
                  : `👀 ${t(lang, 'showCat')}`}
              </Button>
              <Button variant="ghost" onClick={() => void setSetting('windowX', null)}>
                ↺ {t(lang, 'resetPos')}
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
