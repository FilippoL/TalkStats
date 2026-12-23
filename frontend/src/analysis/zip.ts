// Just enough ZIP to read a WhatsApp export, using the browser's own inflate.
const MAX_TEXT = 100 * 1024 * 1024;

export async function chatFromZip(buffer: ArrayBuffer): Promise<string> {
  const view = new DataView(buffer);
  let end = buffer.byteLength - 22;
  while (end >= 0 && view.getUint32(end, true) !== 0x06054b50) end--;
  if (end < 0) throw new Error('Invalid zip file');

  const entries = [];
  let at = view.getUint32(end + 16, true);
  for (let i = 0; i < view.getUint16(end + 10, true); i++) {
    const nameLength = view.getUint16(at + 28, true);
    entries.push({
      method: view.getUint16(at + 10, true),
      packed: view.getUint32(at + 20, true),
      size: view.getUint32(at + 24, true),
      header: view.getUint32(at + 42, true),
      name: new TextDecoder().decode(new Uint8Array(buffer, at + 46, nameLength)),
    });
    at += 46 + nameLength + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
  }

  const texts = entries.filter(e => e.name.toLowerCase().endsWith('.txt'));
  const entry = texts.find(e => e.name.toLowerCase().includes('chat')) ?? texts[0];
  if (!entry) throw new Error('No .txt file found in the zip archive');
  if (entry.size > MAX_TEXT) throw new Error('The chat file is too large');

  const start = entry.header + 30 + view.getUint16(entry.header + 26, true) + view.getUint16(entry.header + 28, true);
  const data = buffer.slice(start, start + entry.packed);
  if (entry.method === 0) return new TextDecoder().decode(data);
  if (entry.method !== 8) throw new Error('Unsupported zip compression');
  const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Response(stream).text();
}

export async function readChatFile(file: File): Promise<string> {
  const buffer = await file.arrayBuffer();
  const isZip = buffer.byteLength > 4 && new DataView(buffer).getUint32(0, true) === 0x04034b50;
  if (isZip) return chatFromZip(buffer);
  if (buffer.byteLength > MAX_TEXT) throw new Error('The chat file is too large');
  return new TextDecoder().decode(buffer);
}
