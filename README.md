# Overseas

A scholarship checker for Indonesian students who want to study abroad, built by team digendongtitut for STACK 2026 (GDGoC ITB), Case 1. The app is the Overseas Post Office: each scholarship is a stamp, each check result is a postmark.

Status: prototype-first. Every feature is `Planned` until built. The single status source is `overseas_enterprise_spec.md` §0.17.

## Where things are

| Path | What |
|---|---|
| `desain.md` | Design document: world, tokens, components, motion, build order (§17) |
| `overseas_enterprise_spec.md` | Product and engineering spec: rules engine, data, tests, build steps (§0.15) |
| `data/research/` | Researched scheme data (`schemes.json`), validator `validate-seed.mjs` |
| `app/`, `components/`, `lib/` | The Next.js app (layout in spec §0.11) |
| `tests/`, `scripts/`, `evals/` | Golden, unit, e2e and a11y tests; checks; AI evals |
| `docs/` | Evidence, trial and Final Day material. `docs/reference/` is gitignored (handbook, recordings, mood images) |

## Run

```
pnpm install
pnpm dev
```

Data check: `node data/research/validate-seed.mjs`.

No model key is needed. With `ANTHROPIC_API_KEY` unset, the app runs on templates (see `.env.example`).
