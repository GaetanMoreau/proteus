# Audit Modern Web Guidance

Audit du 30 décembre 2026, branche `seo-minimal`, commit `0b7c2f9`. Aucun code modifié.

- **Référence** : guides du plugin `modern-web-guidance` 1.0.5, lus dans leur copie locale. Leur nom figure entre accents graves. Le scanner `legacy-scan`, qui passe par npx, n'a pas été lancé.
- **Cible** : Baseline « widely available » (le projet n'a pas de CLAUDE.md qui en fixe une autre).
- **État de départ** : propre. Types, lint, 58 tests unitaires et navigateur, build et 19 tests e2e passent.
- **Mesures** : build servi par Wrangler en local, Chromium 159 sans interface. Ni Safari, ni Firefox, ni lecteur d'écran réel, ni production n'ont été testés.

## 1. Verdict

1. La base est saine : HTML natif, CSP stricte, aucun script tiers, premier affichage rapide et stable, aucune fonction hors Baseline indispensable au fonctionnement.
2. Un défaut sérieux : le cache des encodeurs peut garder une page HTML à la place d'un module WebAssembly, et le format reste alors cassé, même après rechargement.
3. Le reste concerne surtout l'accessibilité (annonces, focus, couleurs forcées), avec des corrections courtes.

## 2. Écarts, triés par impact

« Vérifié » : reproduit ou mesuré pendant l'audit. « Lecture » : déduit du code et du guide.

| # | Domaine | Constat | Guide | Où | Correction | Effort |
|---|---|---|---|---|---|---|
| 1 | Cache, fiabilité | Un `.wasm` absent du serveur reçoit `index.html` avec un statut 200. `CacheFirst` garde cette réponse : l'encodeur échoue ensuite à chaque essai, et l'écran hors ligne l'annonce « ✓ disponible ». **Vérifié**, y compris après retour du bon fichier et rechargement. Peut arriver quand un onglet ou service worker ancien demande un encodeur renommé par un déploiement ; la durée de conservation des anciens fichiers par Cloudflare n'a pas été vérifiée. | `performance` (service workers : versions, `CacheableResponsePlugin`) | `vite.config.ts:52-59`, `src/offline.ts:53-59` | N'accepter en cache que les réponses `Content-Type: application/wasm`. Changer le nom du cache, pour abandonner les entrées déjà fautives. | S |
| 2 | Accessibilité | Ajout d'images, fin de lot et erreurs ne sont pas annoncés. **Vérifié** : aucun changement dans une région live pendant un lot de trois images dont une illisible. | `accessibility` §8 (WCAG 4.1.3), `progress` | `src/components/ImageList.tsx:52`, `src/components/ImageRow.tsx:69` | Une seule région `role="status"`, toujours présente, avec un message court à l'ajout et à la fin du lot, erreurs comprises. Pas d'annonce à chaque étape. | S |
| 3 | Accessibilité | Le focus retombe sur `<body>` après « Vider la liste », « Retirer les images en erreur » et « Garder la position ». **Vérifié**. Même risque pour « Annuler le reste », « Relancer » et « Réessayer » (lecture). | `html` §6, `accessibility` §5 (WCAG 2.4.3) | `src/components/SettingsPanel.tsx:62,100,104`, `src/components/ImageList.tsx:54,89`, `src/components/ImageRow.tsx:74-88` | Déplacer le focus avant la disparition du bouton, comme le fait déjà `remove()` (`ImageList.tsx:28`). | S |
| 4 | Accessibilité | En couleurs forcées (contraste élevé de Windows), les barres de progression sont vides, et le format choisi ne se distingue que par la graisse. **Vérifié** par capture. | `color` (Forced Colors Mode) | `src/styles/settings.css:118`, `src/styles/controls.css:142`, `src/styles/image-list.css:25-31` | Bloc `@media (forced-colors: active)` avec des couleurs système (`Highlight`, `HighlightText`, `CanvasText`). | S |
| 5 | Performance (INP) | Le zip est assemblé sur le fil principal, qui se bloque : 55 ms pour 20 Mo, 270 ms pour 100 Mo, 670 ms pour 250 Mo. **Vérifié** sur ce Mac ; un téléphone sera plus lent. | `performance` (au-delà de 250 ms : Web Worker) | `src/queue/zip.ts:7-11` | Exécuter `zipSync` dans un worker du site : la CSP l'autorise, contrairement aux workers `blob:` de fflate. Aucune dépendance en plus. | M |
| 6 | Sécurité | La CSP n'empêche pas WebRTC : la page peut encore collecter des candidats réseau (**vérifié**). C'est un canal de sortie possible, alors que « rien n'est envoyé » est la promesse du produit. | `restrict-outbound-connections` | `public/_headers:2` | Ajouter `Connection-Allowlist: (response-origin); redirects=allow`. Hors Baseline (Chrome et Edge 152+), ignoré ailleurs, la CSP restant le repli. **Vérifié** : aucun candidat, et tous les formats marchent. Sans `redirects=allow`, le service worker ne s'installe plus. | S |
| 7 | Accessibilité mobile | Les champs de taille sont en 14 px : iOS zoome sur la page à la saisie. Taille **vérifiée**, zoom non testé sur iOS. | `forms` §5 | `src/styles/base.css:29-34`, `src/styles/settings.css:176` | `font-size: max(1rem, 1em)` sur ces champs. | S |
| 8 | Accessibilité tactile | Les cibles de 44 px dépendent de la largeur d'écran, pas du pointeur. Sur tablette tactile de 1024 px, les boutons d'une ligne font 36 px. **Vérifié**. Le minimum de 24 px est respecté, sauf « Comparer » (19 px de haut, exception d'espacement possible). | `form-factor-adaptation`, `accessibility` §5 | `src/styles/controls.css:148`, `src/styles/settings.css:151` | Étendre la règle à `(pointer: coarse)`. | S |
| 9 | Accessibilité | Une image zoomée défile dans une zone sans focus ni nom : pas de défilement au clavier garanti dans tous les navigateurs. Lecture. | `form-factor-adaptation` (contenu à deux dimensions) | `src/components/Comparison.tsx:130,159` | `tabIndex={0}`, `role="region"` et un nom, quand l'image déborde. | S |
| 10 | Accessibilité | Le titre de l'onglet ne change pas dans la vue comparaison. **Vérifié**. | `accessibility` §4 (WCAG 2.4.2) | `src/App.tsx:49-58` | Mettre à jour le titre : « photo.jpg, comparaison · Proteus ». | S |
| 11 | Accessibilité mobile | La barre de téléchargement fixe peut masquer l'élément qui reçoit le focus. Lecture. | `form-factor-adaptation` (WCAG 2.4.11) | `src/styles/settings.css:343` | `scroll-padding-bottom` égal à la hauteur de la barre. | S |
| 12 | Accessibilité | Safari retire la sémantique des listes en `list-style: none`. Lecture, non testé sur Safari. | `accessibility` §2 | `src/components/ImageList.tsx:96`, `src/components/Commitments.tsx:4`, `src/components/OfflineNotice.tsx:27` | `role="list"`, avec une exception ESLint si besoin. | S |
| 13 | Performance, mémoire | La vignette de 56 × 42 px charge la photo d'origine : 24 Mpx à décoder pour une miniature. `loading="lazy"` limite l'effet. Coût non mesuré. | `performance` (images à la bonne taille) | `src/components/ImageRow.tsx:27`, `src/queue/queue.ts:144` | Produire une petite vignette dans le worker, qui a déjà décodé l'image. À mesurer d'abord. | M |
| 14 | CSS mobile | `100vh` ne suit pas la barre d'adresse mobile : la page peut dépasser l'écran sans raison. Lecture. | `css-layout` §7, `responsive-design` | `src/styles/base.css:9,21` | `100dvh` (Baseline widely available). | S |
| 15 | CSS | Hauteurs fixes sur des blocs de texte. Aucun débordement constaté avec un texte à 200 %, le risque est donc faible. | `typography` (WCAG 1.4.12) | `src/styles/settings.css:109,148,167` | `min-height` à la place de `height`. | S |
| 16 | Performance | La graisse 500 de Geist Mono est importée sans être utilisée. Avec les sous-ensembles cyrillique, vietnamien et symboles, 83 ko sont gardés d'avance par le service worker. | `performance` (polices) | `src/main.tsx:8`, `vite.config.ts:44` | Retirer l'import et exclure ces fichiers du précache. | S |
| 17 | Sécurité | Pas de `X-Frame-Options`. `frame-ancestors 'none'` couvre déjà les navigateurs visés. | `security` §1.4 | `public/_headers` | Ajouter `X-Frame-Options: DENY`. | S |
| 18 | PWA | Le manifeste n'a pas d'`id` : l'identité de l'application dépend de `start_url`. | `install-web-app` | `vite.config.ts:24-39` | `id: '/'`, égal à la valeur calculée aujourd'hui : rien ne change pour les installations existantes. | S |
| 19 | Sécurité | Trusted Types n'est pas appliqué. L'activer tel quel bloque l'application (**vérifié**) : les adresses de workers et du service worker doivent passer par une politique, y compris dans les encodeurs tiers. Le code n'écrit jamais de HTML brut, le gain est donc limité. | `trusted-types`, `security` §3.3 | `public/_headers:2`, `src/processing/client.ts:46` | Politique limitée aux scripts du site. Baseline « newly available » : protection en plus, sans effet ailleurs. | M |

### Suggestions, sans défaut constaté

- **Thème sombre** (`dark-mode`, `color`) : absent, mais `color-scheme: light` est déclaré et la direction artistique est claire. C'est un choix de design, pas une correction. Effort L.
- **Taille de texte du système** (`respect-os-text-scale`) : `<meta name="text-scale" content="scale">` est envisageable après l'écart 15, car les tailles sont déjà en `rem`. Hors Baseline, ignoré ailleurs.
- **Champs dans leur `<label>`** (`accessibility` §3) : correct. Un couple `for`/`id` explicite aide certains logiciels de commande vocale.
- **Sans JavaScript** (hors guides) : la page est blanche. Un court `<noscript>` suffirait.

### Pistes écartées après mesure

- **Précharger les polices** (`performance`) : sur réseau lent simulé, le premier affichage passe d'environ 1,0 s à 1,5 s, pour un CLS déjà à 0,0007 au plus. À ne pas faire.
- **`font-size-adjust`** (`visually-stable-font-fallbacks`) : même raison, pas de décalage à corriger.
- **`content-visibility` sur la liste** (`defer-rendering-heavy-content`) : ajouter 300 petites images ne produit qu'une tâche longue, de 51 ms.
- **HTML en `NetworkFirst`** (`performance`) : le précache garde ensemble une page et ses fichiers de la même version, et permet le hors ligne. L'écart au guide est justifié.

## 3. Déjà conforme

**Performance**
- LCP d'environ 1,0 s et CLS quasi nul (réseau à 1,6 Mbit/s, processeur ralenti 4 fois, médiane de 5 essais).
- Script en module, non bloquant : `index.html:44` (`performance`).
- Encodeurs chargés à la demande : `src/processing/encode.ts:6-24` (`performance`).
- Traitement des images dans des workers : `src/processing/client.ts:46` (`performance`).
- Vignettes dimensionnées, en chargement différé : `src/components/ImageRow.tsx:27` (`html` §3).
- Cache de retour arrière : ni `unload` ni `no-store` dans le projet (`performance`). Non testé en navigation réelle.

**HTML et formulaires**
- Boutons, liens, `fieldset`/`legend`, `output` et curseurs natifs : `src/components/SettingsFields.tsx:20-60` (`html`, `forms`, `slider`).
- Quatre formats en boutons radio visibles : `src/components/SettingsFields.tsx:24` (`forms` §1).
- Repli des réglages avec `aria-expanded` : `src/components/SettingsPanel.tsx:46-52` (`accessibility` §2). `<details>` conviendrait moins, le panneau restant ouvert sur ordinateur.

**CSS**
- `:has()` à la place de classes gérées en JS : `src/styles/settings.css:118` (`css` §3).
- Tailles de texte en `rem`, jetons centralisés : `src/styles/tokens.css:22-27` (`typography`, `css` §5).
- Focus visible partout : `src/styles/base.css:93` (`accessibility` §5).
- `accent-color` hors Baseline, avec l'apparence du navigateur comme repli : `src/styles/base.css:38` (`brand-consistent-forms`).

**JavaScript**
- `findLast` et `at` natifs : `src/components/Comparison.tsx:48` (`js`). Build Vite réglé par défaut sur Baseline « widely available ».
- React, fflate et les encodeurs n'ont pas d'équivalent natif qui les remplace ici.

**Sécurité**
- CSP partant de `default-src 'none'`, sans `unsafe-inline` : `public/_headers:2` (`security` §3.2).
- COOP, COEP et CORP, nécessaires au multicœur : `public/_headers:3-5` (`security` §3.6).
- HSTS, `nosniff`, `Referrer-Policy`, `Permissions-Policy` : `public/_headers:6-9` (`security`).

**Accessibilité**
- Langue, repères, un seul `h1`, icônes décoratives masquées : `index.html:2`, `src/components/icons.tsx:2` (`accessibility`).
- Focus géré à l'ouverture et à la fermeture de la comparaison : `src/App.tsx:49-58`, `src/components/Comparison.tsx:32` (`html` §6).

**Non applicable**
- Speculation rules et transitions entre documents : application d'une seule page.
- `dialog`, `popover`, `inert` : aucune fenêtre modale ni menu. Le calque de dépôt est purement visuel.
- `prefers-reduced-motion` et animations au défilement : aucune animation ni transition.
- `:user-invalid`, `autocomplete` : aucun formulaire envoyé, aucun champ obligatoire ni donnée personnelle.
- Cookies et SRI : aucun cookie, aucune ressource externe.
- Écouteurs passifs : aucun écouteur `touch` ou `wheel`.
- Rapports CSP (`report-to`) : aucun serveur pour les recevoir, et ce serait un envoi de données.
- Propriétés logiques et container queries : interface en français seulement, et aucun composant réutilisé dans des largeurs qui le justifient.

Les guides lus datent `:has()`, `dvh` et les transformations individuelles. Ils ne donnent pas de date pour l'imbrication CSS, `color-mix()`, `OffscreenCanvas` ou les workers en module : leur statut Baseline n'a donc pas été confirmé par cette référence. Sans `OffscreenCanvas`, l'application affiche un écran d'explication (`src/main.tsx:17`).

## 4. Plan de correction

Un commit par lot. À chaque lot : types, lint, tests, build et e2e. Les lots sont indépendants, sauf mention.

| Lot | Contenu | Écarts | Test à ajouter | Effort |
|---|---|---|---|---|
| 1 | Cache des encodeurs | 1 | e2e : une réponse HTML pour un `.wasm` n'est pas gardée, et la conversion remarche ensuite | S |
| 2 | Annonces, focus, titre de l'onglet | 2, 3, 10 | e2e : texte de la région `status`, élément qui a le focus, titre | S |
| 3 | Couleurs forcées | 4 | e2e avec `forcedColors: 'active'` : format choisi et barres distincts du fond | S |
| 4 | Tactile et mobile | 7, 8, 11, 14, 15 | e2e mobile et tablette : 44 px, champ à 16 px | S |
| 5 | Zones défilantes et listes | 9, 12 | e2e : défilement au clavier, rôles | S |
| 6 | Zip dans un worker | 5 | Test navigateur du contenu du zip ; le test e2e existant couvre la CSP | M |
| 7 | En-têtes et manifeste | 6, 17, 18 | e2e : en-têtes, installation du service worker, WebRTC bloqué | S |
| 8 | Polices inutiles | 16 | e2e : fichiers absents de `sw.js` | S |
| 9 | Vignettes légères (à décider après mesure) | 13 | Test navigateur : dimensions de la vignette | M |
| 10 | Trusted Types (facultatif, après le lot 6, qui ajoute un worker) | 19 | e2e : tous les formats sans erreur de console | M |

Ordre suivi : 1, 2, 3, 4, 7, 6, 5, 8. **Lots 1 à 8 corrigés le 30 décembre 2026**, un commit chacun ; le tableau des écarts décrit l’état d’avant. Les lots 9 et 10 restent à décider.
