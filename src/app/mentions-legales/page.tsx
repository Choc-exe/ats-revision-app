import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = { title: "Mentions légales et confidentialité" };

const UPDATED = "30 décembre 2026";

function Section({ id, title, children }: { id?: string; title: string; children: React.ReactNode }) {
  return (
    <section
      id={id}
      className="scroll-mt-20 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-6 space-y-3 text-sm text-slate-700 dark:text-slate-300 leading-relaxed"
    >
      <h2 className="text-base font-bold text-slate-900 dark:text-white">{title}</h2>
      {children}
    </section>
  );
}

function List({ items }: { items: [string, React.ReactNode][] }) {
  return (
    <ul className="list-disc pl-5 space-y-2">
      {items.map(([name, text]) => (
        <li key={name}>
          <strong className="text-slate-900 dark:text-white">{name}</strong> : {text}
        </li>
      ))}
    </ul>
  );
}

const linkStyle = "font-semibold text-blue-700 dark:text-sky-300 underline underline-offset-2";

function Site({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noreferrer" className={linkStyle}>
      {children}
    </a>
  );
}

const contact = CONTACT_EMAIL ? (
  <>
    écris à{" "}
    <a href={`mailto:${CONTACT_EMAIL}`} className={linkStyle}>
      {CONTACT_EMAIL}
    </a>
  </>
) : (
  <>adresse-toi à la personne qui t&apos;a donné le lien du site ou ton compte</>
);

export default function LegalPage() {
  return (
    <div className="page-narrow space-y-5">
      <header>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Mentions légales et confidentialité</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">Mise à jour : {UPDATED}.</p>
      </header>

      <Section title="Qui édite ce site ?">
        <p>
          Prépa ATS est un site d&apos;entraide gratuit et sans publicité, tenu par un élève à titre non professionnel. Il
          n&apos;a aucun lien avec les organisateurs du concours. L&apos;éditeur garde l&apos;anonymat, comme le permet
          l&apos;article 1-1, II de la loi du 21 juin 2004 pour la confiance dans l&apos;économie numérique. Son identité
          est connue de l&apos;hébergeur.
        </p>
        <List
          items={[
            [
              "Hébergeur",
              <>
                Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis (
                <Site href="https://vercel.com/">vercel.com</Site>).
              </>,
            ],
            ["Contact", <>pour une erreur, un contenu à retirer ou une question sur tes données, {contact}.</>],
          ]}
        />
      </Section>

      <Section title="Sans compte, ta progression reste chez toi">
        <p>
          Tes cartes, tes erreurs, tes notes, ton niveau de chaque jour et tes réglages sont enregistrés dans ton navigateur
          et ne sont pas envoyés au site. Comme pour tout site, l&apos;hébergeur reçoit l&apos;adresse IP de ton appareil
          pour t&apos;envoyer les pages et bloquer les attaques.
        </p>
      </Section>

      <Section id="donnees" title="Avec un compte, ce qui est enregistré">
        <p>Le compte est facultatif. Il sert à retrouver la même progression sur plusieurs appareils.</p>
        <List
          items={[
            [
              "Ton identifiant et l'empreinte de ton mot de passe",
              "pour te connecter. Gardés jusqu'à la suppression du compte. Le mot de passe lui-même n'est pas enregistré.",
            ],
            [
              "Ta progression",
              "cartes, erreurs, notes, séances, niveau moyen de chaque jour, session du concours et diplôme choisis. Gardée jusqu'à ce que tu l'effaces, ou un an après ta dernière connexion.",
            ],
            [
              "Tes appareils connectés",
              "un numéro tiré au hasard pour chacun, valable 180 jours et effacé à la déconnexion. Après un an sans connexion, tous sont effacés.",
            ],
            [
              "Tes essais de connexion",
              "une empreinte de ton adresse IP, pour bloquer ceux qui cherchent un mot de passe. Gardée 15 minutes.",
            ],
          ]}
        />
        <p>
          Ces données servent à faire marcher le compte que tu as demandé (article 6.1.b du RGPD) et à le protéger (intérêt
          légitime, article 6.1.f). Elles ne servent ni à la publicité, ni à des statistiques, et ne sont pas vendues.
        </p>
        <p>
          Elles sont enregistrées chez Upstash et passent par Vercel. Ces deux entreprises américaines adhèrent au cadre de
          protection des données entre l&apos;Union européenne et les États-Unis (Data Privacy Framework). La personne qui
          gère le site peut aussi y accéder.
        </p>
      </Section>

      <Section title="Tes droits">
        <p>Tu peux consulter, récupérer, corriger ou effacer tes données, et t&apos;opposer à leur utilisation.</p>
        <List
          items={[
            [
              "Récupérer une copie",
              <>
                bouton « Exporter ma progression » de la page{" "}
                <Link href="/cartes-du-jour" className={linkStyle}>
                  Cartes du jour
                </Link>
                .
              </>,
            ],
            [
              "Effacer tes données en ligne ou déconnecter tes appareils",
              <>
                page{" "}
                <Link href="/compte" className={linkStyle}>
                  Compte
                </Link>
                .
              </>,
            ],
            ["Supprimer ton compte, ou autre demande", <>{contact}. Tu as une réponse en un mois au plus.</>],
          ]}
        />
        <p>
          Si la réponse ne te convient pas, tu peux faire une réclamation à la{" "}
          <Site href="https://www.cnil.fr/fr/plaintes">CNIL</Site>.
        </p>
      </Section>

      <Section title="Cookies et stockage">
        <p>
          Le site n&apos;a ni publicité ni mesure d&apos;audience. Il n&apos;utilise que ce qui est nécessaire pour marcher :
          il n&apos;a donc pas de bandeau à accepter.
        </p>
        <List
          items={[
            ["Un cookie, « ats_compte »", "créé seulement quand tu te connectes, il te garde connecté 180 jours."],
            [
              "Le stockage de ton navigateur",
              "ta progression, tes réglages et les pages déjà vues, pour réviser sans connexion. Pour tout effacer, supprime les données de ce site dans les réglages du navigateur.",
            ],
          ]}
        />
      </Section>

      <Section title="Autres sites">
        <List
          items={[
            [
              "Python",
              "quand tu exécutes un programme, ton navigateur télécharge Python depuis cdn.jsdelivr.net, qui reçoit ton adresse IP. Le programme s'exécute sur ton appareil et n'est envoyé nulle part.",
            ],
            [
              "Ta voix, dans les khôlles",
              "le micro ne s'ouvre que si tu le demandes, et ce site ne reçoit ni le son ni le texte. Tu choisis où ta voix devient du texte. Sur ton appareil : ton navigateur télécharge une fois le nécessaire depuis cdn.jsdelivr.net et huggingface.co, qui reçoivent ton adresse IP, mais jamais ta voix. Par internet, si ton navigateur le propose : il envoie le son à son éditeur (Google pour Chrome, Microsoft pour Edge, Apple pour Safari), selon ses propres règles. Tes réponses restent dans ton navigateur jusqu'à ta note, ou jusqu'à l'oral suivant.",
            ],
            [
              "ChatGPT, Claude, Gemini et Mistral",
              "le site prépare un message avec ta question, ton niveau et tes erreurs du chapitre. Rien ne part tant que tu ne l'as pas collé et envoyé toi-même. N'y ajoute pas d'information personnelle.",
            ],
            [
              "Annales et notice",
              "ce sont des liens vers le site officiel du concours. Elles ne sont pas copiées ici. Sur un ordinateur, un vrai sujet d'anglais s'affiche à côté de ta feuille de réponses : ton navigateur le charge depuis www.concoursats.fr, qui reçoit ton adresse IP, mais pas tes réponses.",
            ],
          ]}
        />
      </Section>

      <Section title="Contenu et logiciels">
        <p>
          Si un contenu t&apos;appartient ou te semble copié, {contact} : il sera retiré ou corrigé. En cas de doute sur un
          cours, le tien fait foi.
        </p>
        <p>
          Le site utilise des logiciels libres : Next.js, React, KaTeX et Tailwind CSS (licence MIT), Lucide (licence ISC),
          Pyodide (licence MPL 2.0), ONNX Runtime (licence MIT) et la police Inter (licence OFL). Les modèles qui écrivent la
          voix sont ceux de <Site href="https://huggingface.co/Banafo/Kroko-ASR">Kroko ASR</Site>, par Banafo (licence CC BY-SA).
        </p>
      </Section>
    </div>
  );
}
