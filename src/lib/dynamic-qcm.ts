import type { QcmSource } from "@/types/pedagogy";
import { shuffleArray } from "@/lib/text";

/**
 * Questions à valeurs aléatoires. Chaque modèle renvoie un énoncé, la bonne réponse et
 * au moins trois réponses fausses. La fonction build() refuse un tirage dont deux choix
 * s'affichent pareil : une question a toujours quatre choix différents et une seule bonne réponse.
 */
interface Draw {
  question: string;
  correct: string;
  wrong: string[];
  steps: string[];
  keyFormula: string;
  trap?: string;
}

interface Template {
  subjectId: string;
  chapterId: string;
  draw: () => Draw;
}

const int = (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min;
const pick = <T,>(items: T[]): T => items[Math.floor(Math.random() * items.length)];
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));

/** Nombre à la française pour LaTeX : 1234.5 devient 1\,234{,}5 */
function fr(value: number, decimals = 2): string {
  const [whole, fraction] = Number(value.toFixed(decimals)).toString().split(".");
  const spaced = whole.replace(/\B(?=(\d{3})+(?!\d))/g, "\\,");
  return fraction ? `${spaced}{,}${fraction}` : spaced;
}

/** Fraction simplifiée en LaTeX. */
function frac(numerator: number, denominator: number): string {
  const divisor = gcd(numerator, denominator) || 1;
  const sign = numerator * denominator < 0 ? "-" : "";
  const n = Math.abs(numerator / divisor);
  const d = Math.abs(denominator / divisor);
  return d === 1 ? `${sign}${n}` : `${sign}\\frac{${n}}{${d}}`;
}

/** « + 3 » ou « - 3 » */
const signed = (value: number) => (value < 0 ? `- ${Math.abs(value)}` : `+ ${value}`);
/** Unité en LaTeX ; les exposants ² et ³ deviennent de vrais exposants. */
const unit = (text: string) =>
  `\\ \\text{${text}}`.replace(/²/g, "}^2\\text{").replace(/³/g, "}^3\\text{").replace(/\\text\{\}$/, "");

const PC = "physique-chimie";
const MA = "mathematiques";

export const TEMPLATES: Template[] = [
  // ------------------------------------------------------------- Physique
  {
    subjectId: PC,
    chapterId: "01-mouvement-et-interactions",
    draw: () => {
      const v = int(2, 6);
      const m = pick([0.5, 1, 2]);
      const ratio = pick([10, 20]);
      const k = m * ratio * ratio;
      const x = v / ratio;
      return {
        question: `Un palet de masse $m = ${fr(m)}${unit("kg")}$ glisse sans frottement à $v_0 = ${v}${unit("m/s")}$ sur un plan horizontal et comprime un ressort de raideur $k = ${fr(k)}${unit("N/m")}$. Quelle est la compression maximale ?`,
        correct: `$${fr(x, 3)}${unit("m")}$`,
        wrong: [x * x, 2 * x, x / 2, x * Math.SQRT2].map((w) => `$${fr(w, 3)}${unit("m")}$`),
        steps: [
          "Il n'y a pas de frottement : l'énergie mécanique se conserve.",
          "À la compression maximale, la vitesse est nulle : $\\frac{1}{2} m v_0^2 = \\frac{1}{2} k x_{\\max}^2$.",
          `Donc $x_{\\max} = v_0 \\sqrt{\\frac{m}{k}} = ${v} \\times \\frac{1}{${ratio}} = ${fr(x, 3)}${unit("m")}$.`,
        ],
        keyFormula: "x_{\\max} = v_0\\sqrt{\\frac{m}{k}}",
        trap: "Ne pas oublier la racine carrée : c'est $x_{\\max}^2$ qui est égal à $m v_0^2 / k$.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "02-energie-conversion-transferts",
    draw: () => {
      const cold = pick([280, 300, 320]);
      const percent = pick([20, 25, 40, 60, 75]);
      const hot = cold / (1 - percent / 100);
      return {
        question: `Un moteur ditherme échange avec une source froide à $T_F = ${cold}${unit("K")}$ et une source chaude à $T_C = ${fr(hot, 0)}${unit("K")}$. Quel est son rendement maximal ?`,
        correct: `$${percent}\\ \\%$`,
        wrong: [100 - percent, percent / 2, Math.round((hot / cold - 1) * 100), percent + 10].map(
          (w) => `$${fr(w, 1)}\\ \\%$`
        ),
        steps: [
          "Le rendement est maximal pour un cycle réversible : c'est le rendement de Carnot.",
          `$\\eta_C = 1 - \\frac{T_F}{T_C} = 1 - \\frac{${cold}}{${fr(hot, 0)}} = ${fr(percent / 100, 2)}$, soit $${percent}\\ \\%$.`,
        ],
        keyFormula: "\\eta_C = 1 - \\frac{T_F}{T_C}",
        trap: "Les températures sont toujours en kelvins, et le rapport est bien $T_F / T_C$.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "03-electrocinetique-regimes-sinusoidaux",
    draw: () => {
      const c = pick([1, 2, 5, 10, 20]);
      const r = pick([1, 2, 5, 10]);
      const e = pick([4, 6, 10, 20]);
      const tau = r * c;
      const energy = 0.5 * c * e * e;
      const show = (t: number, w: number) => `$\\tau = ${fr(t, 2)}${unit("ms")}$ et $E = ${fr(w, 1)}\\ \\mu\\text{J}$`;
      return {
        question: `Un condensateur $C = ${c}\\ \\mu\\text{F}$, déchargé, est chargé à travers $R = ${r}\\ \\text{k}\\Omega$ par un échelon $E_0 = ${e}${unit("V")}$. Que valent la constante de temps et l'énergie finale stockée ?`,
        correct: show(tau, energy),
        wrong: [show(tau, 2 * energy), show(r / c, energy), show(5 * tau, energy), show(tau, 0.5 * c * e)],
        steps: [
          `$\\tau = RC = ${r}\\times 10^3 \\times ${c}\\times 10^{-6} = ${fr(tau)}\\times 10^{-3}${unit("s")}$.`,
          `En fin de charge $u_C = E_0$, donc $E = \\frac{1}{2} C E_0^2 = \\frac{1}{2} \\times ${c} \\times ${e}^2 = ${fr(energy, 1)}\\ \\mu\\text{J}$.`,
        ],
        keyFormula: "\\tau = RC \\qquad E = \\frac{1}{2} C E_0^2",
        trap: "Le générateur fournit $C E_0^2$, mais la moitié est dissipée dans la résistance.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "04-fluides-repos-ecoulement",
    draw: () => {
      const ratio = pick([2, 3]);
      const v1 = ratio === 3 ? pick([1, 2]) : pick([1, 2, 3]);
      const p1 = pick([200, 250, 300]);
      const v2 = v1 * ratio * ratio;
      const drop = 0.5 * (v2 * v2 - v1 * v1);
      const p2 = p1 - drop;
      const show = (v: number, p: number) => `$v_2 = ${fr(v, 1)}${unit("m/s")}$ et $P_2 = ${fr(p, 1)}${unit("kPa")}$`;
      return {
        question: `De l'eau ($\\rho = 1000${unit("kg/m³")}$, fluide parfait) coule dans une conduite horizontale dont le diamètre est divisé par ${ratio}. À l'entrée, $v_1 = ${v1}${unit("m/s")}$ et $P_1 = ${p1}${unit("kPa")}$. Que valent $v_2$ et $P_2$ dans l'étranglement ?`,
        correct: show(v2, p2),
        wrong: [
          show(v1 * ratio, p1 - 0.5 * (v1 * v1 * ratio * ratio - v1 * v1)),
          show(v2, p1 + drop),
          show(v2, p1 - 2 * drop > 0 ? p1 - 2 * drop : p1),
          show(v2, p1),
        ],
        steps: [
          `Conservation du débit : $v_2 = v_1 \\left(\\frac{D_1}{D_2}\\right)^2 = ${v1} \\times ${ratio * ratio} = ${v2}${unit("m/s")}$.`,
          `Bernoulli à altitude constante : $P_2 = P_1 - \\frac{1}{2}\\rho (v_2^2 - v_1^2) = ${p1} - ${fr(drop, 1)} = ${fr(p2, 1)}${unit("kPa")}$.`,
        ],
        keyFormula: "P_2 = P_1 - \\frac{1}{2}\\rho\\,(v_2^2 - v_1^2)",
        trap: "La section varie comme le carré du diamètre. Quand la vitesse augmente, la pression baisse.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "05-transferts-thermiques",
    draw: () => {
      const thickness = pick([10, 20]);
      const surface = pick([5, 10, 20]);
      const lambda = pick([0.5, 1, 2]);
      const dT = pick([10, 15, 20]);
      const r = thickness / 100 / (lambda * surface);
      const flux = dT / r;
      const show = (a: number, b: number) => `$R_{th} = ${fr(a, 4)}${unit("K/W")}$ et $\\Phi = ${fr(b, 0)}${unit("W")}$`;
      return {
        question: `Un mur d'épaisseur $e = ${thickness}${unit("cm")}$, de surface $S = ${surface}${unit("m²")}$ et de conductivité $\\lambda = ${fr(lambda)}\\ \\text{W·m}^{-1}\\text{·K}^{-1}$ sépare deux milieux dont l'écart de température est $${dT}${unit("K")}$. Que valent sa résistance thermique et le flux en régime stationnaire ?`,
        correct: show(r, flux),
        wrong: [show(r, flux / 2), show(r * surface, flux / surface), show(r * 10, flux / 10), show(r / 2, 2 * flux)],
        steps: [
          `$R_{th} = \\frac{e}{\\lambda S} = \\frac{${fr(thickness / 100)}}{${fr(lambda)} \\times ${surface}} = ${fr(r, 4)}${unit("K/W")}$.`,
          `$\\Phi = \\frac{\\Delta T}{R_{th}} = \\frac{${dT}}{${fr(r, 4)}} = ${fr(flux, 0)}${unit("W")}$.`,
        ],
        keyFormula: "R_{th} = \\frac{e}{\\lambda S} \\qquad \\Phi = \\frac{\\Delta T}{R_{th}}",
        trap: "L'épaisseur se met en mètres, et la surface est au dénominateur.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "06-electromagnetisme",
    draw: () => {
      const length = pick([0.2, 0.5]);
      const v = pick([2, 4, 5]);
      const b = pick([0.5, 1, 2]);
      const r = pick([1, 2]);
      const emf = b * length * v;
      const force = (b * length * emf) / r;
      const show = (e: number, f: number) => `$|e| = ${fr(e, 2)}${unit("V")}$ et $F = ${fr(f, 3)}${unit("N")}$`;
      return {
        question: `Une barre de longueur $L = ${fr(length)}${unit("m")}$ glisse à $v = ${v}${unit("m/s")}$ sur deux rails fermés par $R = ${r}\\ \\Omega$, dans un champ $B = ${fr(b)}${unit("T")}$ perpendiculaire. Que valent la f.é.m. induite et la force de Laplace ?`,
        correct: show(emf, force),
        wrong: [show(emf, emf), show(emf, force * 2), show(emf / 2, force / 2), show(emf * 2, force * 4)],
        steps: [
          `$|e| = B L v = ${fr(b)} \\times ${fr(length)} \\times ${v} = ${fr(emf, 2)}${unit("V")}$.`,
          `Le courant vaut $i = \\frac{|e|}{R} = ${fr(emf / r, 3)}${unit("A")}$.`,
          `$F = i L B = \\frac{B^2 L^2 v}{R} = ${fr(force, 3)}${unit("N")}$. Elle s'oppose au mouvement (loi de Lenz).`,
        ],
        keyFormula: "|e| = BLv \\qquad F = \\frac{B^2L^2v}{R}",
        trap: "La force ne dépend pas seulement de la f.é.m. : il faut passer par le courant.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "07-ondes",
    draw: () => {
      const f = pick([50, 100, 150, 300, 600]);
      const lambda = 300 / f;
      const show = (l: number, k: number) => `$\\lambda = ${fr(l, 2)}${unit("m")}$ et $k = ${fr(k, 2)}${unit("rad/m")}$`;
      const k = (2 * Math.PI) / lambda;
      return {
        question: `Une onde électromagnétique de fréquence $f = ${f}${unit("MHz")}$ se propage dans le vide ($c = 3{,}0\\times 10^8${unit("m/s")}$). Que valent sa longueur d'onde et la norme de son vecteur d'onde ?`,
        correct: show(lambda, k),
        wrong: [show(lambda, 1 / lambda + 0.01), show(2 * lambda, k / 2), show(lambda / 2, 2 * k), show(lambda, 2 * Math.PI * lambda + 0.02)],
        steps: [
          `$\\lambda = \\frac{c}{f} = \\frac{3{,}0\\times 10^8}{${f}\\times 10^6} = ${fr(lambda, 2)}${unit("m")}$.`,
          `$k = \\frac{2\\pi}{\\lambda} = ${fr(k, 2)}${unit("rad/m")}$.`,
        ],
        keyFormula: "\\lambda = \\frac{c}{f} \\qquad k = \\frac{2\\pi}{\\lambda} = \\frac{\\omega}{c}",
        trap: "Ne pas oublier le facteur $2\\pi$ dans $k$.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "08-structure-matiere-transformations",
    draw: () => {
      const methane = int(2, 6);
      const oxygen = pick([methane * 2 + int(1, 4), Math.max(2, methane * 2 - int(1, 3))]);
      const x = Math.min(methane, oxygen / 2);
      const limiting = methane <= oxygen / 2 ? "CH}_4" : "O}_2";
      return {
        question: `On brûle $${methane}${unit("mol")}$ de méthane avec $${oxygen}${unit("mol")}$ de dioxygène : $\\text{CH}_4 + 2\\,\\text{O}_2 \\to \\text{CO}_2 + 2\\,\\text{H}_2\\text{O}$. Quel est l'avancement maximal ?`,
        correct: `$x_{\\max} = ${fr(x, 1)}${unit("mol")}$`,
        wrong: [Math.max(methane, oxygen / 2), oxygen, methane + oxygen, methane / 2, x + 1, x + 0.5].map(
          (w) => `$x_{\\max} = ${fr(w, 2)}${unit("mol")}$`
        ),
        steps: [
          `Si le méthane s'épuise en premier : $x = ${methane}${unit("mol")}$.`,
          `Si le dioxygène s'épuise en premier : $${oxygen} - 2x = 0$, donc $x = ${fr(oxygen / 2, 1)}${unit("mol")}$.`,
          `On garde la plus petite valeur : $x_{\\max} = ${fr(x, 1)}${unit("mol")}$. Le réactif limitant est $\\text{${limiting}$.`,
        ],
        keyFormula: "x_{\\max} = \\min\\left(n_{\\text{CH}_4}\\,;\\,\\frac{n_{\\text{O}_2}}{2}\\right)",
        trap: "Il faut diviser chaque quantité par son nombre stœchiométrique avant de comparer.",
      };
    },
  },
  {
    subjectId: PC,
    chapterId: "09-mesures-incertitudes-regression",
    draw: () => {
      const a = pick([3, 6]);
      const b = (a / 3) * 4;
      const scale = pick([0.01, 0.1]);
      const u = Math.hypot(a, b) * scale;
      const x = pick([4, 5, 8]);
      const y = pick([2, 3]);
      return {
        question: `On mesure $x = ${fr(x)}$ avec $u(x) = ${fr(a * scale, 3)}$ et $y = ${fr(y)}$ avec $u(y) = ${fr(b * scale, 3)}$ (mêmes unités, mesures indépendantes). Quelle est l'incertitude-type sur $x - y$ ?`,
        correct: `$${fr(u, 3)}$`,
        wrong: [(a + b) * scale, (b - a) * scale, u * u, (a + b) * 0.5 * scale].map((w) => `$${fr(w, 4)}$`),
        steps: [
          "Pour une somme comme pour une différence, les incertitudes-types se composent au carré.",
          `$u = \\sqrt{u(x)^2 + u(y)^2} = \\sqrt{${fr(a * scale, 3)}^2 + ${fr(b * scale, 3)}^2} = ${fr(u, 3)}$.`,
        ],
        keyFormula: "u(x \\pm y) = \\sqrt{u(x)^2 + u(y)^2}",
        trap: "On ne soustrait jamais les incertitudes, même pour une différence.",
      };
    },
  },
  // ------------------------------------------------------------- Maths
  {
    subjectId: MA,
    chapterId: "00-raisonnement-calculs-base",
    draw: () => {
      const n = pick([10, 20, 30, 40]);
      const start = pick([1, 2, 3]);
      const total = (n * (n + 1)) / 2;
      const sum = total - ((start - 1) * start) / 2;
      return {
        question: `Que vaut $\\displaystyle\\sum_{k=${start}}^{${n}} k$ ?`,
        correct: `$${fr(sum, 0)}$`,
        wrong: [(n * (n - 1)) / 2, n * (n + 1), sum + n + 1, total - start, sum - 1].map((w) => `$${fr(w, 0)}$`),
        steps: [
          `$\\sum_{k=1}^{${n}} k = \\frac{${n} \\times ${n + 1}}{2} = ${fr(total, 0)}$.`,
          start === 1
            ? "La somme commence bien à 1 : il n'y a rien à retirer."
            : `On retire les termes avant $k = ${start}$ : il reste $${fr(sum, 0)}$.`,
        ],
        keyFormula: "\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}",
        trap: "Bien regarder le premier indice de la somme.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "01-nombres-complexes",
    draw: () => {
      const r = pick([1, 2]);
      const n = pick([3, 6, 9, 12]);
      const values: Record<number, string> = { 3: "i", 6: "-1", 9: "-i", 12: "1" };
      const modulus = r ** n;
      const show = (v: string, m: number) => {
        const sign = v.startsWith("-") ? "-" : "";
        const isI = v.endsWith("i");
        return `$${sign}${m === 1 && isI ? "" : fr(m, 0)}${isI ? "\\mathrm{i}" : ""}$`;
      };
      return {
        question: `Soit $z = ${r === 1 ? "" : r}\\left(\\frac{\\sqrt{3}}{2} + \\frac{1}{2}\\mathrm{i}\\right)$. Que vaut $z^{${n}}$ ?`,
        correct: show(values[n], modulus),
        wrong: ["1", "-1", "i", "-i"].filter((v) => v !== values[n]).map((v) => show(v, modulus)),
        steps: [
          `$z = ${r}\\,\\mathrm{e}^{\\mathrm{i}\\pi/6}$, donc $z^{${n}} = ${r}^{${n}}\\,\\mathrm{e}^{\\mathrm{i}${n}\\pi/6}$.`,
          `$\\frac{${n}\\pi}{6} = ${frac(n, 6) === "1" ? "" : frac(n, 6)}\\pi$ et $\\mathrm{e}^{\\mathrm{i}${frac(n, 6) === "1" ? "" : frac(n, 6)}\\pi} = ${values[n].replace("i", "\\mathrm{i}")}$.`,
        ],
        keyFormula: "\\left(r\\,\\mathrm{e}^{\\mathrm{i}\\theta}\\right)^n = r^n\\,\\mathrm{e}^{\\mathrm{i}n\\theta}",
        trap: "Placer l'angle sur le cercle avant de conclure : $\\frac{3\\pi}{2}$ donne $-\\mathrm{i}$, pas $-1$.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "02-geometrie-plan-espace",
    draw: () => {
      const [x, y, z] = [int(-2, 3), int(-2, 3), int(-2, 3)];
      const d = pick([1, 2, 4, 5]);
      const value = 2 * x - 2 * y + z + d;
      if (value === 0) throw new Error("tirage refusé");
      const n = Math.abs(value);
      return {
        question: `Dans un repère orthonormé, quelle est la distance du point $M(${x}\\,;\\,${y}\\,;\\,${z})$ au plan d'équation $2x - 2y + z + ${d} = 0$ ?`,
        correct: `$${frac(n, 3)}$`,
        wrong: [frac(n, 9), String(n), frac(Math.abs(value - d), 3), frac(n, 5), frac(n + 1, 3), frac(n + 2, 3)].map((w) => `$${w}$`),
        steps: [
          `Numérateur : $|2 \\times (${x}) - 2 \\times (${y}) + (${z}) + ${d}| = ${n}$.`,
          "Norme du vecteur normal : $\\sqrt{2^2 + (-2)^2 + 1^2} = 3$.",
          `La distance vaut $${frac(n, 3)}$.`,
        ],
        keyFormula: "d = \\frac{|ax_0 + by_0 + cz_0 + d|}{\\sqrt{a^2 + b^2 + c^2}}",
        trap: "Diviser par la norme du vecteur normal, pas par son carré, et ne pas oublier le terme constant.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "03-equations-differentielles",
    draw: () => {
      const r1 = int(1, 3);
      const r2 = r1 + int(1, 3);
      const e = (r: number) => `\\mathrm{e}^{${r === 1 ? "" : r === -1 ? "-" : r}x}`;
      return {
        question: `Quelles sont les solutions réelles de $y'' - ${r1 + r2}y' + ${r1 * r2}y = 0$ ?`,
        correct: `$y = A\\,${e(r1)} + B\\,${e(r2)}$`,
        wrong: [
          `$y = A\\,${e(-r1)} + B\\,${e(-r2)}$`,
          `$y = (Ax + B)\\,${e(r1)}$`,
          `$y = A\\cos(${r1 === 1 ? "" : r1}x) + B\\sin(${r2}x)$`,
        ],
        steps: [
          `Équation caractéristique : $r^2 - ${r1 + r2}r + ${r1 * r2} = 0$.`,
          `Somme ${r1 + r2}, produit ${r1 * r2} : les racines sont ${r1} et ${r2}, réelles et distinctes.`,
          "La solution générale est donc une combinaison de deux exponentielles.",
        ],
        keyFormula: "y = A\\,\\mathrm{e}^{r_1x} + B\\,\\mathrm{e}^{r_2x}",
        trap: "Attention au signe : le coefficient de $y'$ est l'opposé de la somme des racines.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "04-systemes-lineaires-matrices",
    draw: () => {
      const [a, b, c, d] = [int(1, 4), int(-3, 3), int(1, 3), int(1, 4)];
      const det = a * d - b * c;
      if (det === 0 || b === 0) throw new Error("tirage refusé");
      const matrix = (k: string, p: number, q: number, r: number, s: number) =>
        `$${k}\\begin{pmatrix} ${p} & ${q} \\\\ ${r} & ${s} \\end{pmatrix}$`;
      const inv = det === 1 ? "" : det === -1 ? "-" : frac(1, det);
      return {
        question: `Quel est l'inverse de $A = \\begin{pmatrix} ${a} & ${b} \\\\ ${c} & ${d} \\end{pmatrix}$ ?`,
        correct: matrix(inv, d, -b, -c, a),
        wrong: [matrix(inv, a, -b, -c, d), matrix(inv, d, b, c, a), matrix(inv, -d, b, c, -a), matrix(inv, d, -c, -b, a)],
        steps: [
          `$\\det A = ${a} \\times ${d} - (${b}) \\times ${c} = ${det} \\neq 0$ : $A$ est inversible.`,
          "On échange les coefficients diagonaux, on change le signe des deux autres et on divise par le déterminant.",
        ],
        keyFormula: "\\begin{pmatrix} a & b \\\\ c & d \\end{pmatrix}^{-1} = \\frac{1}{ad - bc}\\begin{pmatrix} d & -b \\\\ -c & a \\end{pmatrix}",
        trap: "Vérifier en calculant $A A^{-1}$ : on doit trouver la matrice identité.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "06-reduction-endomorphismes",
    draw: () => {
      const a = pick([-4, -3, -2, -1, 1, 2, 3]);
      const b = a + int(1, 5);
      if (b === 0 || a === -b) throw new Error("tirage refusé");
      const pair = (p: number, q: number) => {
        const [u, v] = p < q ? [p, q] : [q, p];
        return `$${u}$ et $${v}$`;
      };
      return {
        question: `Une matrice $A \\in \\mathcal{M}_2(\\mathbb{R})$ vérifie $\\operatorname{tr}(A) = ${a + b}$ et $\\det(A) = ${a * b}$. Quelles sont ses valeurs propres ?`,
        correct: pair(a, b),
        wrong: [pair(-a, -b), pair(a + b, a * b), pair(a - 1, b + 1), pair(a, -b)],
        steps: [
          `Le polynôme caractéristique est $X^2 - \\operatorname{tr}(A)\\,X + \\det(A) = X^2 ${signed(-(a + b))}X ${signed(a * b)}$.`,
          `On cherche deux nombres de somme $${a + b}$ et de produit $${a * b}$ : ce sont $${a}$ et $${b}$.`,
        ],
        keyFormula: "\\chi_A(X) = X^2 - \\operatorname{tr}(A)\\,X + \\det(A)",
        trap: "La trace est la somme des valeurs propres et le déterminant leur produit : contrôler les deux.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "07-suites-limites-continuite",
    draw: () => {
      const den = pick([2, 3, 4]);
      const u0 = int(5, 9);
      const c = int(1, 4);
      // u(n+1) = u(n)/den + c, point fixe L = c*den/(den-1)
      const limit = frac(c * den, den - 1);
      return {
        question: `La suite $u_0 = ${u0}$, $u_{n+1} = \\frac{1}{${den}}u_n + ${c}$ converge. Quelle est sa limite ?`,
        correct: `$${limit}$`,
        wrong: [String(c), frac(c, den), String(c * den), "0", String(u0)].map((w) => `$${w}$`),
        steps: [
          `Si la suite converge vers $\\ell$, alors $\\ell = \\frac{1}{${den}}\\ell + ${c}$.`,
          `Donc $\\frac{${den - 1}}{${den}}\\ell = ${c}$ et $\\ell = ${limit}$.`,
          `La suite $u_n - \\ell$ est géométrique de raison $\\frac{1}{${den}}$ : elle tend bien vers $0$.`,
        ],
        keyFormula: "\\ell = f(\\ell)",
        trap: "La limite ne dépend pas de $u_0$.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "08-derivabilite-developpements-limites",
    draw: () => {
      const k = int(2, 6);
      return {
        question: `Que vaut $\\displaystyle\\lim_{x \\to 0} \\frac{\\mathrm{e}^{${k}x} - 1 - ${k}\\sin x}{x^2}$ ?`,
        correct: `$${frac(k * k, 2)}$`,
        wrong: ["0", String(k * k), frac(k, 2), String(k), "+\\infty"].map((w) => `$${w}$`),
        steps: [
          `$\\mathrm{e}^{${k}x} = 1 + ${k}x + \\frac{${k * k}}{2}x^2 + o(x^2)$.`,
          `$${k}\\sin x = ${k}x + o(x^2)$.`,
          `Le numérateur vaut $\\frac{${k * k}}{2}x^2 + o(x^2)$ : la limite est $${frac(k * k, 2)}$.`,
        ],
        keyFormula: "\\mathrm{e}^{u} = 1 + u + \\frac{u^2}{2} + o(u^2)",
        trap: "Pousser le développement à l'ordre 2, car on divise par $x^2$.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "09-integration-segments-impropres",
    draw: () => {
      const a = int(1, 9);
      const k = int(2, 6);
      return {
        question: `Que vaut $\\displaystyle\\int_0^{+\\infty} ${a === 1 ? "" : a}\\,\\mathrm{e}^{-${k}t}\\,\\mathrm{d}t$ ?`,
        correct: `$${frac(a, k)}$`,
        wrong: [frac(-a, k), String(a * k), frac(a, k * k), String(a), "+\\infty"].map((w) => `$${w}$`),
        steps: [
          `Une primitive est $-\\frac{${a}}{${k}}\\,\\mathrm{e}^{-${k}t}$.`,
          `Elle tend vers $0$ en $+\\infty$ et vaut $-${frac(a, k)}$ en $0$ : l'intégrale vaut $${frac(a, k)}$.`,
        ],
        keyFormula: "\\int_0^{+\\infty} \\mathrm{e}^{-\\alpha t}\\,\\mathrm{d}t = \\frac{1}{\\alpha} \\quad (\\alpha > 0)",
        trap: "L'intégrale d'une fonction positive est positive : contrôler le signe.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "10-series-numeriques-fourier",
    draw: () => {
      const a0 = int(1, 4);
      const a1 = pick([2, 4, 6]);
      const b2 = pick([2, 4]);
      const value = a0 * a0 + (a1 * a1 + b2 * b2) / 2;
      return {
        question: `Soit $s(t) = ${a0} + ${a1}\\cos(\\omega t) + ${b2}\\sin(2\\omega t)$. Que vaut la valeur moyenne de $s^2$ (carré de la valeur efficace) ?`,
        correct: `$${fr(value, 1)}$`,
        wrong: [
          a0 * a0 + a1 * a1 + b2 * b2,
          (a0 * a0 + a1 * a1 + b2 * b2) / 2,
          (a1 * a1 + b2 * b2) / 2,
          (a0 + a1 + b2) ** 2,
        ].map((w) => `$${fr(w, 1)}$`),
        steps: [
          "Formule de Parseval : $\\langle s^2 \\rangle = a_0^2 + \\frac{1}{2}\\sum (a_n^2 + b_n^2)$.",
          `$\\langle s^2 \\rangle = ${a0}^2 + \\frac{${a1}^2 + ${b2}^2}{2} = ${fr(value, 1)}$.`,
        ],
        keyFormula: "\\langle s^2 \\rangle = a_0^2 + \\frac{1}{2}\\sum_{n \\ge 1}(a_n^2 + b_n^2)",
        trap: "Le terme constant ne se divise pas par 2, au contraire des harmoniques.",
      };
    },
  },
  {
    subjectId: MA,
    chapterId: "11-fonctions-plusieurs-variables",
    draw: () => {
      const a = pick([1, 2, 3]) * pick([1, -1]);
      const b = int(1, 3);
      const c = pick([1, 2, 3, 4]) * (Math.random() < 0.7 ? Math.sign(a) : -Math.sign(a));
      const hessian = 4 * a * c - 4 * b * b;
      if (hessian === 0) throw new Error("tirage refusé");
      const kinds = ["un minimum local", "un maximum local", "un point col", "rien : on ne peut pas conclure"];
      const kind = hessian < 0 ? 2 : a > 0 ? 0 : 1;
      const term = (k: number, v: string) => `${k < 0 ? "- " : "+ "}${Math.abs(k) === 1 ? "" : Math.abs(k)}${v}`;
      const first = `${a === -1 ? "-" : a === 1 ? "" : a}x^2`;
      return {
        question: `Au point critique $(0, 0)$, que présente $f(x, y) = ${first} + ${2 * b}xy ${term(c, "y^2")}$ ?`,
        correct: `C'est ${kinds[kind]}.`.replace("C'est rien", "Rien"),
        wrong: kinds.filter((_, i) => i !== kind).map((k) => (k.startsWith("rien") ? "Avec ces données, on ne peut pas conclure." : `C'est ${k}.`)),
        steps: [
          `$r = ${2 * a}$, $s = ${2 * b}$, $t = ${2 * c}$.`,
          `$rt - s^2 = ${2 * a} \\times (${2 * c}) - ${2 * b}^2 = ${hessian}$.`,
          hessian < 0
            ? "Il est négatif : c'est un point col."
            : `Il est positif et $r ${a > 0 ? ">" : "<"} 0$ : c'est ${kinds[kind]}.`,
        ],
        keyFormula: "rt - s^2 > 0 \\text{ : extremum} \\qquad rt - s^2 < 0 \\text{ : col}",
        trap: "Le signe de $r$ ne sert que si $rt - s^2 > 0$.",
      };
    },
  },
  // ------------------------------------------------------------- SII
  {
    subjectId: "sii",
    chapterId: "01-systemes-asservis-slci",
    draw: () => {
      const k = pick([4, 9, 19, 24, 49]);
      const e0 = pick([1, 2, 5, 10]);
      const eps = e0 / (1 + k);
      return {
        question: `Un système à retour unitaire a pour boucle ouverte $T(p) = \\frac{${k}}{1 + 0{,}2p}$. La consigne est un échelon d'amplitude ${e0}. Que vaut l'écart statique ?`,
        correct: `$${fr(eps, 3)}$`,
        wrong: [0, e0 / k, (e0 * k) / (1 + k), eps * 2].map((w) => `$${fr(w, 3)}$`),
        steps: [
          "La boucle ouverte n'a pas d'intégrateur (classe 0) : l'écart statique n'est pas nul.",
          `$\\varepsilon_s = \\frac{E_0}{1 + K} = \\frac{${e0}}{1 + ${k}} = ${fr(eps, 3)}$.`,
        ],
        keyFormula: "\\varepsilon_s = \\frac{E_0}{1 + K_{BO}}",
        trap: "C'est $1 + K$ au dénominateur, pas $K$.",
      };
    },
  },
  {
    subjectId: "sii",
    chapterId: "02-cinematique-solide",
    draw: () => {
      const z1 = pick([15, 20, 25]);
      const mult = pick([2, 3, 4]);
      const n1 = pick([600, 1200, 1500, 3000]);
      const n2 = n1 / mult;
      const show = (n: number, w: number) => `$${fr(n, 0)}${unit("tr/min")}$, soit $${fr(w, 1)}${unit("rad/s")}$`;
      const toRad = (n: number) => (2 * Math.PI * n) / 60;
      return {
        question: `Un pignon de ${z1} dents tourne à $${fr(n1, 0)}${unit("tr/min")}$ et entraîne une roue de ${z1 * mult} dents. À quelle vitesse tourne la roue ?`,
        correct: show(n2, toRad(n2)),
        wrong: [show(n1 * mult, toRad(n1 * mult)), show(n2, n2 / 60), show(n2 / mult, toRad(n2 / mult)), show(n1, toRad(n1))],
        steps: [
          `$\\frac{N_2}{N_1} = \\frac{Z_1}{Z_2} = \\frac{${z1}}{${z1 * mult}} = \\frac{1}{${mult}}$, donc $N_2 = ${fr(n2, 0)}${unit("tr/min")}$.`,
          `$\\omega_2 = \\frac{2\\pi N_2}{60} = ${fr(toRad(n2), 1)}${unit("rad/s")}$.`,
        ],
        keyFormula: "\\frac{\\omega_2}{\\omega_1} = \\frac{Z_1}{Z_2} \\qquad \\omega = \\frac{2\\pi N}{60}",
        trap: "La plus grande roue tourne le moins vite.",
      };
    },
  },
  {
    subjectId: "sii",
    chapterId: "03-statique-dynamique-pfd",
    draw: () => {
      const force = pick([10, 20, 30]);
      const area = pick([100, 200]);
      const stress = (force * 1000) / area;
      return {
        question: `Une barre d'acier de section $S = ${area}${unit("mm²")}$ est tirée par une force $F = ${force}${unit("kN")}$. Que vaut la contrainte normale ?`,
        correct: `$${fr(stress, 0)}${unit("MPa")}$`,
        wrong: [stress / 10, stress * 10, stress / 2, stress * 2].map((w) => `$${fr(w, 1)}${unit("MPa")}$`),
        steps: [`$\\sigma = \\frac{F}{S} = \\frac{${force * 1000}}{${area}} = ${fr(stress, 0)}${unit("N/mm²")}$, et $1${unit("N/mm²")} = 1${unit("MPa")}$.`],
        keyFormula: "\\sigma = \\frac{F}{S}",
        trap: "Des newtons sur des millimètres carrés donnent directement des mégapascals.",
      };
    },
  },
  {
    subjectId: "sii",
    chapterId: "04-convertisseurs-machines",
    draw: () => {
      const supply = pick([24, 48, 100]);
      const alpha = pick([0.5, 0.6, 0.75, 0.8]);
      const r = pick([0.2, 0.5, 1]);
      const i = pick([2, 4, 5]);
      const mean = supply * alpha;
      const emf = mean - r * i;
      const show = (u: number, e: number) => `$\\langle u \\rangle = ${fr(u, 1)}${unit("V")}$ et $E = ${fr(e, 1)}${unit("V")}$`;
      return {
        question: `Un hacheur série alimenté en $${supply}${unit("V")}$ (rapport cyclique ${String(alpha).replace(".", ",")}) alimente un moteur à courant continu : $R = ${fr(r)}\\ \\Omega$, $\\langle i \\rangle = ${i}${unit("A")}$. Que valent la tension moyenne et la f.é.m. ?`,
        correct: show(mean, emf),
        wrong: [show(mean, mean + r * i), show(supply * (1 - alpha) + 1, supply * (1 - alpha) + 1 - r * i), show(mean, mean), show(supply, supply - r * i)],
        steps: [
          `$\\langle u \\rangle = \\alpha\\,U = ${fr(alpha)} \\times ${supply} = ${fr(mean, 1)}${unit("V")}$.`,
          `La tension moyenne aux bornes de l'inductance est nulle : $E = \\langle u \\rangle - R\\langle i \\rangle = ${fr(emf, 1)}${unit("V")}$.`,
        ],
        keyFormula: "\\langle u \\rangle = \\alpha U \\qquad E = \\langle u \\rangle - R\\langle i \\rangle",
        trap: "En fonctionnement moteur, la f.é.m. est plus petite que la tension d'alimentation.",
      };
    },
  },
  {
    subjectId: "sii",
    chapterId: "05-ingenierie-systeme-conception-exp",
    draw: () => {
      const bits = pick([8, 10, 12]);
      const range = pick([5, 10]);
      const step = (range * 1000) / 2 ** bits;
      return {
        question: `Un convertisseur analogique-numérique de ${bits} bits a une plage de $0$ à $${range}${unit("V")}$. Quel est son pas de quantification ($q = \\frac{\\text{plage}}{2^n}$) ?`,
        correct: `$${fr(step, 2)}${unit("mV")}$`,
        wrong: [(range * 1000) / bits, step * 2, step / 2, (range * 1000) / 2 ** (bits - 2)].map((w) => `$${fr(w, 2)}${unit("mV")}$`),
        steps: [`$q = \\frac{${range}}{2^{${bits}}} = \\frac{${range}}{${2 ** bits}} = ${fr(step, 2)}${unit("mV")}$.`],
        keyFormula: "q = \\frac{\\Delta U}{2^n}",
        trap: "Le nombre de niveaux est $2^n$, pas $n$.",
      };
    },
  },
  {
    subjectId: "sii",
    chapterId: "07-acquerir-communiquer",
    draw: () => {
      const n = int(20, 250);
      const hex = n.toString(16).toUpperCase();
      const swapped = hex.length === 2 ? hex[1] + hex[0] : `${hex}0`;
      return {
        question: `Comment s'écrit le nombre décimal ${n} en hexadécimal ?`,
        correct: hex,
        wrong: [swapped, (n + 16).toString(16).toUpperCase(), (n + 1).toString(16).toUpperCase(), n.toString(8)],
        steps: [
          `$${n} = ${Math.floor(n / 16)} \\times 16 + ${n % 16}$.`,
          `Les restes ${Math.floor(n / 16)} et ${n % 16} s'écrivent « ${hex[0]} » et « ${hex[hex.length - 1]} » : on obtient ${hex}.`,
        ],
        keyFormula: "N = a_1 \\times 16 + a_0",
        trap: "De 10 à 15, on utilise les lettres A à F. Le premier chiffre est le quotient.",
      };
    },
  },
  // ------------------------------------------------------------- Informatique
  {
    subjectId: "informatique",
    chapterId: "01-bases-tableaux",
    draw: () => {
      const power = pick([8, 10, 12, 16, 20]);
      return {
        question: `Une recherche dichotomique dans un tableau trié de $${fr(2 ** power, 0)}$ éléments demande au plus combien d'étapes, environ ?`,
        correct: `Environ ${power}`,
        wrong: [`Environ ${fr(2 ** power / 2, 0).replace(/\\,/g, " ")}`, `Environ ${fr(2 ** power, 0).replace(/\\,/g, " ")}`, `Environ ${power * power}`],
        steps: [
          "À chaque étape, la zone de recherche est divisée par deux.",
          `$2^{${power}} = ${fr(2 ** power, 0)}$ : il faut environ ${power} divisions pour arriver à un seul élément.`,
        ],
        keyFormula: "\\text{nombre d'étapes} \\approx \\log_2(n)",
        trap: "C'est la recherche séquentielle qui peut parcourir tout le tableau.",
      };
    },
  },
  {
    subjectId: "informatique",
    chapterId: "02-algorithmique-numerique",
    draw: () => {
      const width = pick([1, 2, 4]);
      const n = pick([5, 8, 10]);
      return {
        question: `On cherche un zéro par dichotomie sur un intervalle de largeur ${width}. Quelle est la largeur de l'intervalle après ${n} étapes ?`,
        correct: `$${frac(width, 2 ** n)}$`,
        wrong: [frac(width, n), frac(width, 2 * n), frac(width, 2 ** (n - 2)), frac(width, n * n)].map((w) => `$${w}$`),
        steps: [
          "Chaque étape divise la largeur par 2.",
          `Après ${n} étapes : $\\frac{${width}}{2^{${n}}} = ${frac(width, 2 ** n)}$.`,
        ],
        keyFormula: "b_n - a_n = \\frac{b_0 - a_0}{2^n}",
        trap: "On divise par $2^n$, pas par $2n$.",
      };
    },
  },
  // ------------------------------------------------------------- Français
  {
    subjectId: "francais-philosophie",
    chapterId: "01-methodologie-resume-dissertation",
    draw: () => {
      const target = pick([100, 120, 150, 200]);
      const low = target * 0.9;
      const high = target * 1.1;
      const show = (a: number, b: number) => `De ${a} à ${b} mots`;
      return {
        question: `La consigne demande un résumé de ${target} mots, à plus ou moins 10 %. Quelle fourchette faut-il respecter ?`,
        correct: show(low, high),
        wrong: [show(target - 10 === low ? target - 20 : target - 10, target + 10 === high ? target + 20 : target + 10), show(target - 5, target + 5), show(low, target)],
        steps: [`10 % de ${target} font ${target / 10} mots.`, `La fourchette va donc de ${low} à ${high} mots.`],
        keyFormula: "0{,}9\\,N \\le \\text{mots} \\le 1{,}1\\,N",
        trap: "Au concours ATS, la consigne est de 120 mots : il faut rester entre 108 et 132.",
      };
    },
  },
];

const visible = (text: string) => text.replace(/\s+/g, "");

function build(template: Template): QcmSource {
  for (let attempt = 0; attempt < 200; attempt++) {
    let draw: Draw;
    try {
      draw = template.draw();
    } catch {
      continue; // Tirage refusé par le modèle : on recommence.
    }
    const seen = new Set([visible(draw.correct)]);
    const wrong: string[] = [];
    for (const candidate of draw.wrong) {
      if (wrong.length < 3 && !seen.has(visible(candidate))) {
        seen.add(visible(candidate));
        wrong.push(candidate);
      }
    }
    if (wrong.length < 3) continue;
    return {
      id: `dyn-${template.subjectId}-${template.chapterId.slice(0, 2)}-${Math.random().toString(36).slice(2, 10)}`,
      difficulty: "Calculatoire",
      question: draw.question,
      options: [draw.correct, ...wrong],
      correct: 0,
      steps: draw.steps,
      keyFormula: draw.keyFormula,
      trap: draw.trap,
    };
  }
  throw new Error(`Modèle ${template.subjectId}/${template.chapterId} : aucun tirage valable`);
}

export function isDynamic(id: string): boolean {
  return id.startsWith("dyn-");
}

/** Questions aléatoires d'un chapitre. */
export function drawForChapter(subjectId: string, chapterId: string, count: number): QcmSource[] {
  const templates = TEMPLATES.filter((t) => t.subjectId === subjectId && t.chapterId === chapterId);
  if (templates.length === 0) return [];
  return Array.from({ length: count }, (_, i) => build(templates[i % templates.length]));
}

/** Questions aléatoires d'une sélection de chapitres (« matière/chapitre »), chaque modèle à son tour. */
export function drawForSelection(chapterKeys: Set<string>, count: number) {
  const templates = shuffleArray(
    TEMPLATES.filter((t) => chapterKeys.has(`${t.subjectId}/${t.chapterId}`))
  );
  if (templates.length === 0) return [];
  return Array.from({ length: count }, (_, i) => {
    const template = templates[i % templates.length];
    return { subjectId: template.subjectId, chapterId: template.chapterId, question: build(template) };
  });
}
