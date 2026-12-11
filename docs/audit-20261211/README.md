# Audit JP Services du 11 décembre 2026

Base de la branche et commit actif du service Render `jp-services-official-free` : [`5dc6f6e`](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/commit/5dc6f6eedfb14e1219b03f9b650dcbc78627650a), déploiement [`dep-dce3bhvlot8c73f9a7fg`](https://dashboard.render.com/web/srv-dbu70don74is73fkhr90/deploys/dep-dce3bhvlot8c73f9a7fg). Les aperçus automatiques de ce service étaient désactivés.

La [PR #13](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/pull/13) restait ouverte. Cette branche reprend son budget de transport, la préparation des fichiers dans le navigateur et les indications de taille. Elle ajoute un contrôle de l’écriture concurrente. Les URL dynamiques de la [PR #19](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/pull/19), les adresses Services de la [PR #20](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/pull/20) et la prise en charge Resend de la [PR #21](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/pull/21) sont déjà dans le point de départ. Les PR ouvertes [#18](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/pull/18), [#12](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/pull/12) et [#6](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/pull/6) couvrent d’autres sujets.

## Défauts confirmés et preuves

| Priorité | Constat | Correction et preuve |
| --- | --- | --- |
| Haute | Un PNG de 1 298 920 octets envoyait la création d’actualité du commit actif vers une réponse HTTP 500. Le code supprimait l’ancien fichier avant l’écriture SQL. | Formats et limites annoncés, compression WebP des grandes photos, rejet lisible et conservation des champs. La [régression Playwright](../../tests/e2e/photo-audit.spec.ts) crée et édite une actualité et un membre, refuse un fichier illisible, force une erreur SQL après dépôt et vérifie que l’ancien fichier reste accessible jusqu’au remplacement réussi. |
| Haute | Après l’écriture de Contact, le résultat de l’envoi était ignoré. L’interface affirmait que le message avait été transmis dans tous les cas. | [Notification enregistrée en base](../../src/server/services/contact-notifications.ts), états visibles dans Messages et relance conditionnelle. Les [tests PostgreSQL](../../tests/unit/contact-notifications.int.test.ts) simulent l’envoi réussi, le refus, deux relances concurrentes, la réponse incertaine et le refus d’écriture. L’historique des anciens messages est signalé comme inconnu. |
| Haute | Pendant le relevé à froid, Firecrawl a reçu l’écran Render HTTP 503 sur Services et le sitemap a dépassé 25 secondes. Les trois routes SEO contrôlées à chaud répondaient en 200 depuis Render. | Les réponses à chaud contenaient `x-render-origin-server: Render` et `cf-cache-status: DYNAMIC`, sans `x-jp-seo-source`. Le [Worker et ses tests](../../cloudflare/seo/worker-check.mjs) couvrent une origine indisponible et écartent les URL filtrées, privées ou dupliquées. La mise en service effective du Worker reste à vérifier hors de cette PR. |
| Moyenne | Le sommaire mobile masquait sa barre de défilement. L’illustration d’accueil indiquait « Session en direct » sans correspondre à une session. | Indication de défilement et accès aux sept liens. L’illustration indique « Exemple de session ». Le [test des parcours](../../tests/e2e/site-audit.spec.ts) couvre le devis prérempli, le tiroir après défilement, sa zone scrollable, le retour de focus et la recherche. |
| Moyenne | En anglais, le bouton de devis en bas de Services affichait « Request a quote » et ouvrait Contact avec le sujet français. | Les deux boutons partagent maintenant le même lien localisé. Le [test Chromium](../../tests/e2e/site-audit.spec.ts) suit les quatre combinaisons de bouton et langue jusqu’au champ Sujet. |
| Moyenne | À 200 % de taille de texte, la barre de navigation débordait de 202 à 303 px à 720 px et de 60 px à 390 px. Contact présentait le formulaire sans action visible dans l’en-tête. Les liens juridiques étaient surtout accessibles depuis l’inscription. | Les commandes du menu peuvent revenir à la ligne. Contact affiche un accès direct au formulaire. Connexion et Inscription partagent les liens vers les conditions, la confidentialité, les cookies et l’aide. Les tests couvrent la lecture agrandie, les contrôles et le focus. |
| Moyenne | Un ancien code de récupération survivait à un changement volontaire de mot de passe. La désactivation et la suppression des sessions étaient deux écritures distinctes. | Relecture du parcours serveur, invalidation du code au changement de mot de passe et [transaction de désactivation](../../src/server/actions/admin/users.ts). Le [contrôle de chemin](../../src/app/uploads/%5B...path%5D/route.ts) applique la séparation des logiciels après normalisation. |

## Référencement

Relevé public distinct de Firecrawl :

| Route | Première observation | Relevé suivant |
| --- | --- | --- |
| `/robots.txt` | HTTP 200 en 0,28 s, sans marqueur du Worker | HTTP 200 en 0,62 s, `text/plain`, origine Render |
| `/sitemap.xml` | Délai dépassé après 25 s | HTTP 200 en 0,66 s, `application/xml`, origine Render |
| Fichier de validation Google | — | HTTP 200 en 0,38 s, origine Render |
| `/services` | HTTP 503 lors du relevé Firecrawl | HTTP 200 et canonique `https://jp-services.org/services` dans le HTML |

Le sitemap public lu contient 18 URL uniques, sans requête ni fragment, dont Services. La lecture Firecrawl d’une URL filtrée des formations a renvoyé HTTP 200, un titre et une description cohérents, et `og:url` sur `/formations`. Les tests Chromium vérifient en plus la balise canonique des catalogues et le partage des filtres. Ces observations portent sur les réponses et les liens présents dans le HTML.

Le relevé du 11 décembre à 19 h 35 UTC a renvoyé HTTP 200 pour `robots.txt` (1,12 s), `sitemap.xml` (1,13 s) et le fichier de validation (1,03 s). Les trois réponses portaient `x-render-origin-server: Render` et `cf-cache-status: DYNAMIC`, sans `x-jp-seo-source`. Le sitemap contenait toujours 18 entrées uniques sur le domaine HTTPS canonique et `robots.txt` déclarait son adresse. L’état de veille de Render au moment de ce relevé est inconnu.

## Captures et résultats locaux

Les planches réunissent 42 captures de l’accueil, des services, des formations, des logiciels, du contact, de la connexion et de l’inscription. La colonne de gauche montre le commit Render. Celle de droite montre la branche de la PR à la même largeur. [360 px](360.webp) · [390 px](390.webp) · [1440 px](1440.webp)

| Vérification | Résultat local |
| --- | --- |
| TypeScript, ESLint et compilation de production | Réussis |
| Vitest sur une base PostgreSQL isolée et fraîche | 26 tests réussis |
| Worker SEO | 6 tests réussis, dont le repli après 503 et après délai dépassé |
| Playwright lors de l’audit initial | 5 tests d’audit réussis, dont les fichiers synthétiques de plus de 1 Mio et le texte agrandi à 200 % |
| Contrôle du devis sous charge | Le scénario avait échoué au premier essai en CI, puis réussi à la relance. Douze essais locaux ont réussi sur Chromium avec processeur ralenti quatre fois, latence de 110 ms et débit descendant limité à 200 Ko/s. |
| Régression du sujet de devis | Sur `183a8e8`, le test a échoué sur le lien de bas de page en anglais. Après correction, le test vérifie en local les deux boutons dans chaque langue et le sujet dans Contact. Le scénario mobile de devis, tiroir et recherche a également réussi. |
| Catalogues sans contenu | 2 tests Playwright réussis sur ordinateur et mobile émulé, sur base vide |

## Vérifications et limites

- Chromium avec des données synthétiques pour les captures et les tests. Les largeurs 360 et 390 px sont des émulations mobiles. La largeur 1440 px est un écran Chromium simulé. Le redimensionnement du texte est exercé par l’agrandissement CSS de la racine. Aucun appareil Android ou iPhone physique n’a été utilisé.
- Relecture indépendante du diff avec priorité aux sessions, aux rôles, aux photos et à l’atomicité de la messagerie. La revue a porté sur le code et les assertions. Les tests ont tourné sur PostgreSQL local ou éphémère.
- [CSP Report-Only](../../next.config.ts) préparée pour le [profil de validation](../../render.validation.yaml). Elle s’observe dans les consoles des navigateurs de test. Google et Jitsi sont contrôlés avec des intégrations simulées. Avant d’envisager une politique bloquante, il reste à observer le parcours OAuth et une visioconférence avec des comptes de test sur une véritable préproduction.
- Aucune fusion, aucun déploiement, aucune modification DNS ou de secret, aucune demande de crawl, et aucun envoi d’e-mail depuis la production.
