import { zipSync, type Zippable } from 'fflate';

export interface ZipEntry {
  name: string;
  blob: Blob;
}

/** Archive sans compression : les images le sont déjà. */
export async function buildZip(files: readonly ZipEntry[]): Promise<Uint8Array<ArrayBuffer>> {
  const entries: Zippable = {};
  for (const { name, blob } of files) entries[name] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
  return zipSync(entries);
}
