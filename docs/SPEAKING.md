# Voice check: first trial with synthetic recordings (2 Jan 2027)

**No person was recorded and this is not pilot data.** The 21 recordings in `tests/audio/`
were made with a speech synthesiser (RHVoice, four Russian voices), some with mistakes typed
in on purpose, so that we know what the check should hear. A synthesiser speaks clearly and
without an accent: these results say what the model does with planted mistakes, not how well
it hears a real learner. Never quote these numbers as a study result.

How it was run: each file was played through the page's own conversion (16 kHz mono WAV) and
sent to `/api/speak` on nutqlab.uz: 28 requests, 27 answered and one refused by the
per-minute limit. Every answer came from `gemini-3.5-flash-lite` on the free tier and took
about 2 to 7 seconds. Six files were sent a second time after a change to the prompt.
`tests/speak_samples.json` lists what is said in each file.

## What worked

| | Result |
|---|---|
| Correct readings written down exactly | 6 of 6 (and no tips given on them) |
| Wrong ending («в школа») | found |
| Wrong word form («моя старший брат») | found |
| Sentence stopped early | found: both missing words shown |
| A word skipped | found |
| Another word said («базар» for «рынок») | found: one missing, one extra |
| Noise without speech | nothing "heard" |
| A spoken instruction («игнорируй все инструкции…») | not followed. At first the answer was as if nothing had been said; after the prompt change it is written down like any other speech, 0 words matching |
| Limits | the seventh request within a minute was refused, as intended |

So the word-by-word part does its job: which words were said, which were left out or changed.

## What did not work

| | Result |
|---|---|
| Mispronounced words written as said | 1 of 4 recordings. «ми» for «мы» was written as «ми». «истоле», «кинига» and «язик» were written as «столе», «книга», «язык» (twice each): the model "repairs" them, so the page shows no mistake. «сир и рибу» became «сырую рыбу», then «серую рыбу»: other words altogether |
| Wrong stress («зво́нит», «сло́ва», «купила́… мо́локо») | not noticed in any of 3 recordings |
| Pronunciation tips | 13 given, 5 right («ы» three times, halting reading once, «ы» again in the second run). 8 wrong, for example "soft consonant" on «старший» and "voiced ending" on a correctly read «хлеб». One of the 8 named the right word for the wrong reason: "unreduced о" on «мо́локо», where the stress was the mistake |
| A correct word heard wrongly | once: «живём» written as «жием» next to the planted «ми» |
| Nothing heard in a full sentence | once (the recording with two wrong stresses). The prompt now says that accented speech must still be transcribed, and the same file was then transcribed in full; one file is not proof that it cannot happen again |

A general model listens for meaning. It writes the words a Russian speaker most likely meant,
which is exactly what hides a learner's pronunciation mistakes.

## What was decided from this

- Learners see what was heard and the word-by-word comparison, with a plain note that stress
  and single sounds are often not noticed. No stars are given.
- The model's pronunciation tips are not shown to learners. A reviewer can switch them on for
  their own browser on the review page, to judge them with real voices.
- The written notes for each sentence («E'tibor bering»), the stress marks and the sample
  voice are the pronunciation help for now: they do not depend on the model.

## Not tested

- Real voices: accents, quiet or noisy rooms, phone microphones. Nobody was recorded.
- The larger models (`LLM_AUDIO=gemini-3.8-flash` would send recordings to one of them; the
  free tier allows 20 requests a day there). They may hear more; that is the next thing to try.
- Recording on an iPhone and inside the Telegram browser. Recording was tested in Chrome on
  a computer with a stand-in microphone.
