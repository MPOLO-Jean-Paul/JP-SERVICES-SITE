# Campagnes JP Services
- Administration : /admin/publicites. Les campagnes commencent en brouillon par défaut. Choisir Publiée et la date de début pour rendre la page accessible. La date de fin est inclusive en UTC+2 (Lubumbashi). Pause et archivage retirent la page publique.
- Diffusion interne : bandeau non intrusif, liste /annonces, page par campagne et métadonnées sociales, sitemap, partage manuel. Les images téléversées sont publiques même en brouillon ; ne pas téléverser de document confidentiel.
- Migration : pnpm db:migrate avant déploiement, sur une base de recette puis production selon la procédure habituelle.
- Diffusion externe : utiliser le lien de la campagne comme destination dans Google Ads, Microsoft Advertising ou Meta Ads depuis un compte autorisé. Aucun compte connecté, budget engagé, ciblage, pixel, notification push, envoi automatique ni achat publicitaire dans cette version. Pas de garantie de viralité.
- Recette : vérifier accès non-admin, brouillons, dates, pause, affichage mobile/desktop, image et partage ; exécuter lint, types, migration et tests. Les statistiques de portée externes nécessitent des intégrations séparées.

## Perfectionnement
- Recherche, filtres, aperçu enregistré réservé à l’admin, pause immédiate.
- Liens UTM par canal et partage manuel sur WhatsApp, Telegram, Facebook et LinkedIn. Les régies restent externes ; aucune publication payante automatique.
- Statistiques quotidiennes agrégées par canal : vues de la fiche et clics CTA (pas les impressions du bandeau, visiteurs uniques ou conversions). Consentement analytics requis côté client et cookie côté serveur. Aucun identifiant individuel dans les métriques. Limitation de débit existante, échec de mesure sans bloquer la navigation. Les chiffres peuvent être affectés par des bloqueurs, des visites répétées et du trafic automatisé ; non adaptés à la facturation.
- Migration 0004 requise. Tests unitaires et recette Playwright du cycle brouillon/publication/pause.

- La recette vérifie aussi le refus des événements cross-origin, l’absence de comptage sans consentement et après mise en pause. L’aperçu représente uniquement le dernier enregistrement.

## Planification et conversions
Budget total prévisionnel en USD, CDF ou EUR, objectif, pays (codes ISO à deux lettres) et villes. Le ciblage est un plan à reporter dans les régies, non une géorestriction. Conversion : demande de contact persistée, uniquement si le lien CTA mène à /contact, avec consentement, attribution déclarative non probante. Aucun suivi des ventes. Migration 0005 requise.

## Web Push (opt-in)
Migration 0006. Service désactivé par défaut. Configurer une application OneSignal dédiée aux annonces volontaires du domaine canonique HTTPS, sans prompt automatique ni import de contacts ; créer un segment exclusivement opt-in. Renseigner JP_PUSH_APP_ID, JP_PUSH_API_KEY (secret serveur) et JP_PUSH_OPTIN_SEGMENT, puis JP_PUSH_ENABLED=1 uniquement en recette. Vérifier désabonnement, permissions et coûts avant activation production. Le worker OneSignal est isolé sous /push/onesignal/. Envoi manuel unique d’une campagne active, confirmation explicite, verrou atomique ; toute réponse incertaine bloque le renvoi automatique. Vérifier le résultat dans le fournisseur. Sources: https://documentation.onesignal.com/docs/en/onesignal-service-worker et https://documentation.onesignal.com/reference/push-notification.

## Indicateurs et export
- KPI principal : demandes de contact attribuées (formulaire réellement enregistré). Les vues de fiches et les clics CTA sont des indicateurs intermédiaires ; taux clics/vues = clics / vues × 100, absent si aucune vue. Les conversions ne sont pas des ventes et l’attribution déclarative ne prouve pas la causalité.
- L'export JSON réservé aux administrateurs contient le brief, le budget prévisionnel, les cibles, les liens UTM et les agrégats journaliers par canal. Ce n'est pas un format d'import natif des régies. Aucune dépense ni impression externe n'est estimée ou inventée.
- Les comptes Google Ads, Meta Ads et Microsoft Advertising ne sont pas reliés : configurer leurs comptes et permissions avant une intégration API de création ou de reporting. Utiliser des campagnes externes en pause pour une première recette et exiger une validation distincte pour toute dépense.

## Diffusion organique Facebook et Telegram
Migration 0007. JP_SOCIAL_ENABLED=0 par défaut. Configurer une Page Facebook autorisée (jeton Page avec pages_manage_posts et version Graph supportée), et/ou un bot administrateur de la chaîne Telegram officielle. Aucun envoi à des comptes individuels. Les jetons sont réservés au serveur. Une action manuelle confirmée par canal publie le texte et le lien UTM. Verrou unique, référence fournisseur enregistrée, pas de renvoi automatique. Les publications déjà envoyées ne sont pas supprimées à la pause. Tester sur une page/chaîne de recette avant activation. Docs : https://developers.facebook.com/docs/graph-api/reference/page/feed/ et https://core.telegram.org/bots/api. Les API de publicité payante restent à connecter.

## Rapports payants en lecture seule
Migration 0008 : rattachement manuel des IDs Google et Meta. Rapport par régie sur 7, 30 ou 90 journées closes. Google OAuth refresh + developer token, GAQL search ; Meta jeton ads_read et compte explicitement vérifié. Configuration serveur désactivée par défaut. Aucune création, activation ni modification de campagne externe. Aucun total de devises mixtes ; absence de réponse distinguée de dépenses nulles. Pas de secrets en sortie ou logs. Tester avec comptes autorisés de recette avant activation. Sources: https://developers.google.com/google-ads/api/rest/examples et https://developers.facebook.com/documentation/ads-commerce/marketing-api/insights.

## Stabilisation des rapports
Validation stricte des réponses JSON, y compris tableaux vides ou incomplets, compte Meta, identifiant Google, dates et unités. Aucune valeur monétaire substituée à un résultat absent. Tests unitaires par fixtures hors réseau et recette de la page sans configuration. Identifiants de champs de confirmation distincts pour l’accessibilité.
