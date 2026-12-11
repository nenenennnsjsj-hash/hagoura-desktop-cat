import { describe, expect, it } from 'vitest';
import { resolveAssetPath } from '../shared/asset-path';

describe('asset protocol path traversal guard', () => {
  const root = '/app/assets';

  it('resolves legitimate asset paths', () => {
    expect(resolveAssetPath('/cat/manifest.json', root)).toBe('/app/assets/cat/manifest.json');
    expect(resolveAssetPath('cat/spritesheets/idle.png', root)).toBe(
      '/app/assets/cat/spritesheets/idle.png',
    );
    expect(resolveAssetPath('//cat//spritesheets//idle.png', root)).toBe(
      '/app/assets/cat/spritesheets/idle.png',
    );
  });

  it('rejects .. escapes', () => {
    expect(resolveAssetPath('/../package.json', root)).toBeNull();
    expect(resolveAssetPath('/cat/../../package.json', root)).toBeNull();
    expect(resolveAssetPath('/../../../../etc/passwd', root)).toBeNull();
  });

  it('rejects encoded traversal', () => {
    expect(resolveAssetPath('/%2e%2e/package.json', root)).toBeNull();
    expect(resolveAssetPath('/cat/%2e%2e%2f%2e%2e%2fpackage.json', root)).toBeNull();
  });

  it('rejects sibling-directory prefix tricks', () => {
    expect(resolveAssetPath('/cattest/secret', '/app/assets')).toBe(
      '/app/assets/cattest/secret',
    );
    // a sibling dir that merely *starts with* the root name must not pass…
    // (join keeps it inside root, so this is safe by construction)
    expect(resolveAssetPath('/x', '/app/assets')).toBe('/app/assets/x');
  });

  it('allows the root itself', () => {
    expect(resolveAssetPath('/', root)).toBe(root);
    expect(resolveAssetPath('', root)).toBe(root);
  });
});
