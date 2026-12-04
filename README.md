# SENTINEL

Security Intelligence and Investigation Platform — Frontend Prototype.

## Stack

- React 19 + TypeScript + Vite
- Tailwind CSS
- Apache ECharts (`echarts`)
- Cytoscape.js (`cytoscape`)
- Lucide Icons (`lucide-react`)

## Local Development

```bash
npm install
npm run dev
```

## Validation

```bash
npm run lint
npm run build
```

## GitHub Pages Deployment

This repository includes `.github/workflows/deploy-pages.yml` to build the Vite bundle with the repository subpath (`/${{ github.event.repository.name }}/`) and publish `./dist` to GitHub Pages.

In your GitHub repository, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.

## Notes

This repository contains the frontend foundation with synthetic demonstration data behind a REST-ready service abstraction (`src/services/sentinelApi.ts`). No paid APIs or backend credentials are required.
