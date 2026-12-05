export function isOwnedMedia(publicId: string, userId: string): boolean {
  const parts = publicId.split('/');
  return (
    parts.length === 5 &&
    parts[0] === 'umkm-builder' &&
    ['products', 'templates', 'stores'].includes(parts[1]) &&
    parts[2] === 'owners' &&
    parts[3] === encodeURIComponent(userId) &&
    Boolean(parts[4]) &&
    parts[4] !== '.' &&
    parts[4] !== '..'
  );
}
