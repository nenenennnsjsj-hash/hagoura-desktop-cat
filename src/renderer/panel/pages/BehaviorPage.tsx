import { Card, SectionTitle, Slider } from '../components/ui';
import { usePanelStore } from '../store';
import type { PersonalityTraits } from '../../../shared/types';

const TRAIT_INFO: { key: keyof PersonalityTraits; label: string; low: string; high: string }[] = [
  { key: 'playfulness', label: 'Playfulness', low: 'calm', high: 'zoomies' },
  { key: 'curiosity', label: 'Curiosity', low: 'indifferent', high: 'explorer' },
  { key: 'laziness', label: 'Laziness', low: 'energetic', high: 'professional napper' },
  { key: 'affection', label: 'Affection', low: 'independent', high: 'cuddle bug' },
  { key: 'independence', label: 'Independence', low: 'clingy', high: 'free spirit' },
];

export function BehaviorPage(): JSX.Element {
  const { settings, setSetting } = usePanelStore();
  if (!settings) return <div />;

  const setTrait = (key: keyof PersonalityTraits, v: number) => {
    void setSetting('traits', { ...settings.traits, [key]: v });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">Personality</h1>
        <p className="text-sm text-[#8d7b7f] mt-1">
          Shape how {settings.petName} behaves when you're not looking. Changes apply live.
        </p>
      </div>

      <Card>
        <SectionTitle sub="Traits drive the weighted behaviour engine">Traits</SectionTitle>
        <div className="space-y-6">
          {TRAIT_INFO.map((t) => (
            <div key={t.key}>
              <Slider
                label={t.label}
                value={settings.traits[t.key]}
                onChange={(v) => setTrait(t.key, v)}
              />
              <div className="flex justify-between text-[11px] text-[#b4a3a7] mt-1">
                <span>{t.low}</span>
                <span>{t.high}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle sub="Automatically drifting stats">Needs</SectionTitle>
        <p className="text-sm text-[#8d7b7f] leading-relaxed">
          Energy drops while playing and recovers during sleep. Happiness rises with petting,
          feeding and play. Affection grows the more you interact and slowly fades if you stay
          away — so visit your cat now and then! 🐾
        </p>
      </Card>
    </div>
  );
}
