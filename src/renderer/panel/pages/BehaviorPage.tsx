import { Card, SectionTitle, Slider } from '../components/ui';
import { usePanelStore } from '../store';
import { t, type StringKey } from '../i18n';
import type { PersonalityTraits } from '../../../shared/types';

const TRAIT_INFO: {
  key: keyof PersonalityTraits;
  label: StringKey;
  low: StringKey;
  high: StringKey;
}[] = [
  { key: 'playfulness', label: 'playfulness', low: 'tPlayLow', high: 'tPlayHigh' },
  { key: 'curiosity', label: 'curiosity', low: 'tCurLow', high: 'tCurHigh' },
  { key: 'laziness', label: 'laziness', low: 'tLazLow', high: 'tLazHigh' },
  { key: 'affection', label: 'affectionTrait', low: 'tAffLow', high: 'tAffHigh' },
  { key: 'independence', label: 'independence', low: 'tIndLow', high: 'tIndHigh' },
];

export function BehaviorPage(): JSX.Element {
  const { settings, setSetting, lang } = usePanelStore();
  if (!settings) return <div />;

  const setTrait = (key: keyof PersonalityTraits, v: number) => {
    void setSetting('traits', { ...settings.traits, [key]: v });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">{t(lang, 'personalityTitle')}</h1>
        <p className="text-sm text-[#8d7b7f] mt-1">
          {t(lang, 'shapeHow', { name: settings.petName })}
        </p>
      </div>

      <Card>
        <SectionTitle sub={t(lang, 'traitsSub')}>{t(lang, 'traits')}</SectionTitle>
        <div className="space-y-6">
          {TRAIT_INFO.map((tr) => (
            <div key={tr.key}>
              <Slider
                label={t(lang, tr.label)}
                value={settings.traits[tr.key]}
                onChange={(v) => setTrait(tr.key, v)}
              />
              <div className="flex justify-between text-[11px] text-[#b4a3a7] mt-1">
                <span>{t(lang, tr.low)}</span>
                <span>{t(lang, tr.high)}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle>{t(lang, 'needs')}</SectionTitle>
        <p className="text-sm text-[#8d7b7f] leading-relaxed">{t(lang, 'needsBody')}</p>
      </Card>
    </div>
  );
}
