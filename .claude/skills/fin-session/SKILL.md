---
name: fin-session
description: Vérifie le site, fait le commit et l'envoie sur GitHub. À utiliser quand l'utilisateur dit qu'il a fini, qu'il veut envoyer, pousser ou publier son travail, ou à la fin d'une session où des fichiers ont changé.
---

# Fin de session

L'utilisateur a demandé que son travail soit envoyé sur GitHub à la fin de chaque session. Le push peut
mettre le site en ligne pour d'autres élèves : on n'envoie donc que ce qui est vérifié.

1. `git status --short` et `git diff --stat`. S'il n'y a ni changement ni commit à envoyer, le dire et s'arrêter.
2. `npm run verifier` (types et contenu), puis `npm run build`.
   Si `npm run dev` tourne, demander de l'arrêter avant : les deux écrivent dans `.next`.
   En cas d'erreur, la corriger. Si ce n'est pas possible, s'arrêter et l'expliquer, sans commit ni push.
3. Ajouter les fichiers par leur nom, jamais avec `git add -A`. Laisser de côté `.env*`, les sauvegardes
   (`sauvegarde-*.zip`, `progression-ats-*.json`), `Claude outputs/` et tout fichier inattendu : les signaler.
4. Un commit par sujet, avec un message court en français qui dit ce qui change pour l'élève.
   Exemple : `Corrige le signe du travail dans le cours de thermodynamique`.
5. `git push`. Si GitHub refuse parce que le dépôt distant a avancé : `git pull --rebase`, refaire l'étape 2, puis
   `git push`. Ne jamais utiliser `--force`. En cas de conflit, demander à l'utilisateur.
6. Répondre en deux ou trois lignes : ce qui a été envoyé, et ce qui a été laissé de côté.
