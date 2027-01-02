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
| Sign-in and saved progress | Built 27 Dec: see "Accounts, leaderboard and the Telegram bot" below |
| Telegram bot | Built 27 Dec |
| Speaking (read aloud) | Built 2 Jan 2027 as a trial: see "Speaking" below |
| Teacher view, Russian interface | Not built yet |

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

## Speaking: read aloud (2 Jan 2027, trial)

- Page "Gapirish" in `prototype/index.html`: the learner reads one of 36 sentences (A1, A2, B1),
  the browser records up to 12 seconds, and the page shows what the AI heard, which words
  differ from the sentence, and at most two pronunciation tips.
- `prototype/api/speak.js`: the model only writes down what it hears and picks tips from a
  fixed list; it is not told the sentence. The word-by-word comparison is done in code.
- `prototype/content.js`: `SPEAK` (sentences with stress marks), `SPTIP` (tip texts in Uzbek),
  `SP_HINT` (what each tip means, for the model). All drafts awaiting the author's review;
  they are listed on the review page.
- No stars for this exercise: a general model's ear is an impression, not a measurement.
- First trial with synthetic recordings: `docs/SPEAKING.md`. Words left out or changed were
  found every time; mispronounced sounds and wrong stress mostly were not, and 8 of the
  model's 13 pronunciation tips were wrong. So the model's tips are hidden from learners
  (a reviewer can switch them on for their own browser on the review page).
- `tests/audio/`: the synthetic recordings used in that trial, `tests/speak_samples.json`: what each says.

A voice is personal data, so:

- The page asks for consent before the first recording and says where the recording goes.
- The recording and the transcript are not stored or logged by this site, and the page does
  not keep them after the answer arrives. Leaving the page or hiding the tab drops a recording.
- The recording goes to the AI provider. Google's terms for the Gemini API say that on the
  unpaid tier content may be used to improve its products and read by reviewers, that
  personal information should not be sent to the unpaid tier, and that the API is for
  adults (18+). Before inviting learners, turn billing on for the Google project (paid tier)
  and update the consent text, or keep the page off with `SPEAK=off`.
- Limits: 6 recordings a minute and 60 a day for one address, `SPEAK_DAILY` (default 200)
  for the whole site.
