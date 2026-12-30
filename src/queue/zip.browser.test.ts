import { unzipSync } from 'fflate';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { zipFiles } from './zip.ts';

const files = [
  { name: 'été.webp', blob: new Blob(['première']) },
  { name: 'photo-2.png', blob: new Blob([new Uint8Array(300_000).fill(7)]) },
];

async function expectArchive(zip: Blob) {
  expect(zip.type).toBe('application/zip');
  const content = unzipSync(new Uint8Array(await zip.arrayBuffer()));
  expect(Object.keys(content)).toEqual(['été.webp', 'photo-2.png']);
  expect(new TextDecoder().decode(content['été.webp'])).toBe('première');
  expect(content['photo-2.png']).toEqual(new Uint8Array(300_000).fill(7));
}

describe('zipFiles', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('prépare le zip dans un worker, arrêté ensuite', async () => {
    const terminate = vi.spyOn(Worker.prototype, 'terminate');
    await expectArchive(await zipFiles(files));
    expect(terminate).toHaveBeenCalledOnce();
    terminate.mockRestore();
  });

  it('prépare le zip dans la page si le worker ne se charge pas', async () => {
    const RealWorker = Worker;
    // Un worker vide, suivi de l'événement que reçoit la page quand le fichier manque.
    vi.stubGlobal('Worker', function MissingWorker() {
      const worker = new RealWorker('data:text/javascript,');
      setTimeout(() => worker.dispatchEvent(new Event('error')));
      return worker;
    });
    await expectArchive(await zipFiles(files));
  });
});
