# Campagnes JP Services
- Administration : /admin/publicites. Les campagnes commencent en brouillon par défaut. Choisir Publiée et la date de début pour rendre la page accessible. La date de fin est inclusive en UTC+2 (Lubumbashi). Pause et archivage retirent la page publique.
- Diffusion interne : bandeau non intrusif, liste /annonces, page par campagne et métadonnées sociales, sitemap, partage manuel. Les images téléversées sont publiques même en brouillon ; ne pas téléverser de document confidentiel.
- Migration : pnpm db:migrate avant déploiement, sur une base de recette puis production selon la procédure habituelle.
- Diffusion externe : utiliser le lien de la campagne comme destination dans Google Ads, Microsoft Advertising ou Meta Ads depuis un compte autorisé. Aucun compte connecté, budget engagé, ciblage, pixel, notification push, envoi automatique ni achat publicitaire dans cette version. Pas de garantie de viralité.
- Recette : vérifier accès non-admin, brouillons, dates, pause, affichage mobile/desktop, image et partage ; exécuter lint, types, migration et tests. Les statistiques de portée externes nécessitent des intégrations séparées.
