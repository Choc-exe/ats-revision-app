# Prépa ATS, site de révision

Site Next.js en français pour réviser le concours ATS ingénierie industrielle. Il est partagé avec d'autres élèves,
de diplômes différents, qui passent le concours en 2027 ou en 2028. Le `README.md` dit où se trouve chaque chose.

## Commandes

- `npm run dev` : le site sur http://localhost:3000
- `npm run verifier` : types et contenu, en quelques secondes. À lancer après chaque changement.
- `npm run build` : construction complète, avant un envoi. Pas en même temps que `npm run dev`.

## Règles

- **Rien de réglé pour une seule personne.** Ce qui dépend de l'élève passe par son profil (`src/lib/profile.ts`,
  `useProfile`) ou par sa session (`src/lib/concours.ts`). Ne pas écrire une année de concours en dur ailleurs.
- **Le moins de données possible.** Par défaut, tout le monde est invité : la progression reste dans le navigateur.
  Quelques comptes fixes (`src/lib/comptes.ts`) la synchronisent entre appareils (`src/lib/sync.ts`) : un prénom ou un
  surnom, pas d'e-mail, pas d'inscription. Jamais de mot de passe ni d'empreinte dans le dépôt, qui est public.
  Ce que le serveur enregistre est décrit dans `src/app/mentions-legales/page.tsx` : à mettre à jour en même temps.
- **Sécurité : certains visiteurs ont de mauvaises intentions.** Une donnée venue d'un fichier ou du compte passe par
  `src/lib/clean-progress.ts`. Une route qui modifie un compte vérifie `fromThisSite` et la session. Une adresse externe
  s'ajoute dans `next.config.ts`, sinon le navigateur la bloque. Pas de `dangerouslySetInnerHTML` hors KaTeX.
- **Toute nouvelle donnée enregistrée** doit passer par `exportProgress`, `importProgress` (fusion) et `PROGRESS_KEYS`.
- **Ne jamais changer l'`id`** d'une carte ou d'une question publiée : la progression des élèves y est attachée.
- **Contenu juste avant tout.** Refaire les calculs. Après un changement de fond, faire relire le chapitre par l'agent
  `relecteur-contenu`. Une date ou un coefficient vient de la notice officielle ; sinon, écrire « à confirmer ».
- **Niveau prépa.** Pas de question de bon sens ou de conseil (« Que fais-tu quand tu hésites ? », durée de l'épreuve).
  Une question teste une connaissance, un calcul ou la compréhension d'un texte.
- **Impossible à deviner sans le cours.** Avant d'ajouter une question, chercher à y répondre par simple logique.
  Si on y arrive (choix absurdes ou qui se contredisent, réponse visible sur le dessin, une seule opération évidente),
  la refaire : données à exploiter, plusieurs étapes, mauvais choix tous plausibles.
- **Textes simples**, en tutoyant l'élève. Commentaires du code en français.
- Python du programme ATS : pas de récursivité, de numpy, de listes par compréhension, de tranches, de `[0] * n` ni de `.pop()`.
- Couleurs : bleu pour les actions, rouge pour les formules à savoir. Vérifier le mode sombre et le mobile.

## Économiser les tokens

- Partir du tableau « Où se trouve quoi » du `README.md`, puis chercher avec Grep. Ne lire que la partie utile d'un fichier.
- Ne pas ouvrir `content/` en entier : seulement le chapitre concerné. Exception : une relecture lit tout le chapitre.
- Ne pas afficher les longues sorties : garder les erreurs et les dernières lignes.
- Réponses courtes, sans répéter le code modifié.

## Fin de session

Quand l'utilisateur a fini et que des fichiers ont changé, utiliser le skill `fin-session`.
