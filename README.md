# Cyber Cottage

Cyber Cottage is an English, browser-based 3D solarpunk simulation prototype. You arrive on an empty plot in Chainnes Hollow and build a living cottage from scratch with a guide, story chapters, limited starting resources, and neighbor visits.

The MVP is a static Vite + Three.js app. It needs no paid assets, no backend, and no paid APIs. The production build is a static bundle that can be hosted on Cloudflare Pages.

## Play

```bash
npm install
npm run dev
```

Open the local URL Vite prints. Drag to orbit, scroll to zoom, and use the chapter card plus the build list to raise the cottage.

Core loop:

1. Read Mira's chapter card and the ecological problem for that stage.
2. Spend solar energy, rainwater, compost/soil, and timber with care. The opening kit cannot raise every module at once.
3. Build cottage modules: frame, solar roof, rainwater cistern, vertical garden, compost bay, and greenhouse.
4. Let the day/night cycle run. Sun charges the roof, rain fills the cistern, compost rebuilds soil, and gardens trade water for food.
5. Host neighbor visits. Sharing helps trust; refusing keeps a reserve.
6. Save and load progress in the browser with `localStorage`.

WebXR: on a compatible headset, use the VR button. Desktop play does not require XR.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Local development server |
| `npm test` | Unit tests for resources, simulation, story, neighbors, and save/load |
| `npm run build` | Typecheck and produce a static `dist/` bundle |
| `npm run preview` | Serve the production build locally |

## Cloudflare Pages

This project is a static site. In Cloudflare Pages:

- Framework preset: Vite, or none
- Build command: `npm run build`
- Build output directory: `dist`
- Root directory: repository root

No environment variables or paid services are required.

## Project layout

- `src/game/` — resource rules, hourly simulation, story chapters, neighbor visits, and save/load
- `src/scene/` — procedural Three.js world, day/night lighting, and WebXR setup
- `src/ui/` — resource HUD, story cards, and build controls
- `tests/` — automated logic tests

All 3D forms are generated in code from Three.js geometry. No external model packs are required.

## Design notes

Starting stores are intentionally tight. Raising the frame, solar roof, and cistern spends the opening timber, so later modules ask you to harvest the woodlot, host neighbors, or wait for story rewards. Night lighting, garden thirst, and greenhouse upkeep keep testing whether those stores were used wisely.

---

## Portfolio summary

**Cyber Cottage Designer** is listed on [charlenecordero.com/portfolio](https://charlenecordero.com/portfolio) under **AR/VR & Spatial 3D**.

Design an off-grid tiny home or balcony setup and balance solar, water, and food output.

- **Portfolio status:** Concept
- **Live demo:** None published yet
- **Portfolio tags:** Spatial 3D, Tiny home, Solar, Water
- **Note:** The portfolio lists this project as a concept. Any code in this repository is an early prototype or related groundwork, not a finished product.

## Features

- Interactive 3D prototype
- Build and balance resources such as solar, water, and food

## Architecture

```mermaid
flowchart LR
  U[Player input] --> E[Game engine and simulation]
  E --> R[Resources: solar, water, food, timber]
  E --> S[Three.js 3D scene]
  R --> UI[Overlay UI]
  E --> L[Saved game in browser]
```

## Tech stack

- Spatial 3D
- Tiny home
- Solar
- Water

## Roadmap

- Design tools for off-grid tiny home and balcony layouts
- Public demo deployment

## License

No license file is included yet. Until one is added, all rights are reserved by the author. Ask before reusing the code or content.

## Author

Charlene Cordero — [charlenecordero.com](https://charlenecordero.com) · [Portfolio](https://charlenecordero.com/portfolio) · GitHub [@chainnes](https://github.com/chainnes)
