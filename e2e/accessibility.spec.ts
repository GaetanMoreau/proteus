import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

const png = (name: string) => ({ name, mimeType: 'image/png', buffer: readFileSync('src/processing/fixtures/source.png') });
const jpegWithGps = { name: 'gps.jpg', mimeType: 'image/jpeg', buffer: readFileSync('src/processing/fixtures/gps.jpg') };
const broken = { name: 'casse.png', mimeType: 'image/png', buffer: Buffer.from('pas une image') };

function fileInput(page: Page) {
  return page.getByLabel(/Déposez vos images/);
}

test('l’ajout et la fin du lot sont annoncés, erreurs comprises', async ({ page }) => {
  await page.goto('/');
  // Relève chaque message de la zone d'annonce, présente dès le départ.
  await page.evaluate(() => {
    const region = document.querySelector('p.visually-hidden[role="status"]');
    if (!region) throw new Error('Zone d’annonce absente');
    const messages: string[] = [];
    Object.assign(globalThis, { messages });
    new MutationObserver(() => messages.push(region.textContent)).observe(region, { subtree: true, childList: true, characterData: true });
  });
  await fileInput(page).setInputFiles([png('un.png'), png('deux.png'), broken]);
  const messages = () => page.evaluate(() => (globalThis as unknown as { messages: string[] }).messages);
  await expect.poll(messages).toEqual(['3 images ajoutées.', 'Traitement fini : 2 images prêtes, 1 en erreur.']);

  await fileInput(page).setInputFiles({ name: 'devis.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
  await expect.poll(async () => (await messages()).at(-1)).toBe('1 image ajoutée. Traitement fini : 2 images prêtes, 2 en erreur.');
});

test('le focus ne se perd pas quand le bouton activé disparaît', async ({ page }) => {
  await page.goto('/');
  await fileInput(page).setInputFiles([png('un.png'), jpegWithGps, broken]);
  const title = page.getByRole('heading', { name: /^3 images|^2 images/ });
  await expect(title).toHaveText('3 images · 2 terminées · 1 en erreur');
  const press = async (name: string | RegExp) => {
    await page.getByRole('button', { name }).focus();
    await page.keyboard.press('Enter');
  };

  await press('Garder la position');
  await expect(title).toBeFocused();
  await press('Relancer les 2 terminées');
  await expect(title).toBeFocused();
  await expect(title).toHaveText('3 images · 2 terminées · 1 en erreur');
  await press('Retirer les images en erreur');
  await expect(title).toBeFocused();
  await press('Vider la liste');
  await expect(fileInput(page)).toBeFocused();
});

test('le titre de l’onglet suit la vue', async ({ page }) => {
  await page.goto('/');
  const siteTitle = await page.title();
  await fileInput(page).setInputFiles(png('photo.png'));
  await page.getByRole('link', { name: 'Comparer photo.png' }).click();
  await expect(page).toHaveTitle('photo.png, comparaison · Proteus');
  await page.getByRole('link', { name: 'Retour à la liste' }).click();
  await expect(page).toHaveTitle(siteTitle);
});

test('en couleurs forcées, le format choisi et l’avancement restent visibles', async ({ page, context }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  // L'encodeur AVIF retenu, la deuxième image reste en cours le temps du contrôle.
  let release = () => { /* remplacée ci-dessous */ };
  const held = new Promise<void>((resolve) => { release = resolve; });
  await context.route(/\/avif_enc.*\.wasm$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/');
  const background = async (selector: string) => {
    const element = page.locator(selector).first();
    await expect(element).toBeAttached();
    return element.evaluate((node) => getComputedStyle(node).backgroundColor);
  };
  const canvas = await background('body');
  expect(await background('.segmented-option:has(:checked)')).not.toBe(await background('.segmented-option:not(:has(:checked))'));

  await fileInput(page).setInputFiles(png('un.png'));
  await expect(page.getByRole('link', { name: 'Télécharger un.webp' })).toBeVisible();
  await page.getByRole('radio', { name: 'AVIF' }).check();
  await fileInput(page).setInputFiles(png('deux.png'));
  for (const part of ['.batch-meter-done', '.batch-meter-working', '.meter-fill']) {
    expect(await background(part), part).not.toBe(canvas);
  }
  release();
});

test('l’image agrandie se parcourt au clavier, dans les deux affichages', async ({ page }) => {
  await page.goto('/');
  // 512 × 512 px : assez grande pour déborder de sa zone, une fois agrandie, dans les deux affichages.
  await fileInput(page).setInputFiles('public/icons/icon-512.png');
  await page.getByRole('link', { name: 'Comparer icon-512.png' }).click();
  await expect(page.getByRole('slider', { name: /Séparation/ })).toBeVisible();
  // Ajustée, l'image ne défile pas : pas d'arrêt inutile au clavier.
  await expect(page.getByRole('region', { name: /Image agrandie/ })).toHaveCount(0);

  await page.getByRole('radio', { name: 'Côte à côte' }).check();
  for (let step = 0; step < 6; step += 1) await page.getByRole('button', { name: 'Zoomer', exact: true }).click();
  const before = page.getByRole('region', { name: 'Image agrandie, avant' });
  await before.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => before.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);

  await page.getByRole('radio', { name: 'Curseur' }).check();
  const both = page.getByRole('region', { name: 'Image agrandie, avant et après' });
  await both.focus();
  await page.keyboard.press('ArrowRight');
  await expect.poll(() => both.evaluate((element) => element.scrollLeft)).toBeGreaterThan(0);
});
