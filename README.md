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
| Rentrée, dates et durées du concours, liens vers les annales | `src/lib/concours.ts` |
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

## À mettre à jour pour l'année 2027-2028

- **Mai à juillet 2027**, nouveau thème de français au Bulletin officiel : créer le nouveau chapitre
  (ou retirer `otherYear: true` de l'ancien si le thème est reconduit).
- **À la sortie de la notice 2028** : dates, coefficients et `datesConfirmed: true` dans `src/lib/concours.ts`.

## Écrire du contenu

- Formule dans une phrase : `$...$`. Formule seule sur sa ligne : `$$...$$`.
- Encadré rouge : `<CriticalFormula title="...">`. Piège : `<WarningBox title="...">`.
- Corrigé à dérouler : `<DsSolution title="...">`.
- Dans le corrigé d'un QCM, `[[A]]` désigne le premier choix du fichier. Le site le remplace
  par la lettre affichée, car les réponses sont mélangées.
- L'identifiant (`id`) d'une carte ou d'une question ne doit pas changer : la progression enregistrée s'en sert.
