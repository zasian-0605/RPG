# 境界なき大地 — 3D Open-World RPG

ブラウザーで遊べる、広大な世界を自由に旅する3D RPGの開発プロジェクトです。

## 技術基盤

- **3D:** Three.js
- **Frontend build:** Vite
- **Server:** Node.js 26 LTS + Express
- **Container:** Docker
- **Hosting:** Render Web Service
- **Future data layer:** PostgreSQL（RPG専用DBを別途用意してから接続）

## Development

```bash
npm install
npm run dev
```

## Production

```bash
npm run build
npm start
```

The server listens on `0.0.0.0` and uses Render's `PORT` environment variable.
The health endpoint is `/health`.

## Project principles

- Keep world rendering, gameplay systems, server APIs, and shared data separate.
- Stream large worlds in chunks instead of loading the entire map at once.
- Keep save data on the server when persistent accounts are introduced.
- Use a dedicated RPG database; never reuse a database owned by another game.
- Party members are independent characters who join voluntarily. Dark-fantasy rescue stories can exist without treating people as purchasable inventory.

## Current milestone

The repository currently contains the deployable foundation and a small 3D rendering test field. It is not yet the finished RPG.
