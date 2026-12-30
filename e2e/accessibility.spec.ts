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
