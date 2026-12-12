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
