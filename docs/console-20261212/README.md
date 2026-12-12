# Finition de la console JP Services

La comparaison part du commit de production [b559382](https://github.com/MPOLO-Jean-Paul/JP-SERVICES-SITE/commit/b559382a6e42a74eeb95b2247f4c06686e05917e). Les captures ont été faites avec le même compte fictif sur PostgreSQL local.

| Écran | Correction |
| --- | --- |
| Panneau latéral | Profil et commandes séparés. « Voir le site » et « Se déconnecter » restent sous l’avatar. La recherche de rubrique accepte les accents manquants. Le panneau indique la rubrique ouverte, défile indépendamment et rend le focus au bouton après Échap. Quand la fenêtre passe à la largeur bureau, le panneau se ferme et libère le défilement. |
| Tableau de bord | Demandes à traiter et actions de publication en premier. Les compteurs et les listes récentes restent accessibles. Le bloc de bienvenue illustré et la grille qui répétait le menu ont été retirés. |
| Messages | Sur téléphone, le choix d’un message ouvre sa fiche avec retour à la liste. Les états de notification restent lisibles. Si la messagerie est indisponible, l’écran ouvre le diagnostic. |
| Logiciels et réglages | Les tableaux débordants affichent une indication de défilement et peuvent défiler au clavier. Les réglages conservent des titres explicites et une seule présentation des groupes. |

[Captures mobiles à 390 px](390.webp) · [Captures bureau à 1440 px](1440.webp)

Les règles de présentation de la console sont regroupées dans [console.css](../../src/app/admin/console.css). Les [tests de la console](../../tests/e2e/admin.spec.ts) couvrent l’ouverture des rubriques, la recherche sans accent, l’apparence sombre dans le tiroir, Échap, le changement de largeur, la position et le fonctionnement de la déconnexion, les tableaux et la boîte de réception. La [régression photo](../../tests/e2e/photo-audit.spec.ts) couvre les téléversements d’actualité et d’équipe, ainsi que le remplacement. Les contrôles mobiles sont réalisés dans Chromium à taille de fenêtre émulée.

Un essai complémentaire a chargé une image de profil fictive. Les sept configurations à 320, 360, 390, 768, 1024 et 1440 px ont gardé la déconnexion visible sous l’image. Le texte a été testé à 200 % à 320, 360, 390, 768 et 1440 px.
