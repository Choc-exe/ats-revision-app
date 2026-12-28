---
name: nouveau-chapitre
description: Crée un chapitre complet du site (cours, fiche, cartes, QCM, exercices, devoir) au bon format. À utiliser pour ajouter un chapitre, par exemple le nouveau thème de français de l'année.
argument-hint: [matière] [titre du chapitre]
---

# Nouveau chapitre : $ARGUMENTS

## Avant d'écrire

1. Lire `CLAUDE.md`, `src/lib/curriculum.ts` et la partie « Écrire du contenu » du `README.md`.
2. Lire en entier un chapitre récent de la même matière. C'est le modèle pour le ton, la longueur et la structure.
3. S'appuyer sur une source officielle : programme ATS, Bulletin officiel pour le thème de français.
   La citer dans le cours. Sans source, le dire à l'utilisateur au lieu d'inventer.
   Pour une œuvre littéraire : résumer avec ses propres mots, et ne jamais inventer une citation ou un numéro de page.

## Les six fichiers

Dossier `content/<matière>/<NN-titre-court>/`, en minuscules, sans accent, avec le numéro suivant de la matière.

| Fichier | Contenu |
| --- | --- |
| `course.mdx` | Le cours. Résultats à savoir dans `<CriticalFormula>`, erreurs courantes dans `<WarningBox>` |
| `summary.mdx` | La fiche d'une page |
| `flashcards.json` | 15 cartes |
| `qcm.json` | 12 questions, 4 choix chacune, de « Application directe » à « Type Concours » |
| `exercices.mdx` | Huit exercices, du plus simple au niveau du devoir, corrigés dans `<DsSolution>` |
| `ds.mdx` | Un vrai DS, comme en prépa : voir « Écrire un devoir » |

- Graphique dans une question : `"image": { "src", "alt", "width", "height" }`, fichier SVG à fond blanc dans
  `public/images/<matière>/qcm/`. `alt` décrit la figure sans donner la réponse.
- Code dans une question, une carte ou un corrigé : bloc ```` ```python ```` ou ```` ```console ```` (lignes de 45 caractères au plus).
  Exécuter chaque programme avant de publier : la réponse vient de la vraie sortie, pas d'un calcul de tête.
- Identifiants : `fc-<matière>-<NN>-01` et `qcm-<matière>-<NN>-01`, uniques dans tout le site.
- QCM : les mauvais choix correspondent à de vraies erreurs d'élève. Dans `steps`, écrire `[[A]]` pour le premier choix.
- Pas de calculatrice au concours : choisir des valeurs qui se calculent à la main.

## Écrire un devoir

Le devoir doit occuper toute la durée annoncée et avoir le niveau du concours : 3 h en maths et en physique, 4 h en SII et
en français, 2 h en anglais et en informatique. Repères : 25 à 40 questions en maths (certaines en plusieurs étapes), 30 à
40 en physique, 45 à 65 en SII, une vingtaine en informatique, 100 au QCM d'anglais.

- En tête : `title`, `duration`, `points` (la somme des points des questions, en général plus de 20) et `program` (ce que le
  devoir révise : le chapitre, plus les chapitres déjà vus).
- SII et physique : un seul système ou un seul thème réel, des parties indépendantes, des données et des schémas. Maths :
  quatre exercices indépendants. Donner les résultats intermédiaires (« Montrer que… ») pour que l'élève puisse continuer.
- Questions numérotées à la suite d'une partie à l'autre, `12. **(2 pts)** ...`. Un corrigé `<DsSolution>` par partie, avec
  les mêmes numéros. Aucune autre ligne du corrigé ne commence par un nombre suivi d'un point.
- QCM, résumé, dissertation : la partie a des points dans son titre, pas ses questions ; l'élève écrit sa note. Les quatre
  réponses d'un QCM s'écrivent `<Choix a="..." b="..." c="..." d="..." />`, sous la question. Dans un texte à compléter, un
  trou s'écrit `**(51: to load)**` et compte comme une question.
- Français : texte d'environ 590 mots, résumé de 120 mots, dissertation sur une phrase du texte. Une citation d'œuvre est
  vérifiée dans le livre, avec son chapitre ; sinon, résumer le passage sans guillemets.
- Schémas : SVG dans `public/images/<matière>/ds/`, appelés avec `<SchemaPlaceholder>`.
- Sujet original : ne pas recopier un sujet de concours ou de professeur.

## Écrire des exercices de khôlle

Ajouter au moins deux exercices d'oral du chapitre dans `content/kholles/<matière>.json`, rangés dans l'ordre des chapitres.
Un exercice se présente au tableau en 12 minutes environ : 4 ou 5 questions, de plus en plus difficiles, sans calculatrice.

- `id` : `<matière>-<deux-ou-trois-mots>`, à ne jamais changer ensuite (la note de l'élève y est attachée). `part`, obligatoire
  sauf en physique et en informatique : `analyse` ou `algebre`, `mecanique` ou `electrique`, `article` ou `image`.
- `questions` : `prompt`, `solution`, et `hint` si l'élève peut rester bloqué. L'indice met sur la voie, sans la réponse.
- `asks` : deux questions que l'examinateur ajoute (cinq en anglais) : une définition, un théorème, un cas limite, un ordre de
  grandeur. Elles s'affichent sans le corrigé : redéfinir ce qui n'apparaît que dans un corrigé.
- Schéma de l'énoncé : `image` ; schéma d'un corrigé : `figure`, sur la question. SVG dans `public/images/kholles/`.
- Anglais : article original d'environ 450 mots, ou dessin, affiche, graphique. Personnages et chiffres inventés : le dire.

## Ensuite

1. Ajouter le chapitre dans `src/lib/curriculum.ts`, avec son semestre. Pour un thème de français, ajouter
   `sessions: [année du concours]`.
2. Lancer `npm run verifier` et corriger.
3. Faire relire le chapitre par l'agent `relecteur-contenu`, puis corriger ce qu'il a trouvé.
4. Résumer à l'utilisateur ce qui est créé et ce qu'il doit relire lui-même. Ne pas pousser : c'est le rôle de `/fin-session`.
