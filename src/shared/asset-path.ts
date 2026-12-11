import { join, normalize, sep } from 'node:path';

/**
 * Pure path resolution for the asset protocol. Rejects any attempt to escape
 * the assets root (path traversal). Returns null when the request is forbidden.
 * Lives in `shared/` with no Electron imports so the traversal guard is
 * unit-testable in plain Node.
 */
export function resolveAssetPath(rel: string, root: string): string | null {
  const clean = decodeURIComponent(rel).replace(/^\/+/, '');
  const resolved = normalize(join(root, clean));
  const normalizedRoot = normalize(root);
  if (resolved !== normalizedRoot && !resolved.startsWith(normalizedRoot + sep)) {
    return null;
  }
  return resolved;
}
