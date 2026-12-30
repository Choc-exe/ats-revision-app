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
| Khôlles : exercices d'une matière, et leurs schémas | `content/kholles/<matière>.json`, `public/images/kholles/` |
| Khôlles : durées, règles du tirage, barème | `src/lib/kholles.ts`, `src/components/kholle/` |
| Khôlles : champ de réponse et réglage du micro | `src/components/kholle/Answer.tsx`, `useSpeech.ts`, `src/lib/spoken-text.ts` |
| Khôlles : la voix devient du texte sur l'appareil | `src/lib/voice-local.ts`, `public/voix-worker.js`, `public/voix-micro.js` |
| Khôlles : la voix devient du texte par le navigateur | `src/lib/voice-online.ts` |
| Formulaires A4 | `content/formulaires/<matière>.mdx` |
| Test d'anglais au format du concours : questions et textes (trous `[1]`, mots soulignés `__…__`) | `content/anglais/concours.json` |
| Test d'anglais : tirage d'un sujet, points de langue et leur part au concours | `src/lib/english.ts` |
| Vrais sujets d'anglais : bonnes lettres, explications, moyennes (jamais le texte des questions) | `content/anglais/annales.json` |
| Vrais sujets d'anglais : barème, feuille de réponses, corrigé | `src/lib/annales-anglais.ts`, `src/components/official/` |
| Vrais sujets corrigés : corrigé, avis du jury, page du PDF et cours à revoir pour chaque question (`criteria: true` pour le français, noté par critères ; `hors="…"` à la place de `cours` pour une question sortie du programme) | `content/annales/<matière>-<année>.mdx`, schémas dans `public/images/annales/` |
| Vrais sujets corrigés : page, points de l'élève, chapitres à revoir | `src/lib/annales-corrigees.ts`, `src/components/official/Solved*.tsx` |
| Concours blanc : les cinq sujets, et le chapitre de chaque question (`revoir`) | `content/concours-blanc/<matière>.mdx` |
| Concours blanc : horaires, coefficients, moyenne, chapitres à revoir | `src/lib/concours-blanc.ts`, `src/components/exam/MockPlanning.tsx` |
| Sessions du concours : rentrée, dates, durées, notice | `src/lib/concours.ts` |
| Profils (diplômes) et chapitres conseillés pour chacun | `src/lib/profile.ts` |
| Logo et icônes du site | `src/lib/logo.ts` |
| Couleur de chaque matière | `src/lib/subject-style.ts` |
| Couleurs du mode clair et du mode sombre | `src/app/globals.css` (« MODE CLAIR ADOUCI », « THÈME SOMBRE ») |
| Largeur des pages, taille du site sur un grand écran | `src/app/globals.css` (`.page-narrow`, `.page-wide`, `.page-full`, `.chapter-width`, `html`) |
| Boutons de choix avec la pastille qui glisse, fenêtres | `src/components/layout/Segmented.tsx`, `Dialog.tsx` |
| Flèche des listes déroulantes | `src/app/globals.css` (« Listes déroulantes ») |
| Formules des cours : coupure sur téléphone, écriture d'un seul bloc (construction plus rapide) | `src/components/mdx/formula-lines.ts` |
| Mise en page des PDF (marges, encadrés, sauts de page) | `src/app/globals.css` (« SUR PAPIER »), `src/components/mdx/PrintPdfButton.tsx` |
| Accueil : séance du jour, programme | `src/components/home/` |
| Accueil : courbe de l'année (niveau de chaque jour, séances, dates du concours) | `src/components/home/Timeline.tsx` |
| Cartes : retournement, départ d'une carte notée | `src/components/modules/FlashcardDeck.tsx`, `src/app/globals.css` (« CARTES DE RÉVISION ») |
| Cartes : petite courbe de chaque chapitre (facultative) | `src/lib/chapter-curves.ts` |
| Règles de choix de l'agent de révision (coefficients, durées) | `src/lib/agent.ts` |
| Réglages de la séance (programme, chapitres, durée), après le clic sur l'accueil | `src/components/agent/SessionSetup.tsx`, `ProgramChoice.tsx`, `src/lib/agent-choice.ts` |
| Écoles après l'ATS : places, frais, villes, autres voies | `src/lib/ecoles.ts` |
| Tri des écoles, et test facultatif pour choisir (règles de classement) | `src/lib/orientation.ts`, `src/components/orientation/` |
| Bilan de fin de séance : escalier des réponses, barres, animation (et anneau des vrais sujets d'anglais) | `src/components/agent/ResultCharts.tsx` |
| Simulateurs : graphique et couleurs des courbes | `src/components/interactive/Plot.tsx` |
| Messages préparés pour l'IA (tuteur, correction de copie) | `src/lib/tutor.ts` |
| Questions à valeurs aléatoires | `src/lib/dynamic-qcm.ts` |
| Comptes et synchronisation entre appareils | `src/lib/comptes.ts`, `src/lib/sync.ts`, `src/app/compte/` |
| Contrôle d'une progression reçue (fichier ou compte) | `src/lib/clean-progress.ts` |
| Adresses externes autorisées et en-têtes de sécurité | `next.config.ts`, `scripts/proteger-pages.mjs` |
| Mentions légales, confidentialité et contact affiché | `src/app/mentions-legales/page.tsx`, `src/lib/site.ts` |

Chaque dossier de chapitre contient :

- `course.mdx` : le cours ;
- `summary.mdx` : la fiche d'une page ;
- `flashcards.json` : les cartes ;
- `qcm.json` : les questions ;
- `exercices.mdx` : les exercices corrigés ;
- `ds.mdx` : un vrai devoir surveillé, avec la durée et la longueur d'un DS de prépa. Chaque question porte ses points,
  `1. **(2 pts)** ...` ; une partie sans points par question (résumé, QCM) est notée d'un bloc. `points`, en tête du
  fichier, donne le total : le site ramène la note sur 20.

## Comptes (facultatif)

Sans réglage, tout le monde est invité et la progression reste dans le navigateur. Pour activer des comptes fixes :

1. Dans le projet Vercel, onglet **Storage** : créer une base **Upstash for Redis** (offre gratuite), région **Frankfurt**
   (les données restent en Europe, à côté du serveur choisi dans `vercel.json`), et la relier au projet.
2. Sur son PC : `npm run comptes alice bob`. Noter les mots de passe, affichés une seule fois. Un surnom suffit.
3. Dans Vercel, **Settings > Environment Variables** : créer `ATS_COMPTES` avec la valeur affichée.
4. Relancer un déploiement. Le lien « Se connecter » apparaît en bas de la barre latérale.

- Ajouter un compte : `npm run comptes carole`, puis coller le résultat à la fin de `ATS_COMPTES`, après un `;`.
- Changer un mot de passe : refaire la commande pour ce prénom et remplacer sa partie. Ses appareils sont déconnectés.
- Supprimer un compte : retirer sa partie de `ATS_COMPTES`, relancer un déploiement, puis effacer la clé
  `ats:progression:prénom` dans la console d'Upstash (**Data Browser**).
- Une connexion dure 180 jours. La progression en ligne est effacée un an après la dernière connexion.
- L'offre gratuite de la base donne 500 000 commandes par mois (compteur dans la console d'Upstash). Au-delà, les
  comptes ne se synchronisent plus, mais chaque appareil garde sa copie. Si un élève en abuse : retirer son compte.
- Ne jamais écrire un mot de passe ou la valeur de `ATS_COMPTES` dans le dépôt : il est public.

## Sécurité

- Le navigateur bloque tout ce qui n'est pas autorisé dans `next.config.ts`. Si une image, une police ou un service externe
  ne s'affiche pas, c'est là qu'il faut ajouter son adresse.
- Changer de version de Pyodide : même adresse dans `public/python-worker.js` et `next.config.ts`.
- Une fois par mois, et quand GitHub signale une faille : `npm audit`, `npm audit fix`, puis `npm run build`.
- Next.js 15 reçoit des correctifs de sécurité jusqu'au 31 janvier 2027. Passer à la version 16 avant cette date.

## À mettre à jour chaque année

- **Mai à juillet**, nouveau thème de français au Bulletin officiel : créer le nouveau chapitre et lui donner
  `sessions: [année du concours]` dans `src/lib/curriculum.ts`. Si le thème est reconduit, ajouter l'année à l'ancien.
  Changer aussi la dissertation du concours blanc, `content/concours-blanc/francais-philosophie.mdx`.
- **À la sortie de la notice** : corriger la session dans `src/lib/concours.ts` (dates, `confirmed: true`),
  vérifier `NOTICE`, `EXAMS`, les coefficients de `src/lib/agent.ts` et les horaires de `src/lib/concours-blanc.ts`,
  puis ajouter la session suivante.
  Reprendre aussi les places et les frais de chaque école dans `src/lib/ecoles.ts`, et les dates de `WISHES`.
- **À la sortie du rapport du jury** (automne) : `JURY_REPORT` dans `src/lib/concours.ts`, puis les élèves entrés et les
  rangs (`last`) dans `src/lib/ecoles.ts`.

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
