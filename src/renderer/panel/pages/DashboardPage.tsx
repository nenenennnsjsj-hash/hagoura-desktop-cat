import { useState } from 'react';
import { CatPreview } from '../components/CatPreview';
import { Button, Card, SectionTitle, StatCard } from '../components/ui';
import { usePanelStore } from '../store';

export function DashboardPage(): JSX.Element {
  const { settings, manifest, stats, setSetting, command } = usePanelStore();
  const [previewName, setPreviewName] = useState('idle');

  if (!settings || !manifest) return <div />;

  const anims = manifest.animations;
  const previewAnim = anims[previewName] ?? anims['idle'];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">
          Hi, I'm {settings.petName} <span className="text-[#7a2c3e]">♥</span>
        </h1>
        <p className="text-sm text-[#8d7b7f] mt-1">
          Your desktop companion is {settings.paused ? 'napping (paused)' : 'up and about'}.
        </p>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <StatCard label="Happiness" value={stats.happiness} icon="😺" tint="#fde8d8" />
        <StatCard label="Energy" value={stats.energy} icon="⚡" tint="#e3ecfb" />
        <StatCard label="Affection" value={stats.affection} icon="💗" tint="#fbe0e6" />
      </div>

      <div className="grid grid-cols-5 gap-6">
        <Card className="col-span-2 flex flex-col">
          <SectionTitle sub="Click a pose to preview it">Live preview</SectionTitle>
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
          <SectionTitle sub="Talk to your cat right now">Quick actions</SectionTitle>
          <div className="grid grid-cols-2 gap-3">
            <Button onClick={() => void command('call')}>📣 Call {settings.petName}</Button>
            <Button onClick={() => void command('feed')}>🍣 Feed a treat</Button>
            <Button onClick={() => void command('play')}>🧶 Play together</Button>
            <Button onClick={() => void command('pet')}>🖐 Pet the cat</Button>
            <Button variant="ghost" onClick={() => void command('sleep')}>
              🌙 Let it sleep
            </Button>
            <Button variant="ghost" onClick={() => void command('wake')}>
              ☀️ Wake it up
            </Button>
          </div>

          <div className="mt-6">
            <SectionTitle sub="How the cat shows up on your desktop">Window</SectionTitle>
            <div className="flex flex-wrap gap-3">
              <Button
                variant="ghost"
                onClick={() => void setSetting('paused', !settings.paused)}
              >
                {settings.paused ? '▶ Resume' : '⏸ Pause'}
              </Button>
              <Button variant="ghost" onClick={() => void setSetting('visible', !settings.visible)}>
                {settings.visible ? '🙈 Hide cat' : '👀 Show cat'}
              </Button>
              <Button variant="ghost" onClick={() => void setSetting('windowX', null)}>
                ↺ Reset position
              </Button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
