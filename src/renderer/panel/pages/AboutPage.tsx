import { Card, SectionTitle } from '../components/ui';
import { usePanelStore } from '../store';

export function AboutPage(): JSX.Element {
  const { manifest, settings } = usePanelStore();
  if (!manifest) return <div />;

  const anims = Object.values(manifest.animations).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#3d2b2f]">About</h1>
        <p className="text-sm text-[#8d7b7f] mt-1">
          {settings?.petName ?? 'Your cat'} is rendered from {anims.length} hand-built animations
          ({anims.reduce((n, a) => n + a.frames, 0)} frames), generated from your cat's reference
          artwork.
        </p>
      </div>

      <Card>
        <SectionTitle sub="The complete animation library">Animation manifest</SectionTitle>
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
        <SectionTitle>Character identity</SectionTitle>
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
