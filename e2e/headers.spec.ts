import { expect, test } from '@playwright/test';

test('la page est isolée et protégée par les en-têtes de sécurité', async ({ page }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });

  const response = await page.goto('/');
  const headers = response?.headers() ?? {};
  expect(headers['content-security-policy']).toContain("connect-src 'self'");
  expect(headers['cross-origin-opener-policy']).toBe('same-origin');
  expect(headers['cross-origin-embedder-policy']).toBe('require-corp');
  expect(headers['connection-allowlist']).toBe('(response-origin); redirects=allow');
  expect(headers['x-frame-options']).toBe('DENY');
  // Deux ans, sous-domaines compris, sans préchargement dans les navigateurs.
  expect(headers['strict-transport-security']).toBe('max-age=63072000; includeSubDomains');

  await expect(page.getByRole('heading', { level: 1, name: 'Proteus' })).toBeVisible();
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
  // Une violation de la CSP apparaît comme une erreur dans la console.
  expect(errors).toEqual([]);
});

// La CSP ne couvre pas WebRTC : c'est Connection-Allowlist qui ferme cette voie de sortie.
test('aucune connexion WebRTC n’est possible, et le service worker s’installe quand même', async ({ page }) => {
  await page.goto('/');
  const candidates = await page.evaluate(async () => {
    const connection = new RTCPeerConnection();
    let count = 0;
    connection.addEventListener('icecandidate', (event) => { if (event.candidate?.candidate) count += 1; });
    connection.createDataChannel('essai');
    try {
      await connection.setLocalDescription(await connection.createOffer());
      // Sans l'en-tête, les premiers candidats arrivent en quelques millisecondes.
      await new Promise((resolve) => { setTimeout(resolve, 1500); });
    } catch { /* refusée d'emblée : c'est aussi ce qu'on veut */ }
    connection.close();
    return count;
  });
  expect(candidates).toBe(0);
  expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).active !== null)).toBe(true);
  const manifest = await (await page.request.get('/manifest.webmanifest')).json() as Record<string, unknown>;
  expect(manifest.id).toBe('/');
});

// Sans 404.html dans dist, Pages traite le site comme une application d'une seule page.
test('une adresse inconnue renvoie l’application, avec les mêmes en-têtes', async ({ page }) => {
  const response = await page.goto('/dossier/page-inconnue');
  expect(response?.status()).toBe(200);
  expect(response?.headers()['content-security-policy']).toContain("connect-src 'self'");
  await expect(page.getByRole('heading', { level: 1, name: 'Proteus' })).toBeVisible();
  expect(await page.evaluate(() => crossOriginIsolated)).toBe(true);
});

test('référencement : balises de partage, données structurées, sitemap', async ({ page, request }) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.goto('/');
  const site = 'https://proteus.gaetan-moreau.fr/';
  await expect(page).toHaveTitle('Proteus · Convertir et compresser des images sans les envoyer');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', site);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', site);
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${site}og.png`);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute('content', 'summary_large_image');

  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? '') as Record<string, unknown>;
  expect(data).toMatchObject({ '@type': 'WebApplication', url: site, applicationCategory: 'MultimediaApplication' });
  // Un bloc de données en ligne n'est pas un script exécuté : la CSP (sans 'unsafe-inline') ne le bloque pas.
  expect(errors).toEqual([]);

  // L'image de partage peut être affichée depuis un autre site ; la page, elle, reste réservée au sien.
  const og = await request.get('/og.png');
  expect(og.headers()['content-type']).toBe('image/png');
  expect(og.headers()['cross-origin-resource-policy']).toBe('cross-origin');
  expect((await request.get('/')).headers()['cross-origin-resource-policy']).toBe('same-origin');
  expect(await (await request.get('/sitemap.xml')).text()).toContain(`<loc>${site}</loc>`);
  expect(await (await request.get('/robots.txt')).text()).toContain(`Sitemap: ${site}sitemap.xml`);
  // L'image de partage ne sert qu'aux réseaux sociaux : le service worker ne la garde pas.
  expect(await (await request.get('/sw.js')).text()).not.toContain('og.png');
});

test('hors ligne, seules les polices de l’interface sont gardées', async ({ request }) => {
  const worker = await (await request.get('/sw.js')).text();
  const fonts = [...worker.matchAll(/assets\/([\w-]+?)-(?:wdth|400)-normal-[\w-]+\.woff2/g)].map(([, name]) => name).sort();
  expect(fonts).toEqual(['archivo-latin', 'archivo-latin-ext', 'geist-mono-latin', 'geist-mono-latin-ext']);
  expect(worker.match(/\.woff2/g)).toHaveLength(4);
});
