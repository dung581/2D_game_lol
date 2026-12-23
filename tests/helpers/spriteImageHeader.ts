import assert from 'node:assert/strict';

/** Read dimensions and alpha metadata from PNG or a genuine lossless VP8L WebP.
 * The actual RGBA verification is performed once when converting each asset.
 */
export function spriteImageHeader(bytes: Buffer) {
  if (bytes.toString('ascii', 1, 4) === 'PNG') {
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20), alpha: bytes[25] === 6, lossless: true, format: 'png' };
  }
  assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
  assert.equal(bytes.toString('ascii', 8, 16), 'WEBPVP8L', 'sprite must remain lossless');
  assert.equal(bytes[20], 0x2f, 'VP8L version marker');
  const size = bytes.readUInt32LE(21);
  return {
    width: 1 + (size & 0x3fff), height: 1 + ((size >>> 14) & 0x3fff),
    alpha: Boolean(size & (1 << 28)), lossless: true, format: 'webp',
  };
}
