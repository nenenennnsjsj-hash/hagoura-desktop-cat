import { protocol, net, app } from 'electron';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ASSET_PROTOCOL } from '../shared/constants';
import { resolveAssetPath } from '../shared/asset-path';
import type { AssetManifest } from '../shared/types';

let assetsRoot = '';

export function assetsDir(): string {
  return join(app.getAppPath(), 'assets');
}

/** Re-exported for convenience. */
export { resolveAssetPath };

/**
 * Registers the privileged `catfile:` protocol used by renderers to load
 * sprite sheets. Path traversal outside the assets directory is rejected.
 */
export function registerAssetProtocol(): void {
  assetsRoot = assetsDir();
  protocol.handle(ASSET_PROTOCOL, (request) => {
    const url = new URL(request.url);
    const resolved = resolveAssetPath(url.pathname, assetsRoot);
    if (resolved === null) {
      return new Response('forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(resolved).toString());
  });
}

export function loadManifest(): AssetManifest {
  const raw = readFileSync(join(assetsRoot || assetsDir(), 'cat', 'manifest.json'), 'utf8');
  return JSON.parse(raw) as AssetManifest;
}
