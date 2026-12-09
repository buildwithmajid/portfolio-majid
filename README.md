# Muhammad Abdul Majid · The Obsidian Atelier (3D Editorial Portfolio)

Bilingual (English / Indonesian) interactive 3D editorial portfolio built with React 19, Vite 7, Tailwind CSS v4, Three.js (`@react-three/fiber` + `@react-three/drei`), Framer Motion, and Lenis.

## Local Development

```bash
npm install
npm run dev
```

## Verification & Build

```bash
npm test
npm run build
npm run preview
```

## Free Production Deployment

### Option 1: Cloudflare Workers + Static Assets (Recommended)
Configured via `cloudflare.config.ts` and `worker/index.js`:

```bash
npm run deploy
```

### Option 2: Vercel Hobby
Configured via `vercel.json` (SPA fallback + CSP/HSTS/X-Frame-Options headers):

1. Push `portfolio-majid` to GitHub.
2. Import the repository in Vercel (Framework Preset: Vite, Output Directory: `dist`).
3. Deploy (zero extra environment variables required).

## Updating Live Links & Assets

- Edit project links, case studies, and bilingual copy in `src/data/content.js`.
- Replace preview screenshots in `public/images/` once StudyMate or TeduhHR live URLs are active.
- Replace `public/CV_Muhammad_Abdul_Majid_Fullstack_AI_2026.pdf` whenever your CV updates.
