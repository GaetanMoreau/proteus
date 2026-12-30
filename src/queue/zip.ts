import { buildZip, type ZipEntry } from './zipArchive.ts';

/**
 * Zip des images prêtes, préparé dans un worker : une centaine de photos figerait la page. Un worker
 * du site, parce que ceux de la version asynchrone de fflate viennent d'adresses blob:, que la CSP
 * refuse. S'il échoue ou ne se charge pas, la page prépare le zip elle-même.
 */
export async function zipFiles(files: readonly ZipEntry[]): Promise<Blob> {
  const archive = (await zipInWorker(files)) ?? (await buildZip(files));
  return new Blob([archive], { type: 'application/zip' });
}

async function zipInWorker(files: readonly ZipEntry[]): Promise<Uint8Array<ArrayBuffer> | undefined> {
  const worker = new Worker(new URL('./zipWorker.ts', import.meta.url), { type: 'module' });
  try {
    return await new Promise((resolve) => {
      worker.onmessage = (event: MessageEvent<Uint8Array<ArrayBuffer> | undefined>) => { resolve(event.data); };
      worker.onerror = () => { resolve(undefined); };
      worker.postMessage(files);
    });
  } finally {
    worker.terminate();
  }
}

export function saveFile(blob: Blob, name: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  // Safari lit l'adresse après le clic : la libérer au tour suivant ferait échouer le téléchargement.
  setTimeout(() => { URL.revokeObjectURL(link.href); }, 60_000);
}
