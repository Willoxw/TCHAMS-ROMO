/*
 * Test du moteur de jeu « Morceaux à deux » (deux joueurs simulés).
 * Lancement :  npx tsx tests/engine.test.ts
 */
import assert from "node:assert/strict";

import {
  applyServerRules,
  canSeePhoto,
  COUNTDOWN_MS,
  createRoomState,
  progressOf,
  reduce,
  settle,
  shuffleOrder,
} from "../src/lib/engine";
import type { Action, Role, RoomState } from "../src/lib/types";

let clock = 1_700_000_000_000;
let state: RoomState = createRoomState("TEST01", "william", clock);
let checks = 0;

function ok(label: string): void {
  checks += 1;
  if (process.env.VERBOSE) console.log(`  ✓ ${label}`);
}

/** Simule un commit serveur (version + 1, règles serveur). */
function act(actor: Role, action: Action): boolean {
  const next = settle(reduce(state, action, actor, clock), clock);
  if (next === state) return false;
  const startInMs = state.phase !== "countdown" && next.phase === "countdown" ? COUNTDOWN_MS : undefined;
  state = applyServerRules(state, next, actor, clock, startInMs);
  return true;
}

function refused(actor: Role, action: Action, label: string): void {
  const before = state;
  const changed = act(actor, action);
  assert.equal(changed, false, `${label} : l'action aurait dû être refusée`);
  assert.equal(state, before, `${label} : l'état ne doit pas changer`);
  ok(label);
}

function tick(): void {
  const next = settle(state, clock);
  if (next !== state) state = { ...next, version: state.version + 1 };
}

/** Simule room_join : le joueur entre dans le salon (joined = true, version + 1). */
function joinAs(role: Role): void {
  assert.equal(state.players[role].joined, false);
  state = {
    ...state,
    version: state.version + 1,
    players: { ...state.players, [role]: { ...state.players[role], joined: true } },
  };
  tick();
}

function advance(ms: number): void {
  clock += ms;
  tick();
}

function solveBoard(actor: Role, kind: "challenge" | "ensemble"): void {
  let guard = 0;
  for (;;) {
    const order = kind === "challenge" ? state.players[actor].order : state.ensemble.order;
    assert.ok(order, "plateau présent");
    let i = -1;
    for (let k = 0; k < order.length; k++) {
      if (order[k] !== k) {
        i = k;
        break;
      }
    }
    if (i === -1) return;
    const p = order.indexOf(i);
    const changed = act(actor, { type: "swap", a: i, b: p });
    assert.equal(changed, true, "un échange utile doit être accepté");
    guard += 1;
    assert.ok(guard < 500, "boucle de résolution bornée");
  }
}

/* ------------------------------------------------------------------ */
console.log("Mélange des plateaux");
for (let n = 0; n < 40; n++) {
  const count = [36, 49, 64][n % 3];
  const order = shuffleOrder(count);
  assert.equal(order.length, count);
  assert.equal(new Set(order).size, count, "permutation sans doublon");
  assert.ok(progressOf(order) <= 15, "plateau suffisamment mélangé");
}
ok("shuffleOrder : permutations valides et bien mélangées (36, 49, 64)");

/* ------------------------------------------------------------------ */
console.log("Salon et choix du mode");
assert.equal(state.phase, "lobby");
assert.equal(state.players.william.joined, true);
assert.equal(state.players.nolwenn.joined, false);
refused("nolwenn", { type: "voteMode", mode: "challenge", difficulty: 6 }, "aucun mode tant qu'on n'est pas deux");
assert.equal(canSeePhoto(state, "william", "nolwenn"), false);

joinAs("nolwenn");
assert.equal(state.phase, "mode", "le salon complet ouvre le choix du mode");
ok("lobby → mode dès que les deux joueurs sont là");

assert.equal(act("william", { type: "voteMode", mode: "challenge", difficulty: 7 }), true);
assert.equal(state.phase, "mode");
refused("william", { type: "voteMode", mode: "challenge", difficulty: 5 }, "difficulté hors 6/7/8");
assert.equal(act("nolwenn", { type: "voteMode", mode: "ensemble", difficulty: 6 }), true);
assert.equal(state.phase, "mode", "désaccord : on reste au choix");
ok("un seul vote, ou deux votes différents : rien ne démarre");

assert.equal(act("nolwenn", { type: "voteMode", mode: "challenge", difficulty: 7 }), true);
assert.equal(state.phase, "upload");
assert.equal(state.mode, "challenge");
assert.equal(state.difficulty, 7);
assert.deepEqual(state.votes, {});
ok("accord des deux joueurs : Challenge 7 × 7, demande des photos");

/* ------------------------------------------------------------------ */
console.log("Photos et compte à rebours");
assert.equal(act("william", { type: "photo", rev: 111 }), true);
assert.equal(state.phase, "upload");
assert.equal(canSeePhoto(state, "nolwenn", "william"), false, "photo cachée pendant l'envoi");
assert.equal(canSeePhoto(state, "william", "william"), true, "on voit toujours la sienne");
ok("en Challenge, la photo de l'autre reste cachée pendant l'envoi");
refused("william", { type: "votePhoto", owner: "william" }, "pas de vote de photo en Challenge");

assert.equal(act("nolwenn", { type: "photo", rev: 222 }), true);
assert.equal(state.phase, "countdown");
assert.ok(state.startAt !== null && state.startAt >= clock + COUNTDOWN_MS - 1, "départ à +8 s");
assert.equal(canSeePhoto(state, "william", "nolwenn"), true, "photo révélée au compte à rebours");
assert.equal(state.players.william.order, null, "les plateaux ne sont mélangés qu'au top départ");
ok("les deux photos prêtes : compte à rebours et photo révélée");

advance(COUNTDOWN_MS - 500);
assert.equal(state.phase, "countdown", "pas de départ avant l'heure");
advance(500);
assert.equal(state.phase, "playing");
assert.equal(state.players.william.order?.length, 49);
assert.equal(state.players.nolwenn.order?.length, 49);
assert.ok(progressOf(state.players.william.order!) < 100, "plateau de William mélangé");
assert.ok(progressOf(state.players.nolwenn.order!) < 100, "plateau de Nolwenn mélangé");
assert.equal(progressOf(state.players.william.order!), state.players.william.progress);
assert.equal(state.ensemble.order, null, "pas de plateau commun en Challenge");
ok("départ simultané exactement à l'heure du serveur, plateaux mélangés");


/* ------------------------------------------------------------------ */
console.log("Challenge : échanges et victoire");
const nolwennOrderBefore = state.players.nolwenn.order!.slice();
const williamOrderBefore = state.players.william.order!.slice();
assert.equal(act("william", { type: "swap", a: 0, b: 1 }), true);
assert.equal(state.players.william.order![0], williamOrderBefore[1]);
assert.equal(state.players.william.order![1], williamOrderBefore[0]);
assert.deepEqual(state.players.nolwenn.order, nolwennOrderBefore, "le plateau de l'autre ne bouge pas");
assert.equal(state.players.william.moves, 1);
assert.equal(state.players.william.progress, progressOf(state.players.william.order!));
ok("en Challenge, chaque joueur n'échange que sur son propre plateau");
refused("william", { type: "swap", a: 0, b: 0 }, "échange d'une pièce avec elle-même");
refused("william", { type: "swap", a: -1, b: 3 }, "indice hors plateau");
refused("william", { type: "select", tile: 4 }, "pas de sélection partagée en Challenge");
refused("nolwenn", { type: "message", text: "trop tôt" }, "pas de message avant la fin");

solveBoard("william", "challenge");
assert.equal(state.phase, "finished");
assert.equal(state.winner, "william", "le premier à finir gagne");
assert.equal(state.finishedAt, clock, "heure de fin = heure du serveur");
assert.equal(progressOf(state.players.william.order!), 100);
assert.ok(progressOf(state.players.nolwenn.order!) < 100, "l'autre plateau reste en l'état");
ok("le premier plateau complet termine la manche et désigne le vainqueur");

refused("nolwenn", { type: "swap", a: 0, b: 1 }, "on ne joue plus après la fin");
refused("nolwenn", { type: "message", text: "je t'aime" }, "seul le vainqueur écrit son message");
assert.equal(act("william", { type: "message", text: "  Bravo, tu as perdu… mais tu gardes tout mon cœur.  " }), true);
assert.equal(state.message?.text, "Bravo, tu as perdu… mais tu gardes tout mon cœur.");
assert.equal(state.message?.from, "william");
refused("william", { type: "message", text: "un second message" }, "un seul message par manche");
ok("le vainqueur écrit un message unique, conservé pour la reconnexion du perdant");

/* ------------------------------------------------------------------ */
console.log("Revanche");
refused("william", { type: "voteMode", mode: "ensemble", difficulty: 6 }, "pas de nouveau choix sans revanche");
assert.equal(act("william", { type: "rematch" }), true);
assert.equal(state.phase, "finished", "il faut l'accord des deux pour la revanche");
assert.equal(state.rematch.william, true);
assert.equal(act("nolwenn", { type: "rematch" }), true);
assert.equal(state.phase, "mode");
assert.equal(state.round, 2);
assert.equal(state.winner, null);
assert.equal(state.message, null);
assert.equal(state.finishedAt, null);
assert.equal(state.players.william.progress, 0);
assert.equal(state.players.william.photoRev, null);
assert.equal(state.photos.william?.rev, 111, "les photos sont conservées pour la manche suivante");
assert.equal(canSeePhoto(state, "william", "nolwenn"), false, "les photos redeviennent secrètes en Challenge");
ok("revanche : les deux clics réinitialisent la manche, photos conservées");

/* ------------------------------------------------------------------ */
console.log("Puzzle ensemble");
assert.equal(act("william", { type: "voteMode", mode: "ensemble", difficulty: 6 }), true);
assert.equal(act("nolwenn", { type: "voteMode", mode: "ensemble", difficulty: 6 }), true);
assert.equal(state.phase, "upload");
assert.equal(state.mode, "ensemble");
assert.equal(state.difficulty, 6);
ok("Choix du mode : Puzzle ensemble 6 × 6");

// (la manche vient de basculer en ensemble : la règle s'applique immédiatement)
assert.equal(act("william", { type: "photo", rev: 111 }), true);
assert.equal(act("nolwenn", { type: "photo", rev: 222 }), true);
assert.equal(state.phase, "upload", "en ensemble, il faut choisir la photo du puzzle");
assert.equal(act("william", { type: "votePhoto", owner: "william" }), true);
assert.equal(state.phase, "upload");
assert.equal(act("nolwenn", { type: "votePhoto", owner: "nolwenn" }), true);
assert.equal(state.phase, "upload", "désaccord sur la photo : rien ne démarre");
assert.equal(act("nolwenn", { type: "votePhoto", owner: "william" }), true);
assert.equal(state.phase, "countdown");
assert.equal(state.sharedPhotoOwner, "william");
assert.equal(canSeePhoto(state, "nolwenn", "william"), true, "la photo commune est visible");
advance(COUNTDOWN_MS);
assert.equal(state.phase, "playing");
assert.equal(state.ensemble.order?.length, 36);
assert.equal(state.ensemble.order!.length, 36);
ok("la photo commune est choisie d'un commun accord, puis le plateau partagé démarre");

const size = 36;
const order0 = state.ensemble.order!;
const a = order0.findIndex((tile, pos) => tile !== pos);
const b = order0.findIndex((tile, pos) => tile !== pos && pos !== a);
const c = order0.findIndex((tile, pos) => tile !== pos && pos !== a && pos !== b);
assert.ok(a >= 0 && b >= 0 && c >= 0, "plateau mélangé");
assert.equal(act("william", { type: "select", tile: a }), true);
assert.equal(state.ensemble.selected?.by, "william");
assert.equal(state.ensemble.selected?.tile, a);
refused("nolwenn", { type: "select", tile: a }, "on ne peut pas prendre la pièce tenue par l'autre");
ok("la pièce sélectionnée par un joueur est visible et verrouillée pour l'autre");
refused("nolwenn", { type: "swap", a, b: b }, "échange interdit avec la pièce verrouillée");
assert.equal(act("nolwenn", { type: "select", tile: b }), true);
assert.equal(state.ensemble.selected?.by, "nolwenn");
refused("william", { type: "swap", a, b }, "William ne peut pas déplacer la pièce tenue par Nolwenn");
assert.equal(act("william", { type: "swap", a, b: c }), true, "échange licite");
assert.equal(state.ensemble.selected?.by, "nolwenn", "la sélection de Nolwenn survit à l'échange de William");
assert.equal(state.ensemble.selected?.tile, b);
refused("william", { type: "select", tile: null }, "on ne relâche pas la pièce tenue par l'autre");
assert.equal(state.ensemble.selected?.by, "nolwenn", "William ne peut pas relâcher la pièce de Nolwenn");
assert.equal(act("nolwenn", { type: "select", tile: null }), true);
assert.equal(state.ensemble.selected, null);
ok("sélections, verrous et libérations se comportent comme prévu");

let swaps = 0;
for (;;) {
  if (state.phase !== "playing") break;
  const actor: Role = swaps % 2 === 0 ? "william" : "nolwenn";
  const order = state.ensemble.order!;
  let i = -1;
  for (let k = 0; k < size; k++) {
    if (order[k] !== k) {
      i = k;
      break;
    }
  }
  assert.ok(i >= 0);
  const p = order.indexOf(i);
  const changed = act(actor, { type: "swap", a: i, b: p });
  assert.equal(changed, true, "échange utile accepté");
  swaps += 1;
  assert.ok(swaps < 400, "boucle de résolution bornée");
}
assert.equal(state.phase, "finished");
assert.equal(state.ensemble.done, true);
assert.equal(state.ensemble.doneAt, clock, "heure de réussite = heure serveur");
assert.equal(state.finishedAt, clock);
assert.equal(state.winner, null, "pas de vainqueur en Puzzle ensemble");
assert.equal(progressOf(state.ensemble.order!), 100);
assert.equal(state.message, null, "pas de message privé en ensemble (message commun à l'écran)");
ok("plateau commun résolu à deux : réussite commune, sans vainqueur");

refused("william", { type: "swap", a: 0, b: 1 }, "plus d'échange une fois le puzzle terminé");
refused("william", { type: "select", tile: 0 }, "plus de sélection une fois le puzzle terminé");
refused("william", { type: "message", text: "coucou" }, "pas de message privé en ensemble");
assert.equal(act("william", { type: "rematch" }), true);
assert.equal(act("nolwenn", { type: "rematch" }), true);
assert.equal(state.phase, "mode");
assert.equal(state.round, 3);
ok("nouvelle revanche : retour au choix du mode, manche 3");

/* ------------------------------------------------------------------ */
console.log("Règles serveur (miroir de room_patch)");
const prev: RoomState = { ...state, phase: "playing", mode: "challenge", winner: null, finishedAt: null };
const rogue: RoomState = {
  ...prev,
  phase: "finished",
  winner: "william",
  finishedAt: 7,
};
const judged = applyServerRules(prev, rogue, "nolwenn", 4_242_424_242);
assert.equal(judged.winner, "nolwenn", "le serveur impose l'auteur du commit de fin");
assert.equal(judged.finishedAt, 4_242_424_242, "l'heure de fin est celle du serveur");
assert.equal(judged.version, prev.version + 1);

const afterFinish: RoomState = { ...prev, phase: "finished", winner: "william", finishedAt: 1_000 };
const rewritten = applyServerRules(afterFinish, { ...afterFinish, version: 0, winner: "nolwenn", finishedAt: 5 }, "nolwenn", 9_999);
assert.equal(rewritten.version, afterFinish.version + 1, "la version est incrémentée par le serveur");
ok("l'heure de fin, le vainqueur et la version sont du ressort du serveur");

const waitState: RoomState = { ...prev, phase: "countdown", startAt: 1 };
const started = applyServerRules(waitState, { ...waitState, phase: "countdown" }, "william", 5_000, 8_000);
assert.equal(started.startAt, 13_000, "départ fixé à heure serveur + 8 s");
ok("le départ du compte à rebours est fixé par le serveur");

console.log(`\nOK — ${checks} vérifications passées, tous les scénarios du moteur sont conformes.`);
