# Study Planner

Generate a complete self-study package for **any topic**:

1. **A structured study plan** - sequenced modules with objectives, key
   concepts, suggested resource types, practice tasks, time estimates, and
   milestones, tailored to your level and time budget.
2. **Per-module tutorials** - actual teaching content (not just links),
   streamed as clean Markdown with explanations, examples, and exercises.
3. **A printable cheat sheet** - a dense, one-page quick reference for the whole
   topic, with tables and terse bullets. Print, save as PDF, copy, or download.

Runs on **free open models** (Groq free tier, or local Ollama).

---

## How it works

- `POST /api/plan` -> a strict-JSON study plan ([lib/prompts.ts](lib/prompts.ts) `buildPlanMessages`).
- `POST /api/tutorial` -> streams a tutorial lesson for one module.
- `POST /api/cheatsheet` -> streams the cheat sheet for the whole topic.

All three go through one tiny OpenAI-compatible client ([lib/llm.ts](lib/llm.ts))
that targets Groq, Ollama, or any compatible endpoint - switching is one env var.

**On accuracy:** the model is instructed **not to invent specific URLs or
fake resource titles**; resource suggestions describe the *type* and *how to
find it* (a search query or "the official docs"). Tutorials are generated lesson
content. AI output can still be wrong - verify important facts against primary
sources.

---

## Quick start

```bash
npm install
cp .env.example .env.local     # set your LLM provider (below)
npm run dev                    # -> http://localhost:3000
```

### Choose an LLM (open models, free)

**Groq free tier (recommended - fast):**
```
LLM_PROVIDER=groq
GROQ_API_KEY=gsk_...           # free, no card: https://console.groq.com/keys
```

**Ollama (local, no key):**
```
LLM_PROVIDER=ollama
STUDY_MODEL=llama3.1           # after: ollama pull llama3.1
```
> Local models are slow on low-power machines; Groq is much faster for the
> larger plan/tutorial generations.

## Using it

1. Type a topic (e.g. *"React hooks"*, *"Bayesian statistics"*, *"Mandarin for
   travel"*), pick your level, and set hours/week + weeks.
2. **Generate plan** -> review the modules.
3. **Generate tutorial** on any module to get a full lesson.
4. **Generate cheat sheet** -> **Print / PDF**, **Copy**, or **Download (.md)**.
   The plan itself can also be downloaded as Markdown.

## Tech

Next.js (App Router) · Tailwind · a dependency-free Markdown renderer
([app/markdown.tsx](app/markdown.tsx)) with tables + code blocks · streaming
responses. Deploys free to Vercel (set the same env vars).
