// EXPORTS: assetUrl
export function assetUrl(path: string): string {
  const base = (import.meta.env.MIAODA_CLIENT_BASE_PATH || '').replace(/\/$/, '');
  return `${base}/${path.replace(/^\//, '')}`;
}
