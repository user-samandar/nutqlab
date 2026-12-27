# NutqLab

A Russian-writing lab for Uzbek-speaking students. A student writes a short
Russian text, the errors are marked by category, and she corrects each one
herself with hints written in Uzbek. Every error is explained by the difference
between the two languages, turned into a personal drill, and tracked over time.

The error taxonomy, explanations, cards and exercises are written by
the project's author, Rayhona. Software by Samandar Karimov (Alpaca Lab).

## Status (22 Dec 2026)

| Part | State |
|---|---|
| Site (`prototype/index.html`) | Learning path (48 stops, five question types), Nutq doktori, error cards, registers lab, progress passport with printing, author review page |
| Content (`prototype/content.js`) | 15 error categories and 127 sentences, all drafts awaiting the author's review |
| AI check (`prototype/api/analyze.js`) | Written and tested with a stand-in provider; live once the three `LLM_*` settings are added in Vercel |
| Sign-in and saved progress | Not built yet |
| Telegram bot, teacher view, Russian interface | Not built yet |

Without the `LLM_*` settings the site uses a small demo rule list and labels the
result as a demo. The pilot and research pages show invented sample numbers,
not results.

## Rules for this repository

- It is public. No API keys, tokens or passwords: see `.env.example`.
- No student data. Texts, error logs and test results stay in the database.
- Authored content in `content/` is published with the author's agreement.

## Accounts, leaderboard and the Telegram bot (27 Dec 2026)

- `prototype/api/user.js`: accounts without passwords (a display name; the browser keeps an
  id and a secret), star sync with limits, day / week / all-time leaderboard, hide from the
  board, delete the account. Only the name, stars and passed stops are stored.
- `prototype/api/telegram.js`: the bot (connect an account, practice questions with buttons,
  word of the day, stars, leaderboard, a short text check) and the daily message.
- `prototype/api/_store.js`: the Redis store behind both.
- Tests outside the repo run them against an in-memory store.

Stars are counted in the browser, so the leaderboard is for motivation, not for grading.
