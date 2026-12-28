# ❄️ Morceaux à deux — le puzzle de Noël de William & Nolwenn

Un petit jeu de puzzle en ligne, pensé pour deux : **William** et **Nolwenn**.
Chacun apporte sa photo, on la découpe en pièces, et on la recolle ensemble —
en direct, chacun sur son écran, sous une neige qui tombe.

> Deux photos. Un puzzle. Beaucoup de douceur.

---

## ✨ How to Use — Comment jouer

### 1. Créer un salon (William)

1. Sur la page d'accueil, entre ton prénom dans la carte **« Ouvrir notre salon »**.
2. Clique sur **« Créer mon salon privé »**.
3. Un **code d'invitation** (6 caractères, ex. `8F2A1C`) et un lien `?room=XXXXXX`
   sont générés. Partage-les à ton partenaire (bouton **Partager**).

### 2. Rejoindre le salon (Nolwenn)

- Via le lien reçu : la page s'ouvre directement sur le salon, il suffit
  d'entrer son prénom et de cliquer sur **« Rejoindre le salon »**.
- Ou via la carte **« Retrouver son salon »** : entre ton prénom + le code reçu.

### 3. Ajouter vos photos

- Chacun clique sur **« Ajouter ma photo »** et choisit une image
  (JPG, PNG ou WebP). La photo est recadrée au carré et compressée automatiquement.
- Dès que **les deux photos sont prêtes**, les puzzles démarrent tout seuls.

### 4. Choisir la difficulté (William uniquement)

Avant le départ, William peut choisir la grille : **6×6** (36 pièces),
**7×7** (49 pièces) ou **8×8** (64 pièces).

### 5. Jouer ensemble

- **Sur téléphone** : touche une pièce, puis celle avec laquelle tu veux l'échanger.
- **Sur ordinateur** : clic-clic, ou glisser-déposer.
- Les deux écrans se synchronisent en direct (rafraîchissement toutes les ~2 secondes).
- Chaque joueur peut basculer entre **les deux photos** (sélecteur « Vos deux souvenirs »).
- La progression (% de pièces bien placées), le nombre d'échanges et les
  contributions de chacun sont affichés en temps réel.
- Bouton **« Mélanger à nouveau »** pour recommencer un puzzle.
- Quand les deux souvenirs sont recomposés : **🎄 c'est gagné !**

### 🎵 Le petit plus

Le bouton **« Le carillon »** active un carillon de Noël (Web Audio, aucun fichier).
Un tintement doux accompagne chaque échange, et une petite mélodie célèbre
la victoire d'un puzzle.

---

## 🚀 Installation

### Prérequis

- [Node.js](https://nodejs.org/) 18+ (ou 20+ recommandé)
- npm (fourni avec Node)

### Étapes

```bash
# 1. Cloner le dépôt
git clone https://github.com/Willoxw/TCHAMS-ROMO.git
cd TCHAMS-ROMO

# 2. Installer les dépendances
npm install

# 3. Lancer le projet en développement
npm run dev
```

Puis ouvre [http://localhost:5173](http://localhost:5173) dans ton navigateur.

### Scripts disponibles

| Commande          | Description                              |
| ----------------- | ---------------------------------------- |
| `npm run dev`     | Lance le serveur de développement (Vite) |
| `npm run build`   | Compile le projet pour la production     |
| `npm run preview` | Prévisualise le build de production      |

### Jouer à deux

Ouvre le site dans **deux onglets** (ou deux navigateurs) du même appareil :
crée un salon dans le premier, puis rejoins-le avec le code dans le second.
Les salons sont stockés dans le `localStorage` du navigateur, donc les deux
onglets se synchronisent en direct.

> 💡 Dans la version d'origine (Next.js + PostgreSQL), les salons étaient
> partagés entre appareils distants via une base de données. Ici, la couche
> API est répliquée localement (`src/lib/mock-api.ts`) avec **exactement la
> même logique** : mêmes validations, mêmes messages d'erreur, mêmes actions.

---

## 🏗️ Architecture

```
src/
├── App.tsx                  # Point d'entrée
├── components/
│   ├── PuzzleGame.tsx       # Toute la logique du jeu (inchangée)
│   └── Snowfall.tsx         # Neige animée en canvas (arrière-plan)
├── lib/
│   ├── puzzle.ts            # Types + règles du puzzle (inchangées)
│   └── mock-api.ts          # API locale : réplique des routes Next.js
└── index.css                # Design « Nuit d'hiver pour William & Nolwenn »
public/
└── images/
    └── noel-cabin.jpg       # Illustration du chalet enneigé
```

### Logique du jeu (inchangée)

- **États** : `home` (accueil) ↔ `room` (salon), via l'URL `?room=CODE`.
- **Rôles** : joueur 0 = William (créateur), joueur 1 = Nolwenn (invité).
- **Actions API** : `join`, `upload`, `difficulty`, `select-image`, `move`, `reset`.
- **Règles** : un échange = un swap de deux pièces ; le puzzle est résolu
  quand toutes les pièces sont à leur place ; les compteurs de coups sont
  suivis par joueur.
- **Synchronisation** : polling toutes les 1,9 s sur l'état du salon et
  les photos (nouvelle version détectée via `photoVersion`).
- **Photos** : recadrage carré 800×800 + compression JPEG (qualité 0,78),
  limite de 1,2 Mo côté serveur.
- **Persistance du rôle** : `localStorage` (`noel-puzzle-player-CODE`).

### Design

- **Neige tombante animée** en canvas : 3 profondeurs, rafales de vent,
  flocons-cœurs, couche avant clairsemée — respect de `prefers-reduced-motion`.
- **Thème « Nuit d'hiver »** dédié à William & Nolwenn : ciel de minuit,
  étoiles scintillantes, monogramme **W × N** en filigrane, accents or & rose,
  cartes en verre dépoli, typographies Cormorant Garamond + Outfit.

---

## 🛠️ Stack technique

- **React 19** + **Vite 7** + **TypeScript**
- **Tailwind CSS 4**
- **Canvas 2D** pour la neige (aucune dépendance)
- **Web Audio API** pour le carillon
- **localStorage** pour la persistance des salons

---

Fait avec ❤️ pour **William & Nolwenn** — Noël avec amour. 🎄
