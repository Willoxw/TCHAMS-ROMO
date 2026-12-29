# Morceaux à deux

**Un puzzle photo à compléter à deux, sous la neige d'un soir de Noël.**
William et Nolwenn : chacun un morceau, un seul chef-d'œuvre.

Un jeu en ligne pour deux personnes, sur téléphone (Android / iPhone, Chrome et Safari) et sur ordinateur.
Un seul thème du premier au dernier écran : **Nuit d'hiver** — dégradé vert nuit, halos verts, roses et dorés,
texte crème, or, rose poudré et vert sapin, Cormorant Garamond pour les titres, Outfit pour le texte, neige animée
à trois profondeurs (avec quelques flocons en cœur), étoiles scintillantes, monogramme **W × N** en filigrane,
cartes en verre dépoli et illustration d'un chalet enneigé.

---

## 1. Ce que sait faire le jeu

| Étape | Ce qui se passe |
| --- | --- |
| **Connexion** | Deux boutons seulement : **William** ou **Nolwenn**. Aucun prénom à saisir. Si un billet d'accès existe déjà dans le navigateur, le joueur retrouve directement son salon. |
| **Salon** | « Créer notre salon » ou rejoindre avec un code à 6 caractères / un lien. Un rôle déjà pris par l'autre est refusé (`role_taken`). Chaque joueur voit qui est en ligne, et la reconnexion est automatique. |
| **Choix du mode** | **Challenge** ou **Puzzle ensemble**, difficulté **6×6, 7×7 ou 8×8** (36, 49 ou 64 pièces). Il faut l'accord des deux joueurs : le jeu ne démarre que lorsque les deux choix sont identiques. |
| **Photos** | Chacun envoie une photo : recadrée au carré, compressée en JPEG (900 px, ~80 Ko), remise à l'endroit (orientation EXIF). En Challenge, la photo de l'autre reste **cachée jusqu'au départ** ; en Puzzle ensemble, les deux photos sont visibles pour choisir celle du plateau. |
| **Challenge** | Un compte à rebours de 8 secondes (heure serveur), puis départ simultané. Chacun reconstitue la photo envoyée par l'autre, sur son propre plateau. On voit le **pourcentage** de l'autre, jamais son plateau. Le premier qui termine gagne : le vainqueur est l'auteur du premier commit de fin, **horodaté par le serveur**, ce qui départage les ex æquo. Le gagnant écrit un message personnalisé ; le perdant le reçoit en direct, ou à sa reconnexion. Écrans de victoire et de défaite, bouton **Revanche**. |
| **Puzzle ensemble** | Un seul plateau partagé : chacun déplace les pièces en direct. La pièce tenue par l'autre est **visible et verrouillée**. À la fin, un message de réussite commun. |
| **Musique et sons** | Trois vrais morceaux de Noël romantique (MP3 libres de droits, intégrés au projet, ~92 s chacun) enchaînés en boucle. Un petit tintement à chaque sélection, échange et victoire. Un seul bouton **Son ON / OFF**, sans lecteur ; la musique continue d'une page à l'autre et le choix est mémorisé. Elle démarre au premier toucher ou clic. |

### Commandes

- **Téléphone** : toucher une pièce, puis une autre pour les échanger. Pièce sélectionnée : liseré doré ;
  pièce verrouillée par l'autre : liseré rose et cadenas. Gros boutons, plateau dimensionné pour tenir sans
  défilement horizontal, zoom accidentel désactivé, encoches respectées (`env(safe-area-inset-*)`).
- **Ordinateur** : clic sur deux pièces ou glisser-déposer.
- Bouton **Aperçu** : affiche la photo complète pendant 2,4 secondes.

### Les trois musiques

Elles sont **déjà dans le projet** (`src/assets/audio/`, encodées en 80 kbps, incluses dans le bundle) :
rien à télécharger, rien à ajouter.

| # | Titre | Auteur | Licence | Source |
| --- | --- | --- | --- | --- |
| 1 | *Jul* | Scott Buckley | CC BY 4.0 | <https://www.scottbuckley.com.au/library/jul/> |
| 2 | *First Snow* | Scott Buckley | CC BY 4.0 | <https://www.scottbuckley.com.au/library/first-snow/> |
| 3 | *Winter Waltz* | Scott Buckley | CC BY 4.0 | <https://www.scottbuckley.com.au/library/winter-waltz/> |

> Musique : Scott Buckley (www.scottbuckley.com.au), sous licence Creative Commons Attribution 4.0.
> Les extraits ont été raccourcis (≈ 92 s) et compressés pour le jeu. Pour utiliser d'autres morceaux,
> remplacez simplement les fichiers de `src/assets/audio/` (mêmes noms) ou modifiez la liste `TRACKS`
> dans `src/lib/audio.tsx`.

---

## 2. Installation locale

Prérequis : **Node.js 20 ou plus** (testé avec Node 20.20 et npm 10.8).

```bash
npm install
npm run dev          # http://localhost:5173
npm run build        # produit dist/index.html (fichier autonome, ~5,3 Mo)
npm run preview      # sert le build
```

Le projet utilise **React 19**, **TypeScript 5.9**, **Vite 7.3.8**, **Tailwind CSS 4** et **Supabase JS 2**.
`vite-plugin-singlefile` assemble tout (JS, CSS, polices, illustration, musiques) dans un unique
`dist/index.html` : c'est ce fichier qui est servi.

### Mode démo (sans aucune configuration)

Sans clés Supabase, l'application démarre en **mode démo** : le salon vit dans le navigateur
(`localStorage` + `BroadcastChannel`) et l'autre joueur est tenu par le **robot de Noël**, qui envoie une photo,
choisit le mode, résout son puzzle, écrit un message et accepte la revanche. Deux onglets du même navigateur
peuvent aussi tenir les deux rôles (le robot s'efface alors). C'est le mode utilisé par les tests automatiques.

> Le mode démo ne relie pas deux appareils. Pour jouer à deux, sur des réseaux différents, configurez Supabase.

---

## 3. Configuration de Supabase

1. Créez un projet sur <https://supabase.com> (région au plus près de vous).
2. Dans **SQL Editor › New query**, collez tout le contenu de [`supabase/schema.sql`](supabase/schema.sql) et exécutez-le.
   Ce script crée les tables `rooms`, `room_players`, `room_photos`, verrouille les accès directs (RLS sans
   politique, droits révoqués pour `anon`) et installe les fonctions RPC `security definer` :
   `room_create`, `room_join`, `room_fetch`, `room_patch`, `room_photo_save`, `room_photo_get`.
3. Exécutez ensuite [`supabase/storage.sql`](supabase/storage.sql) : il crée le bucket **privé** `photos`
   (5 Mo maximum, JPEG/PNG/WebP) et ses politiques. Seul le détenteur du secret d'un rôle peut déposer ou lire
   une image, et les URLs signées ne sont délivrées qu'après vérification par `room_photo_get`.
4. Récupérez dans **Project Settings › API** : l'**URL du projet** et la clé **anon public**.
5. Donnez-les à l'application, au choix :
   - **fichier `.env`** (recommandé pour un déploiement) : copiez `.env.example` en `.env` et renseignez
     `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, puis relancez `npm run dev` / `npm run build` ;
   - **réglage à chaud** : sur l'écran de connexion, lien « Configuration Supabase » (ou bouton en mode démo).
     Les clés sont conservées dans le navigateur et la page se recharge : pratique pour la version hébergée,
     sans reconstruction.

Le temps réel est activé par défaut. L'application fonctionne avec **Supabase Realtime Broadcast** (aucune
table à ajouter à la publication) **et** un sondage de sécurité toutes les 1,8 s : même si le websocket est
coupé (réseau mobile capricieux), la partie reste synchronisée. À chaque écriture, le serveur renvoie l'état
à jour.

### Ce qui est privé, et comment

- Chaque rôle reçoit un **secret** (UUID) à la création du salon ; il est stocké dans le `localStorage` du
  navigateur, sous la clé `mat2.session.v1.<william|nolwenn>`. Sans ce secret, `room_fetch` et `room_patch`
  répondent `forbidden` : impossible de lire un salon ou d'agir à la place de l'autre, même avec la clé anon.
- Un rôle déjà pris refuse tout autre secret (`role_taken`).
- Les photos sont dans un bucket privé, sous `<secret>/<rôle>-<rev>-<aléa>.jpg`. La règle de visibilité est
  appliquée **côté serveur** (fonction `room_photo_get`) : sa propre photo toujours ; en Puzzle ensemble les
  deux photos ; en Challenge, celle de l'autre seulement à partir du compte à rebours. Les URLs signées
  durent 1 heure et ne sont créées qu'après cette vérification.
- Aucune donnée n'est lisible publiquement : les tables elles-mêmes ne sont pas exposées à la clé anon.

### Règles serveur (anti-triche)

`room_patch` est la seule porte d'écriture. Elle vérifie le secret, contrôle la version (écriture atomique,
`FOR UPDATE`) et impose :

- le **vainqueur** et l'**heure de fin** : c'est l'auteur du premier commit de fin qui gagne, horodaté par
  `mat2_now_ms()` (horloge serveur) ; ensuite ces valeurs sont figées ;
- l'**heure de départ** du compte à rebours (`startAt = heure serveur + 8 s`), donc un départ simultané ;
- en Puzzle ensemble, la réussite est commune : pas de vainqueur, `doneAt` et `finishedAt` posés par le serveur.

---

## 4. Déploiement

Le build produit **un seul fichier** `dist/index.html` : n'importe quel hébergement statique convient.
Le plus simple :

### Netlify

1. Poussez le dépôt sur GitHub, puis « Add new site › Import an existing project ».
2. Réglages de build : commande `npm run build`, dossier `dist`. Le fichier `netlify.toml` fourni s'en charge.
3. Dans **Site settings › Environment variables**, ajoutez `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`,
   puis redéployez. (Sinon, renseignez les clés une fois pour toutes via « Configuration Supabase ».)

### Vercel

1. « New Project », importez le dépôt. Framework : **Vite** ; build `npm run build` ; sortie `dist`.
2. Ajoutez les mêmes variables d'environnement, puis déployez.

### Autres hébergements

- **GitHub Pages** : publiez le contenu de `dist/` (le lien `?salon=CODE` fonctionne car l'application est
  une page unique ; aucun routage serveur n'est nécessaire).
- **Cloudflare Pages**, **Firebase Hosting**, un simple dossier FTP… : déposez `dist/index.html`.

> Important pour deux appareils : le site doit être servi en **HTTPS** (condition requise par les navigateurs
> mobiles pour le presse-papiers et les API modernes). Netlify et Vercel le font automatiquement.

### Le lien d'invitation

Dans la salle d'attente, « Copier le lien » produit `https://votre-site/?salon=CODE`. L'autre joueur l'ouvre,
choisit son prénom (celui qui reste), et le code se remplit tout seul. Un code saisi à la main fonctionne aussi.

---

## 5. Tests

```bash
npm test             # moteur de jeu : 37 vérifications (salon, mode, photos, challenge, revanche, ensemble, règles serveur)
npm run build
npm run test:e2e     # parcours complet dans Chromium (viewport iPhone 390 × 844), captures dans screenshots/
```

- **`tests/engine.test.ts`** (`tsx`) : déroule une soirée entière à deux joueurs simulés sur le moteur pur
  (`src/lib/engine.ts`), y compris les refus (mode avant d'être deux, difficulté hors 6/7/8, photo visible trop
  tôt, échange sur le plateau de l'autre, sélection d'une pièce verrouillée, second message, etc.) et le miroir
  des règles serveur (`applyServerRules`).
- **`tests/e2e.mjs`** (Playwright) : sert `dist/index.html`, joue tout le parcours en mode démo (robot) —
  connexion, salon, choix du mode, envoi de photo, compte à rebours, résolution du plateau Challenge par
  échanges, victoire, message, revanche, Puzzle ensemble, réussite commune — et vérifie qu'il n'y a ni erreur
  JavaScript, ni débordement horizontal (390 px et 320 px de large).
  Prérequis : `npx playwright install chromium` (et, sous Linux, les dépendances système du navigateur).

### Test réel téléphone ↔ ordinateur

1. Déployez (ou lancez `npm run dev -- --host` et utilisez l'adresse réseau locale pour un test sur le même Wi-Fi).
2. **Téléphone** (Android/Chrome ou iPhone/Safari) : ouvrez le site, choisissez **Nolwenn**, « Créer notre salon ».
3. **Ordinateur** : ouvrez le lien copié, choisissez **William**.
4. Vérifiez la salle d'attente (les deux présences en vert), validez **Challenge 7 × 7** des deux côtés, envoyez
   une photo chacun, regardez le compte à rebours, résolvez, envoyez le message, puis **Revanche** et **Puzzle
   ensemble**. Pour un vrai test « réseaux différents », coupez le Wi-Fi du téléphone et jouez en 4G/5G.
5. Points à observer : pas de défilement horizontal, plateau entièrement visible, cibles tactiles confortables,
   musique lancée au premier toucher, bouton Son mémorisé après rechargement, message du gagnant reçu en direct
   (et retrouvé après avoir fermé puis rouvert la page).

Ce parcours automatisé (Chromium, profil iPhone) a été exécuté avec succès : 18 étapes, aucune erreur console,
débordement horizontal mesuré à 0 px. Le test sur deux appareils physiques reste à faire par les joueurs, avec
leurs propres clés Supabase.

---

## 6. Structure du projet

```
index.html                     page hôte (titre, thème, viewport sans zoom, encoches)
netlify.toml, public/_redirects  fichiers d'hébergement
.env.example                   modèle de configuration Supabase
supabase/
  schema.sql                   tables + RPC security definer + règles serveur
  storage.sql                  bucket privé « photos » et politiques
src/
  main.tsx                     point d'entrée, polices locales (Cormorant Garamond, Outfit)
  App.tsx                      étapes : prénom → salon → salle de jeu
  index.css                    thème Tailwind 4 (palette, animations, verre dépoli)
  assets/
    chalet.jpg                 illustration du chalet enneigé
    audio/                     les trois musiques (MP3)
  lib/
    types.ts                   types partagés (état du salon, actions, snapshots)
    engine.ts                  moteur pur : machine à états, mélange, échanges, règles serveur
    backend.ts                 contrat des backends + configuration Supabase
    supabaseBackend.ts         RPC, Storage, Broadcast, URLs signées
    localBackend.ts            mode démo : salon local + robot de Noël
    backends.ts                choix du backend actif
    useRoom.ts                 temps réel : sondage, actions optimistes, rejeu sur conflit
    usePhoto.ts                chargement des photos selon la visibilité
    audio.tsx                  musiques enchaînées, fondu, tintements, préférence Son
    photo.ts                   recadrage carré, compression, orientation, erreurs HEIC
    session.ts                 billets d'accès par rôle, lien d'invitation
  components/
    Theme.tsx                  fond, neige, étoiles, monogramme, chalet, en-tête, icônes
    Board.tsx                  plateau : toucher deux pièces, clic, glisser-déposer
    PhotoInput.tsx             sélecteur de photo (galerie mobile, glisser-déposer)
    ConfigPanel.tsx            configuration Supabase à chaud
  pages/
    LoginPage.tsx              choix William / Nolwenn
    GatePage.tsx               créer ou rejoindre un salon
    LobbyPage.tsx              salle d'attente : code, lien, présence
    ModePage.tsx               Challenge / Puzzle ensemble + difficulté
    UploadPage.tsx             envoi des photos, choix de la photo commune
    CountdownPage.tsx          départ simultané
    ChallengeGame.tsx          plateau personnel + progression de l'autre
    EnsembleGame.tsx           plateau partagé + pièce verrouillée
    ResultPage.tsx             victoire, défaite, message, réussite commune, revanche
    StatusPages.tsx            chargement, erreur
    RoomScreen.tsx             aiguillage des pages selon la phase
    common.tsx                 briques partagées (présence, statistiques, consignes)
tests/
  engine.test.ts               test du moteur (npm test)
  e2e.mjs                      parcours navigateur (npm run test:e2e)
```

---

## 7. Dépannage

| Symptôme | Piste |
| --- | --- |
| « Ce salon ne s'ouvre pas depuis cet appareil » | Le billet d'accès de ce rôle n'est pas celui du salon. Rouvrez le lien d'invitation reçu, ou demandez à l'autre de vous renvoyer le lien. |
| « Ce rôle est déjà pris dans ce salon » | L'autre prénom a déjà ouvert le salon. Choisissez le prénom restant, ou créez un nouveau salon. |
| Le salon est introuvable | Code erroné, ou salon supprimé. Créez un nouveau salon (les codes sont uniques). |
| Photo iPhone refusée (HEIC) | Message explicite : passer l'appareil en « Le plus compatible » (Réglages › Appareil photo › Formats) ou envoyer la photo en JPEG. |
| Pas de musique au premier écran | C'est normal : les navigateurs mobiles exigent un geste. Elle démarre au premier toucher ou clic. Le bouton « Son ON/OFF » reste mémorisé. |
| La partie ne démarre pas | Les deux joueurs doivent avoir validé **le même mode et la même difficulté** ; la page l'indique (« vos choix ne se rejoignent pas encore »). |
| Le temps réel semble en retard | Le sondage de secours met à jour l'écran toutes les 1,8 s même si le websocket est coupé. |

---

## 8. Crédits et licence

- Illustration du chalet enneigé : générée pour ce projet, intégrée dans le bundle.
- Musique : **Scott Buckley** — *Jul*, *First Snow*, *Winter Waltz* — [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
  <https://www.scottbuckley.com.au>. Extraits raccourcis et compressés pour le jeu.
- Polices : Cormorant Garamond (Christian Thalmann), Outfit (Smartsheet Inc. / Rodrigo Fuenzalida) — SIL Open Font License,
  embarquées via `@fontsource`.
- Code du jeu : écrit pour William et Nolwenn. Joyeux Noël.
