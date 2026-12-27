/**
 * Crée un ou plusieurs comptes : npm run comptes alice bob
 * Le mot de passe est tiré au hasard et affiché une seule fois. Rien n'est écrit sur le disque.
 */
import { randomBytes, randomInt, scryptSync } from "node:crypto";

// Sans les caractères faciles à confondre (0 et o, 1 et l, i).
const LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const password = () =>
  Array.from({ length: 5 }, () => Array.from({ length: 4 }, () => LETTERS[randomInt(LETTERS.length)]).join("")).join("-");

const names = process.argv.slice(2).map((name) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
);
if (names.length === 0 || names.some((name) => !/^[a-z0-9-]+$/.test(name)) || new Set(names).size < names.length) {
  console.error("Utilisation : npm run comptes alice bob");
  console.error("Un prénom ou un surnom par compte, tous différents, avec des lettres, des chiffres ou des tirets.");
  process.exit(1);
}

const lines = [];
console.log("\nMots de passe, à noter maintenant (ils ne seront plus affichés) :\n");
for (const name of names) {
  const secret = password();
  const salt = randomBytes(12).toString("base64url");
  lines.push(`${name}:${salt}:${scryptSync(secret, salt, 32).toString("base64url")}`);
  console.log(`  ${name.padEnd(14)} ${secret}`);
}
console.log("\nValeur de la variable ATS_COMPTES, à coller dans Vercel :\n");
console.log(lines.join(";"));
console.log("\nCompte à ajouter plus tard : relance la commande avec le nouveau prénom seulement,");
console.log("puis ajoute le résultat à la fin de la valeur existante, après un « ; ».\n");
