import { Card, SectionTitle } from '../components/ui';
import { usePanelStore } from '../store';
import { t } from '../i18n';

export function AboutPage(): JSX.Element {
  const { manifest, settings, lang } = usePanelStore();
  if (!manifest) return <div />;

  const anims = Object.values(manifest.animations).sort((a, b) => a.name.localeCompare(b.name));
  const frames = anims.reduce((n, a) => n + a.frames, 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">{t(lang, 'aboutTitle')}</h1>
        <p className="text-sm text-[#8d7b7f] mt-1">
          {t(lang, 'aboutBody', {
            name: settings?.petName ?? 'هجورة',
            anims: anims.length,
            frames,
          })}
        </p>
      </div>

      <Card>
        <SectionTitle sub={t(lang, 'animManifestSub')}>{t(lang, 'animManifest')}</SectionTitle>
        <div className="grid grid-cols-3 gap-3">
          {anims.map((a) => (
            <div
              key={a.name}
              className="flex items-center justify-between px-4 py-3 rounded-2xl bg-[#faf6f0] border border-[rgba(122,44,62,0.08)]"
            >
              <span className="text-sm font-semibold text-[#3d2b2f] uppercase">{a.name}</span>
              <span className="text-xs text-[#8d7b7f]">
                {a.frames}f · {a.fps}fps
              </span>
            </div>
          ))}
        </div>
      </Card>

      <Card>
        <SectionTitle>{t(lang, 'charIdentity')}</SectionTitle>
        <ul className="text-sm text-[#8d7b7f] space-y-1.5">
          {Object.entries(manifest.character).map(([k, v]) => (
            <li key={k}>
              <span className="font-semibold text-[#3d2b2f] capitalize">{k}:</span> {v}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
