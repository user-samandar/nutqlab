# NutqLab

A Russian-writing lab for Uzbek-speaking students. A student writes a short
Russian text, the errors are marked by category, and she corrects each one
herself with hints written in Uzbek. Every error is explained by the difference
between the two languages, turned into a personal drill, and tracked over time.

The error taxonomy, explanations, cards and exercises are written by
the project's author, Rayhona. Software by Samandar Karimov (Alpaca Projects).

## Status

| Part | State |
|---|---|
| Clickable prototype (`prototype/index.html`) | Learning path (30 stops, five question types), Nutq doktori, error cards, registers lab, progress passport, author review page, sample pilot and research pages; sample data and a demo analyser |
| Spec (`docs/SPEC.md`) | First version |
| Database schema (`supabase/schema.sql`) | First version, not yet applied |
| Next.js app | Not started |
| Taxonomy and cards (`content/`) | Placeholder, waiting for the author's version |
| Item bank (`content/exercises.draft.json`) | 72 draft sentences, not yet reviewed by the author |

Open `prototype/index.html` in a browser to try the flow. It has no backend and
no AI: a small rule list recognises the six errors in the sample text. The pilot and
research pages show invented sample numbers, not results.

## Rules for this repository

- It is public. No API keys, tokens or passwords: see `.env.example`.
- No student data. Texts, error logs and test results stay in the database.
- Authored content in `content/` is published with the author's agreement.
