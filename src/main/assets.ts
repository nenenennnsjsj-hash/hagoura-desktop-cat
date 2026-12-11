import { protocol, net, app } from 'electron';
import { join, normalize, sep } from 'node:path';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { ASSET_PROTOCOL } from '../shared/constants';
import type { AssetManifest } from '../shared/types';

let assetsRoot = '';

export function assetsDir(): string {
  return join(app.getAppPath(), 'assets');
}

/**
 * Registers the privileged `catfile:` protocol used by renderers to load
 * sprite sheets. Path traversal outside the assets directory is rejected.
 */
export function registerAssetProtocol(): void {
  assetsRoot = assetsDir();
  protocol.handle(ASSET_PROTOCOL, (request) => {
    const url = new URL(request.url);
    const rel = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const resolved = normalize(join(assetsRoot, rel));
    if (!resolved.startsWith(normalize(assetsRoot + sep)) && resolved !== normalize(assetsRoot)) {
      return new Response('forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(resolved).toString());
  });
}

export function loadManifest(): AssetManifest {
  const raw = readFileSync(join(assetsRoot || assetsDir(), 'cat', 'manifest.json'), 'utf8');
  return JSON.parse(raw) as AssetManifest;
}
