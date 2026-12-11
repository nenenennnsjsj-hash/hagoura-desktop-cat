import { Card, SectionTitle, Slider, TextInput, Toggle, Button } from '../components/ui';
import { usePanelStore } from '../store';

export function SettingsPage(): JSX.Element {
  const { settings, setSetting, reset } = usePanelStore();
  if (!settings) return <div />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">Settings</h1>
        <p className="text-sm text-[#8d7b7f] mt-1">Everything about your companion.</p>
      </div>

      <div className="grid grid-cols-2 gap-6">
        <Card>
          <SectionTitle>Identity</SectionTitle>
          <TextInput
            label="Pet name"
            value={settings.petName}
            maxLength={24}
            onChange={(v) => void setSetting('petName', v || 'Mochi')}
          />
        </Card>

        <Card>
          <SectionTitle>Sound</SectionTitle>
          <Toggle
            label="Meows & purrs"
            description="Synthesized locally — no downloads"
            checked={settings.soundEnabled}
            onChange={(v) => void setSetting('soundEnabled', v)}
          />
          <div className="mt-4">
            <Slider
              label="Volume"
              value={Math.round(settings.volume * 100)}
              suffix="%"
              onChange={(v) => void setSetting('volume', v / 100)}
            />
          </div>
        </Card>

        <Card>
          <SectionTitle>Desktop behaviour</SectionTitle>
          <Toggle
            label="Click-through"
            description="Mouse passes through the cat window except when hovering the cat"
            checked={settings.clickThrough}
            onChange={(v) => void setSetting('clickThrough', v)}
          />
          <Toggle
            label="Always on top"
            description="Keep the cat above other windows"
            checked={settings.alwaysOnTop}
            onChange={(v) => void setSetting('alwaysOnTop', v)}
          />
          <Toggle
            label="Speech bubbles"
            description="Show cute messages"
            checked={settings.bubblesEnabled}
            onChange={(v) => void setSetting('bubblesEnabled', v)}
          />
        </Card>

        <Card>
          <SectionTitle>App</SectionTitle>
          <Toggle
            label="Launch on startup"
            description="Start with your computer"
            checked={settings.autostart}
            onChange={(v) => void setSetting('autostart', v)}
          />
          <div className="mt-4">
            <Slider
              label="Cat size"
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
                if (confirm('Reset all settings to defaults?')) void reset();
              }}
            >
              Reset all settings
            </Button>
          </div>
        </Card>
      </div>
    </div>
  );
}
