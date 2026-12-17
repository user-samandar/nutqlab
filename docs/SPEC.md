# NutqLab specification (v0.1, 17 Dec 2026)

## 1. Purpose

Uzbek-speaking students of Russian make a recognisable set of errors caused by
differences between the two languages. NutqLab finds those errors in a
student's own writing, explains each through that difference, and shows whether
the error type is fading over time.

## 2. Core loop (frozen on day 3)

1. **Placement**: 10–15 closed questions plus one short text give the first
   error profile. The same test doubles as the pilot pre-test.
2. **Nutq doktori**: the student submits a Russian text; errors are marked by
   category. She gets up to two hints, types the correction herself, and only
   then sees the explanation.
3. **Xatolar bazasi**: the author's error cards, linked from each error.
4. **Mashqlar**: drills drawn from the categories of her own errors.
5. **Mening til tarixim**: errors per 100 words over time, per-category trend,
   vocabulary range, share of self-corrected errors.

Layered on afterwards: pilot mode with a results report, an anonymised research
page, the three-registers lab, a Telegram bot.

## 3. Stack

TypeScript throughout. Next.js on Vercel, Postgres and auth on Supabase, one
LLM API for analysis, grammY for the Telegram bot as a webhook route.

## 4. Analysis contract

The server sends the text with the taxonomy (id, name, scope note, examples).
The model returns only:

```json
{ "errors": [ { "fragment": "мой", "context": "мой сестра",
                "category_id": "rod", "correction": "моя" } ] }
```

The server then:

- drops any error whose `context` is not literally in the text or whose
  `category_id` is not in the taxonomy;
- caps the list at 12 errors, grammar before anything else;
- attaches the hints and explanation **from the database, written by the
  author**. The model never writes the Uzbek feedback.

Accuracy is measured before the pilot against 20–30 texts annotated by the
author. Every error has a "this feedback is wrong" control.

## 5. Privacy and security

- Sign-in by nickname or Telegram; no real name, no phone number stored.
- Consent screen states that texts are sent to the LLM provider for analysis,
  and separately asks whether they may enter the anonymised corpus.
- Row-level security: a student reads and writes only her own rows.
- Research figures are counts over at least five consenting students.
- "Delete my data" removes the profile and everything that hangs from it.
- Keys only in Vercel environment variables; per-user rate limit on analysis;
  database backups on; server logs without text bodies.

## 6. Open questions

| Question | Owner |
|---|---|
| Final taxonomy, scope notes, explanations, hints | Rayhona |
| Grammar only, or spelling and punctuation too | Rayhona |
| "sen" or "siz" in the interface | Rayhona |
| Which LLM API, and who pays | Samandar |
| Exact submission date and required documents | Rayhona |

## 7. Next tasks

1. Scaffold the Next.js app and port the prototype's five screens.
2. Create the Supabase project and apply `supabase/schema.sql`.
3. Sign-in and the consent screen.
4. Analysis route with validation, then wire Nutq doktori to it.
5. Seed the author's taxonomy and cards; drills and passport on real data.
6. Deploy to Vercel and attach nutqlab.uz.
