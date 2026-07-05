# STARFALL

Shoot'em up spatial à défilement vertical — **6 mondes, 6 boss**. Développé par Dario.

Fait partie de la vitrine [DarioCraft](https://darioo2.github.io/Site-DarioCraft/).

## Jouer

- **Déplacement** : flèches `↑↓←→` / `ZQSD` / `WASD`, souris ou tactile (glisser).
- **Tir** : maintenir `Espace`, le clic gauche, ou le doigt sur l'écran.
- **Pause** : `Échap` (ou le bouton ⏸).
- **Musique** : bouton ♪ en haut à droite (coupe la musique, garde les bruitages).

Chaque monde introduit une nouvelle menace (chasseurs sinueux, plongeurs, OVNIs, tourelles…) et se termine par un boss unique doté de plusieurs phases d'attaque. Power-ups : tir amélioré, cadence accrue, bouclier, vie bonus.

## Stack technique

- [Vite](https://vitejs.dev/) + [Phaser 4](https://phaser.io/)
- Résolution interne fixe **950×750** (`Scale.FIT`)
- Musique et effets **procéduraux** (Web Audio) + bruitages Kenney
- Build en IIFE (`assets/space-fighter.js`) pour intégration au site DarioCraft

## Développement

```bash
npm install
npm run dev      # serveur local (http://localhost:5173)
npm run build    # build de production dans dist/
```

## Crédits

- Conception & développement : **Dario**
- Sprites vaisseaux/ennemis/lasers : Kenney — *Space Shooter Redux* (CC0)
- Boss (pixel art) : JEROMBD (CC-BY 3.0)
- Planètes : Mesardesigns
- Moteur : Phaser 4
