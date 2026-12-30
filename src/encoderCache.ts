/** Cache du service worker où chaque encodeur WebAssembly est gardé après son premier usage. */
export const encoderCache = 'proteus-encodeurs-wasm';

/** Ancien nom du cache : il a pu garder une page HTML à la place d'un encodeur. À supprimer. */
export const staleEncoderCache = 'proteus-encodeurs';
