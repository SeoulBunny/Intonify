# Intonify — English Stress & Intonation Analyzer

An AI-powered ESL learning app that visually breaks down English sentence stress, word-level syllable stress, and intonation patterns.

## Features

- **Sentence stress analysis** — content words (red) vs. function words (grey)
- **Nuclear stress** — the most prominent word per clause is underlined
- **Syllable stress display** — PRIMARY caps, secondary caps (smaller), lowercase unstressed
- **Full ↔ Contracted speech toggle** — re-analyzes when switching ("I am going to go" ↔ "I'm gonna go")
- **Show Clauses toggle** — adds `/` between clauses with per-clause intonation arrows (↘ ↗ ↗↘ →)
- **Click-a-word detail panel** — POS, stress reason, syllable breakdown

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Add your Anthropic API key
```bash
cp .env.local.example .env.local
# Then edit .env.local and replace the placeholder with your real key
# Get it at: https://console.anthropic.com → API Keys
```

### 3. Run
```bash
npm run dev
# Open http://localhost:3000
```

## Deployment (Vercel)
```bash
npx vercel
```
Add `ANTHROPIC_API_KEY` as an environment variable in the Vercel dashboard.

## How it works

3-stage server-side pipeline per sentence:
1. **compromise** — expands/contracts for speech mode
2. **winkNLP** — deterministic POS tagging
3. **Claude API** — syllabification, stress, clause detection, nuclear stress, intonation

## Project Structure
```
pages/
  index.tsx               ← main UI
  api/analyze.ts          ← POST endpoint — 3-stage pipeline
components/
  WordToken.tsx           ← syllable stress display
  ClauseGroup.tsx         ← clause + intonation arrow
  WordDetailPanel.tsx     ← click-to-inspect panel
  Toggle.tsx              ← reusable toggle switch
  Legend.tsx              ← visual key for learners
lib/
  nlpPipeline.ts          ← winkNLP + compromise (server-side only)
  anthropicAnalyze.ts     ← Anthropic SDK (server-side only)
  types.ts                ← shared TypeScript interfaces
```
