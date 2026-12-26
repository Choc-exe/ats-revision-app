# Révisions prépa ATS

Site de révision pour la prépa ATS ingénierie industrielle (Next.js).

## Lancer le site

```bash
npm install
npm run dev        # développement, http://localhost:3000
npm run build      # vérifie et construit le site
```

## Où se trouve quoi

| Quoi | Où |
| --- | --- |
| Liste et ordre des chapitres | `src/lib/curriculum.ts` |
| Contenu d'un chapitre | `content/<matière>/<chapitre>/` |
| Khôlles | `content/kholles.json` |
| Formulaires A4 | `content/formulaires/<matière>.mdx` |
| Test d'anglais au format du concours | `content/anglais/concours.json` |
| Sessions du concours : rentrée, dates, durées, notice | `src/lib/concours.ts` |
| Profils (diplômes) et chapitres conseillés pour chacun | `src/lib/profile.ts` |
| Logo et icônes du site | `src/lib/logo.ts` |
| Règles de choix de l'agent de révision (coefficients, durées) | `src/lib/agent.ts` |
| Messages préparés pour l'IA (tuteur, correction de copie) | `src/lib/tutor.ts` |
| Questions à valeurs aléatoires | `src/lib/dynamic-qcm.ts` |

Chaque dossier de chapitre contient :

- `course.mdx` : le cours ;
- `summary.mdx` : la fiche d'une page ;
- `flashcards.json` : les cartes ;
- `qcm.json` : les questions ;
- `exercices.mdx` : les exercices corrigés ;
- `ds.mdx` : le devoir corrigé. Chaque question porte ses points, `1. **(2 pts)** ...`, et le total doit faire 20.

## À mettre à jour chaque année

- **Mai à juillet**, nouveau thème de français au Bulletin officiel : créer le nouveau chapitre et lui donner
  `sessions: [année du concours]` dans `src/lib/curriculum.ts`. Si le thème est reconduit, ajouter l'année à l'ancien.
- **À la sortie de la notice** : corriger la session dans `src/lib/concours.ts` (dates, `confirmed: true`),
  vérifier `NOTICE`, `EXAMS` et les coefficients de `src/lib/agent.ts`, puis ajouter la session suivante.

## Outils Claude Code

- `/fin-session` : vérifie le site, fait le commit et l'envoie sur GitHub.
- `/nouveau-chapitre <matière> <titre>` : crée les six fichiers d'un chapitre au bon format.
- Agent `relecteur-contenu` : refait les calculs et cherche les erreurs d'un chapitre.
- À chaque modification, `.claude/hooks/verifier.mjs` contrôle les types et les fichiers de contenu.

## Écrire du contenu

- Formule dans une phrase : `$...$`. Formule seule sur sa ligne : `$$...$$`.
- Encadré rouge : `<CriticalFormula title="...">`. Piège : `<WarningBox title="...">`.
- Corrigé à dérouler : `<DsSolution title="...">`.
- Dans le corrigé d'un QCM, `[[A]]` désigne le premier choix du fichier. Le site le remplace
  par la lettre affichée, car les réponses sont mélangées.
- L'identifiant (`id`) d'une carte ou d'une question ne doit pas changer : la progression enregistrée s'en sert.
