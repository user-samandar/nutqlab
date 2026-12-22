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

Decision of 22 Dec 2026: the tested single-page site in `prototype/` is the
product, extended step by step, instead of a rewrite in Next.js. With ten days
left a rewrite would spend the time on re-creating what already works.

- **Page:** `prototype/index.html` (plain JavaScript) and `prototype/content.js`
  (all authored content, shared with the server).
- **Server:** Vercel functions in `prototype/api/`. `analyze.js` checks a text
  and scores the registers task through any OpenAI-compatible provider.
- **Settings:** `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL` in Vercel. Without
  them the page falls back to the demo rule list and says so.
- **Next:** sign-in and saved progress on Supabase; the Telegram bot as
  another function.

## 4. Analysis contract

The server sends the text with the taxonomy (id and a short description).
The model returns only:

```json
{ "errors": [ { "context": "мой сестра", "fragment": "мой",
                "correction": "моя", "category_id": "rod" } ] }
```

The server then:

- drops any error whose `context` is not literally in the text; an unknown
  `category_id` becomes the catch-all category `boshqa`;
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

## 6. Item bank, stars and level estimate

- **Item bank.** `content/exercises.draft.json` holds closed questions tagged by
  category and level (A1, A2, B1). Items are drafted with AI help and carry
  `status: draft` until the author approves them; only approved items count
  as authored content. Target: 20 or more approved items per category.
- **Learning path.** The home page shows a path of ten stops per level, in
  order A1, A2, B1: one per category, then stops by question type and a
  level test. Question types: choose the word, judge a sentence, tap the
  wrong word, build the sentence, type the correction. All five are
  generated from the same bank item. A stop is passed with 75% or more
  right and unlocks the next; passed stops can be repeated. Finishing a level
  earns its object (piyola, choynak, do'ppi).
- **Stars.** One star per correct drill answer. In Nutq doktori a self-made
  correction earns 3 stars with no hint on the first try, 2 with one hint or
  one wrong try, 1 otherwise, and none if the answer was revealed. Stars
  reward correcting, not time spent; there are no streak penalties.
- **Level estimate.** A level is passed when at least 3 items at that level
  were answered and 75% or more were right, lower levels included. It is shown
  as an estimate of written grammar only, never as a full language level:
  that needs a calibrated exam such as TORFL (ТРКИ). B2 needs its own items;
  C1 and C2 are out of scope because the taxonomy covers A1 to B1 phenomena.

## 7. Open questions

| Question | Owner |
|---|---|
| Final taxonomy, scope notes, explanations, hints | Rayhona |
| Grammar only, or spelling and punctuation too | Rayhona |
| "sen" or "siz" in the interface | Rayhona |
| Which LLM API, and who pays | Samandar |
| Exact submission date and required documents | Rayhona |

## 8. Next tasks

1. Scaffold the Next.js app and port the prototype's five screens.
2. Create the Supabase project and apply `supabase/schema.sql`.
3. Sign-in and the consent screen.
4. Analysis route with validation, then wire Nutq doktori to it.
5. Seed the author's taxonomy and cards; drills and passport on real data.
6. Deploy to Vercel and attach nutqlab.uz.
