# Simulated students: test of the AI check (27 Dec 2026)

**These are not real students and this is not pilot data.** The 15 texts in
`tests/sim_students.json` were written by hand with mistakes typical of
Uzbek-speaking learners, so that we know in advance what the check should find.
Never quote these numbers as a study result.

## Run 1: mostly Gemini 3.6 Flash (20 requests a day on the free tier)

| | Result |
|---|---|
| Texts | 15 (A1: 3, A2: 7, B1: 5), three of them without mistakes |
| Planted mistakes | 37 |
| Found and corrected properly | 35 |
| Missed | 1: «много … и цветы» (should be «цветов») |
| Wrong correction | 1: «к бабушка» → «бабушку» (should be «бабушке») |
| Correct text marked as a mistake | 1: «Я не видел этот фильм» → «этого фильма» (both are accepted) |
| Marks on the three correct texts | 0 |
| Failed requests | 0 of 15 |

Category labels are the weak part: about 6 of 36 marks got a doubtful category
(for example «дал мне книга» → «книгу» was labelled *jonli*, animate nouns;
«в Наманган» and «гордимся наши родители» went to *boshqa*, other). The
correction is right in those cases, but the explanation card shown to the
student is then the wrong one.

## Run 2: Gemini 3.5 Flash Lite (500 requests a day on the free tier)

Same 15 texts, same day, after Flash Lite was put first in the model list. All 15
answers came from Flash Lite (the `X-Model` response header).

| | Result |
|---|---|
| Found and corrected properly | 32 of 37 |
| Missed | 2: «цветы» after «много»; «из наш класс» |
| Wrong correction | 3: «мой друг» → «моя друга»; «понравилось этот город» → «этому городу»; «к бабушка» → «бабушку» |
| Correct text marked as a mistake | 0 |
| Marks on the three correct texts | 0 |
| Speed | 12 answers in 1–4 s; 3 took 19, 22 and 51 s while the model was busy |

Flash Lite is the only free model with enough daily requests for a class, and it is
weaker: three corrections were themselves wrong Russian. A student would be taught
a wrong form in those cases, so a teacher has to see real results before the pilot.

To do: sharper category descriptions in `AI_HINT`; a real teacher's check on
real texts.
