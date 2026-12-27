# Simulated students: test of the AI check (27 Dec 2026)

**These are not real students and this is not pilot data.** The 15 texts in
`tests/sim_students.json` were written by hand with mistakes typical of
Uzbek-speaking learners, so that we know in advance what the check should find.
Never quote these numbers as a study result.

Run against the live site (models `gemini-3.6-flash`, then two backups).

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

To do: sharper category descriptions in `AI_HINT`; a real teacher's check on
real texts.
