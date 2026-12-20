# Yiri — MVP

Yiri est un studio de vibe coding : l'utilisateur décrit un site, l'équipe le construit, il le prévisualise puis le publie.

## Ce qui fonctionne dans ce MVP
- Atelier : description libre, suggestions, conseil de Naya la Stratège.
- Génération : Worker Cloudflare, sélection d'une empreinte visuelle (24 palettes, 12 paires typographiques, 10 structures, 8 familles d'icônes) et modèle Workers AI.
- Aperçu bureau / téléphone dans une iframe isolée, téléchargement du HTML.
- Publication en un clic sur une adresse publique Yiri (/s/<nom>).
- Projets récents et galerie, quota gratuit quotidien, page Applications connectées avec stockage chiffré AES-GCM (OpenRouter actif pour la génération).
- Page Équipe : 12 mascottes, statut honnête Noyau MVP / Phase 2.

## Architecture
- Interface statique : Cloudflare Pages (yiri-web.pages.dev), source dans index.html.
- API : Worker Cloudflare yiri-api (yiri-api.ous-ouedraogo2.workers.dev), source worker.js.
- Stockage : Workers KV (projets, sites publiés, quotas, clés chiffrées).
- Modèle : Workers AI avec repli local sûr si le modèle est indisponible.

## Limites connues du MVP
- Un seul appel de modèle par génération ; les douze agents ne sont pas encore douze appels séparés.
- La publication utilise une URL publique Yiri (/s/<slug>) ; un sous-domaine pages.dev par site viendra après.
- Comptes avec e-mail/mot de passe, OCR, vidéo et automatisations planifiées : phases suivantes.


## État du déploiement
- Interface : https://yiri-web.pages.dev
- API : https://yiri-api.ous-ouedraogo2.workers.dev
- Santé : /api/health (KV et IA liées)
