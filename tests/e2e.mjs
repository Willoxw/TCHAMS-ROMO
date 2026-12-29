/*
 * Parcours complet dans un vrai navigateur (Chromium, viewport téléphone).
 * Mode démo : l'autre joueur est le robot de Noël.
 * Lancement :  npm run build && node tests/e2e.mjs
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "screenshots");
fs.mkdirSync(OUT, { recursive: true });

const server = http.createServer((req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/" || url.pathname === "/index.html") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(fs.readFileSync(path.join(ROOT, "dist", "index.html")));
    return;
  }
  res.writeHead(404, { "Content-Type": "text/plain" });
  res.end("not found");
});

await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const PORT = server.address().port;
const BASE = `http://127.0.0.1:${PORT}/`;

const browser = await chromium.launch({
  args: ["--no-sandbox", "--mute-audio", "--autoplay-policy=no-user-gesture-required"],
  env: { ...process.env, LD_LIBRARY_PATH: "/usr/lib/x86_64-linux-gnu:/lib/x86_64-linux-gnu" },
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1",
  locale: "fr-FR",
});
const page = await context.newPage();
page.setDefaultTimeout(20000);

const errors = [];
page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(`console: ${msg.text()}`);
});

let step = 0;
let maxOverflow = 0;

async function shot(name) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  const overflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
  maxOverflow = Math.max(maxOverflow, overflow);
  if (overflow > 1) console.log(`  ! débordement horizontal de ${overflow}px sur ${name}`);
}
async function note(label) {
  step += 1;
  console.log(`  ${String(step).padStart(2, "0")}. ${label}`);
}
async function heading() {
  // lecture instantanée (pas d'attente automatique : certaines pages n'ont pas de h1)
  return ((await page.evaluate(() => document.querySelector("h1")?.textContent ?? "")) || "").trim();
}
async function waitHeading(re, timeout = 25000) {
  await page.waitForFunction(
    (source) => new RegExp(source).test((document.querySelector("h1")?.textContent ?? "").trim()),
    re.source,
    { timeout },
  );
}
async function clickTile(tile) {
  await page.evaluate((tileIndex) => {
    const group = document.querySelector('[role="group"][aria-label]');
    if (!group) throw new Error("plateau introuvable");
    const buttons = Array.from(group.querySelectorAll("button"));
    const rx = new RegExp(`^Pièce ${tileIndex + 1}(,|$)`);
    const el = buttons.find((b) => rx.test(b.getAttribute("aria-label") ?? ""));
    if (!el) throw new Error(`pièce ${tileIndex + 1} introuvable`);
    el.click();
  }, tile);
}
async function readBoard() {
  return page.evaluate(() => {
    const group = document.querySelector('[role="group"][aria-label]');
    if (!group) return null;
    const buttons = Array.from(group.querySelectorAll("button"));
    const items = buttons.map((el) => {
      const label = el.getAttribute("aria-label") ?? "";
      const m = /^Pièce (\d+)/.exec(label);
      const bg = (el.style.backgroundPosition || "0% 0%").split(" ").map((v) => parseFloat(v));
      const tf = /translate\(([-\d.]+)%,\s*([-\d.]+)%\)/.exec(el.style.transform || "");
      return {
        tile: m ? Number(m[1]) - 1 : -1,
        bg,
        pos: tf ? [parseFloat(tf[1]) / 100, parseFloat(tf[2]) / 100] : null,
        label,
      };
    });
    const n = Math.round(Math.sqrt(items.length));
    const order = new Array(n * n).fill(-1);
    let lockedPos = -1;
    let selectedPos = -1;
    for (const item of items) {
      const col = Math.round((item.bg[0] * (n - 1)) / 100);
      const row = Math.round((item.bg[1] * (n - 1)) / 100);
      const tile = row * n + col;
      const pos = item.pos ? Math.round(item.pos[1]) * n + Math.round(item.pos[0]) : -1;
      if (pos >= 0) order[pos] = tile;
      if (item.label.includes("tenue par")) lockedPos = pos;
      if (item.label.includes("sélectionnée")) selectedPos = pos;
    }
    return { n, order, lockedPos, selectedPos };
  });
}
/** Résout le plateau affiché, échange après échange, comme un joueur rapide. */
async function solveBoard(label, budgetMs = 70000) {
  const started = Date.now();
  let swaps = 0;
  let idle = 0;
  while (Date.now() - started < budgetMs) {
    const title = await heading();
    if (/Victoire|Défaite|Notre puzzle est terminé|Prêts|Choisissons/.test(title)) break;
    const board = await readBoard();
    if (!board) {
      await page.waitForTimeout(150);
      continue;
    }
    const { n, order, lockedPos, selectedPos } = board;
    if (selectedPos >= 0) {
      await clickTile(order[selectedPos]);
      await page.waitForTimeout(160);
      continue;
    }
    const size = n * n;
    const forbidden = lockedPos >= 0 ? [lockedPos] : [];
    const candidates = [];
    for (let i = 0; i < size; i++) {
      if (order[i] === i || forbidden.includes(i)) continue;
      const p = order.indexOf(i);
      if (p !== i && !forbidden.includes(p)) candidates.push(i);
    }
    if (candidates.length === 0) {
      idle += 1;
      await page.waitForTimeout(250);
      if (idle > 40) break;
      continue;
    }
    idle = 0;
    const i = candidates[0];
    const p = order.indexOf(i);
    await clickTile(order[i]);
    await page.waitForTimeout(190);
    await clickTile(order[p]);
    await page.waitForTimeout(300);
    swaps += 1;
  }
  await note(`${label} : ${swaps} échanges utiles en ${((Date.now() - started) / 1000).toFixed(1)} s`);
  return swaps;
}

try {
  console.log("Parcours « Morceaux à deux » — Chromium, viewport 390 × 844\n");
  await page.goto(BASE, { waitUntil: "load" });
  await waitHeading(/Morceaux/);
  await shot("01-connexion");
  await note(`Connexion : « ${await heading()} »`);
  if (!(await page.getByText("Son ON").count())) throw new Error("bouton Son ON absent");
  if (!(await page.locator("canvas").count())) throw new Error("neige animée absente");

  // 1. Connexion : deux boutons seulement
  const roleButtons = page.locator("main button").filter({ hasText: /William|Nolwenn/ });
  if ((await roleButtons.count()) !== 2) throw new Error("la connexion doit proposer exactement deux prénoms");
  await page.getByRole("button", { name: /William/ }).first().click();
  await page.getByRole("button", { name: /Créer notre salon/ }).waitFor();
  await shot("02-salons");
  await note("Choix du prénom, puis écran « Créer / rejoindre un salon »");

  // 2. Créer le salon, salle d'attente
  await page.getByRole("button", { name: /Créer notre salon/ }).click();
  await waitHeading(/Le salon est ouvert/);
  const code = (await page.locator(".plate").first().textContent())?.trim() ?? "";
  if (!/^[A-Z0-9]{6}$/.test(code)) throw new Error(`code de salon inattendu : ${code}`);
  await shot("03-salle-attente");
  await note(`Salon créé : ${code} — salle d'attente, lien et présence`);

  // 3. Le robot rejoint, le choix du mode s'ouvre
  await waitHeading(/Choisissons notre jeu/, 20000);
  await page.waitForTimeout(500);
  await shot("04-choix-du-mode");
  await note("Les deux joueurs sont là : le choix du mode s'ouvre");

  // 4. Challenge 6×6
  await page.getByRole("radio", { name: /Challenge/ }).click();
  await page.getByRole("button", { name: /Valider mon choix/ }).click();
  await waitHeading(/Vos photos secrètes/);
  await note("Challenge validé ; le robot s'aligne sur le choix (6 × 6)");

  // 5. Envoi de la photo
  await page.locator('input[type="file"]').setInputFiles(path.join(ROOT, "src", "assets", "chalet.jpg"));
  await page.getByText("Prête", { exact: true }).waitFor({ timeout: 30000 });
  await page.waitForTimeout(600);
  await shot("05-photos");
  await note("Photo envoyée : recadrée au carré, compressée, prête");

  // 6. Compte à rebours
  await waitHeading(/Prêts/);
  await page.waitForTimeout(1500);
  await shot("06-compte-a-rebours");
  await note("Les deux photos sont prêtes : compte à rebours et révélation");

  await page.waitForFunction(() => !!(document.querySelector('[role="group"][aria-label]')), null, { timeout: 20000 });
  await page.waitForTimeout(400);
  await shot("07-challenge");
  await note("Top départ : le plateau Challenge est affiché (progression de l'autre en %)");

  // 7. Résolution du plateau
  await solveBoard("Challenge résolu");
  await page.waitForFunction(() => /Victoire|Défaite/.test(document.querySelector("h1")?.textContent ?? ""), null, {
    timeout: 20000,
  });
  await page.waitForTimeout(400);
  await shot("08-victoire");
  await note(`Écran de fin : « ${await heading()} »`);
  if (!(await page.getByText("Votre mot pour").count())) throw new Error("formulaire de message absent après la victoire");

  // 8. Message du gagnant
  const word = "Tu as perdu la partie, mais tu gardes tout mon cœur. Joyeux Noël, mon amour.";
  await page.locator("textarea").fill(word);
  await page.getByRole("button", { name: /Envoyer mon message/ }).click();
  await page.getByRole("blockquote").getByText(word).waitFor({ timeout: 10000 });
  await note("Message du gagnant envoyé et affiché");

  // 9. Revanche
  await page.getByRole("button", { name: /^Revanche$/ }).click();
  await waitHeading(/Choisissons notre jeu/, 15000);
  await page.waitForTimeout(400);
  await note("Revanche acceptée par les deux joueurs : retour au choix du mode");

  // 10. Puzzle ensemble
  await page.getByRole("radio", { name: /Puzzle ensemble/ }).click();
  await page.getByRole("button", { name: /Valider mon choix/ }).click();
  await waitHeading(/Les deux photos/);
  await page.getByRole("button", { name: /Garder cette photo/ }).click();
  const picker = page.getByRole("button", { name: /La vôtre/ });
  await picker.waitFor({ timeout: 15000 });
  await shot("09-choix-photo");
  await picker.click();
  await note("Puzzle ensemble : photo conservée, photo commune choisie d'un commun accord");

  await waitHeading(/Prêts/);
  await page.waitForFunction(() => !!(document.querySelector('[role="group"][aria-label]')), null, { timeout: 20000 });
  await page.waitForTimeout(700);
  await shot("10-ensemble");
  await note("Plateau partagé affiché (pièce de l'autre verrouillée si elle est tenue)");

  await solveBoard("Puzzle ensemble résolu");
  await page.waitForFunction(() => /Notre puzzle est terminé/.test(document.querySelector("h1")?.textContent ?? ""), null, {
    timeout: 20000,
  });
  await page.waitForTimeout(400);
  await shot("11-reussite-commune");
  await note(`Réussite commune : « ${await heading()} »`);
  if (!(await page.getByText(/Deux paires de mains/).count())) throw new Error("message de réussite commun absent");

  // 11. Contrôle de la page en 320 px (petit iPhone)
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(500);
  await shot("12-resultat-320px");
  const smallOverflow = await page.evaluate(() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth));
  await note(`Vérification 320 × 568 : débordement horizontal = ${smallOverflow}px`);
  await page.setViewportSize({ width: 390, height: 844 });

  // 12. Vue bureau
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "fr-FR" });
  const dpage = await desktop.newPage();
  await dpage.goto(BASE, { waitUntil: "load" });
  await dpage.waitForTimeout(600);
  await dpage.screenshot({ path: path.join(OUT, "13-connexion-bureau.png") });
  await dpage.getByRole("button", { name: /William/ }).first().click();
  await dpage.getByRole("button", { name: /Créer notre salon/ }).waitFor();
  await dpage.screenshot({ path: path.join(OUT, "14-salons-bureau.png") });
  await desktop.close();
  await note("Captures bureau prises (connexion, salon)");

  console.log(`\nDébordement horizontal maximal mesuré : ${maxOverflow}px`);
  if (errors.length) {
    console.log("\nErreurs navigateur :");
    for (const e of errors.slice(0, 12)) console.log("  -", e);
    process.exitCode = 1;
  } else {
    console.log("\nAucune erreur JavaScript ni console pendant tout le parcours.");
  }
} catch (error) {
  console.error("\nÉCHEC DU PARCOURS :", error instanceof Error ? error.message : error);
  try {
    await page.screenshot({ path: path.join(OUT, "echec.png") });
    console.error("Titre courant :", await heading());
    console.error("Texte de la page :\n", (await page.locator("main").innerText()).slice(0, 1500));
  } catch {
    /* ignore */
  }
  if (errors.length) console.error("Erreurs navigateur :", errors.slice(0, 8));
  process.exitCode = 1;
} finally {
  await browser.close();
  server.close();
}
