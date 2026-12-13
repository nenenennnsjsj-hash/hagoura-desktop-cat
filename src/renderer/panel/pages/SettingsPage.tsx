import { Card, SectionTitle, Slider, TextInput, Toggle, Button } from '../components/ui';
import { usePanelStore } from '../store';
import { t } from '../i18n';

export function SettingsPage(): JSX.Element {
  const { settings, setSetting, reset, lang } = usePanelStore();
  if (!settings) return <div />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">{t(lang, 'settingsTitle')}</h1>
        <p className="text-sm text-[#8d7b7f] mt-1">{t(lang, 'everythingAbout')}</p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <SectionTitle>{t(lang, 'identity')}</SectionTitle>
          <TextInput
            label={t(lang, 'petName')}
            value={settings.petName}
            maxLength={24}
            onChange={(v) => void setSetting('petName', v || 'هجورة')}
          />
        </Card>

        <Card>
          <SectionTitle>{t(lang, 'sound')}</SectionTitle>
          <Toggle
            label={t(lang, 'meows')}
            description={t(lang, 'meowsDesc')}
            checked={settings.soundEnabled}
            onChange={(v) => void setSetting('soundEnabled', v)}
          />
          <div className="mt-4">
            <Slider
              label={t(lang, 'volume')}
              value={Math.round(settings.volume * 100)}
              suffix="%"
              onChange={(v) => void setSetting('volume', v / 100)}
            />
          </div>
        </Card>

        <Card>
          <SectionTitle>{t(lang, 'desktopBehaviour')}</SectionTitle>
          <Toggle
            label={t(lang, 'clickThrough')}
            description={t(lang, 'clickDesc')}
            checked={settings.clickThrough}
            onChange={(v) => void setSetting('clickThrough', v)}
          />
          <Toggle
            label={t(lang, 'alwaysOnTop')}
            description={t(lang, 'atopDesc')}
            checked={settings.alwaysOnTop}
            onChange={(v) => void setSetting('alwaysOnTop', v)}
          />
          <Toggle
            label={t(lang, 'bubbles')}
            description={t(lang, 'bubblesDesc')}
            checked={settings.bubblesEnabled}
            onChange={(v) => void setSetting('bubblesEnabled', v)}
          />
        </Card>

        <Card>
          <SectionTitle>{t(lang, 'appSec')}</SectionTitle>
          <Toggle
            label={t(lang, 'autostart')}
            description={t(lang, 'autostartDesc')}
            checked={settings.autostart}
            onChange={(v) => void setSetting('autostart', v)}
          />
          <div className="mt-4">
            <Slider
              label={t(lang, 'catSize')}
              value={Math.round(settings.scale * 100)}
              suffix="%"
              min={60}
              max={180}
              onChange={(v) => void setSetting('scale', v / 100)}
            />
          </div>
          <div className="mt-6">
            <Button
              variant="ghost"
              onClick={() => {
                if (confirm(t(lang, 'resetConfirm'))) void reset();
              }}
            >
              {t(lang, 'resetAll')}
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
