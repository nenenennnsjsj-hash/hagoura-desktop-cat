import { protocol, app } from 'electron';
import { join } from 'node:path';
import { readFileSync } from 'node:fs';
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
  // registerFileProtocol works on every Electron (incl. 22 for Win7/32-bit support)
  protocol.registerFileProtocol(ASSET_PROTOCOL, (request, callback) => {
    try {
      const url = new URL(request.url);
      const resolved = resolveAssetPath(url.pathname, assetsRoot);
      if (resolved === null) {
        callback({ error: -10 }); // net::ERR_ACCESS_DENIED
        return;
      }
      callback({ path: resolved });
    } catch {
      callback({ error: -2 }); // net::ERR_FAILED
    }
  });
}

export function loadManifest(): AssetManifest {
  const raw = readFileSync(join(assetsRoot || assetsDir(), 'cat', 'manifest.json'), 'utf8');
  return JSON.parse(raw) as AssetManifest;
}
