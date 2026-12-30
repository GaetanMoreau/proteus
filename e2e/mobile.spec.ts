import { expect, test, type Page } from '@playwright/test';

const source = 'src/processing/fixtures/source.png';
const gpsPhoto = 'src/processing/fixtures/gps.jpg';
const height = 844;

test.use({ viewport: { width: 390, height }, isMobile: true, hasTouch: true });

function fileInputOf(page: Page) {
  return page.getByLabel(/Déposez vos images/);
}

/** Toute cible visible (bouton, lien d'action, option) fait au moins 44 px de haut. */
async function expectTouchTargets(page: Page) {
  const small = await page
    .locator('button, a.button, a.icon-button, .image-row a, .segmented-option, .input-unit, .checkbox, .breadcrumb a')
    .evaluateAll((elements) =>
      elements
        .filter((element) => element.checkVisibility())
        .filter((element) => element.getBoundingClientRect().height < 44)
        .map((element) => element.textContent),
    );
  expect(small).toEqual([]);
}

test('sur téléphone : ajout par bouton, réglages repliés, zip en bas de l’écran', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Déposez vos images')).toBeHidden();
  const summary = page.getByText('WebP · 75 · sans GPS');
  await expect(summary).toBeVisible();

  // Les réglages se déplient et se replient.
  const toggle = page.getByRole('button', { name: 'Modifier les réglages' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByRole('radio', { name: 'AVIF' })).toBeHidden();
  await toggle.click();
  await page.getByRole('radio', { name: 'AVIF' }).check();
  await expectTouchTargets(page);
  // Sous 16 px, Safari zoome sur la page au toucher du champ.
  await expect(page.getByLabel('Largeur maximale')).toHaveCSS('font-size', '16px');
  await page.getByRole('button', { name: 'Fermer les réglages' }).click();
  await expect(page.getByText('AVIF · 75 · sans GPS')).toBeVisible();

  await page.getByLabel('+ Ajouter des images').setInputFiles([source, gpsPhoto]);
  const zip = page.getByRole('button', { name: 'Tout télécharger (.zip)' });
  await expect(zip).toBeEnabled({ timeout: 30_000 });
  const box = await zip.boundingBox();
  if (!box) throw new Error('Bouton du zip sans dimensions');
  expect(box.y + box.height).toBeLessThanOrEqual(height);
  expect(box.y).toBeGreaterThan(height - 120);
  await expectTouchTargets(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);

  // Toute la ligne ouvre la comparaison, d'où l'image se télécharge.
  await page.getByRole('link', { name: 'Comparer source.png' }).click();
  await expect(page.getByRole('link', { name: 'Télécharger l’image' })).toHaveAttribute('download', 'source.avif');
  await expectTouchTargets(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test('au clavier, la ligne qui prend le focus n’est pas cachée par le bouton du zip', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel('+ Ajouter des images').setInputFiles(Array<string>(14).fill(source));
  await expect(page.getByRole('button', { name: 'Tout télécharger (.zip)' })).toBeEnabled();
  const bar = await page.locator('.panel-download').boundingBox();
  if (!bar) throw new Error('Barre du zip sans dimensions');
  const buttons = page.locator('.image-row-remove');
  await buttons.first().focus();
  for (let index = 0; index < 14; index += 1) {
    const box = await page.evaluate(() => document.activeElement?.getBoundingClientRect().bottom ?? Infinity);
    expect(box).toBeLessThanOrEqual(bar.y);
    // Lien de comparaison, puis bouton de retrait de la ligne suivante.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
  }
});

test.describe('sur tablette', () => {
  test.use({ viewport: { width: 1024, height: 768 } });

  test('les cibles font aussi 44 px au doigt', async ({ page }) => {
    await page.goto('/');
    await fileInputOf(page).setInputFiles([source, gpsPhoto]);
    await expect(page.getByRole('link', { name: 'Télécharger gps.webp' })).toBeVisible();
    await expectTouchTargets(page);
    await page.getByRole('link', { name: 'Comparer source.png' }).click();
    await expect(page.getByRole('heading', { name: /Comparaison avant\/après/ })).toBeAttached();
    await expectTouchTargets(page);
  });
});
