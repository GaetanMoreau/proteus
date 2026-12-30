import { buildZip, type ZipEntry } from './zipArchive.ts';

self.onmessage = async (event: MessageEvent<readonly ZipEntry[]>) => {
  try {
    const archive = await buildZip(event.data);
    self.postMessage(archive, { transfer: [archive.buffer] });
  } catch {
    // Mémoire insuffisante, par exemple : la page essaiera elle-même.
    self.postMessage(undefined);
  }
};
