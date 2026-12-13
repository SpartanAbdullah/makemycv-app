# Import parser: phantom roles (2026-12-13)

Status: built on branch `parser-phantom-roles`. Not merged at the time of writing.

## The fault

A role with six bullets was imported as three roles. Two causes, both in
`parseExperienceBlock()` (`lib/importers/textParser.ts`):

1. Once a role had any bullet, every following line under 80 characters with no full stop opened a
   new role unless it started with a verb on a fixed list. mammoth drops Word's list markers, so in
   every Word file the bullets are plain lines; "Made", "Kept", "Moved", "Answered" were not on the list.
2. Any date token made a line a dated header. A year inside a sentence ("Moved to the priority desk
   in 2022") counted: the words before the year became the employer and the year the start date.

## The rule now

A line opens a role only on positive evidence.

| Line | Opens a role when |
|---|---|
| Two or more parts ("Role \| Company", "Role - Company") | no part reads as a sentence and the line does not open like one |
| Has a date | the date is a role's date (`hasRoleDates`): a range, or one date beside a title. Never when the words around it open like a sentence |
| One part, after bullets that all carried a marker | as before (short, no full stop), unless it opens like a sentence |
| One part, after bullets with no marker | it reads as a title (`readsAsTitle`), or a line of dates alone is one of the next two lines |

A sentence (`readsAsSentence`) is never stored as the employer, the title or the location; it is a
bullet. A sentence is a line that opens with a verb or a sentence opener followed by a lower-case
word or a number, or a line of six words or more that is mostly lower case. Lines with no Latin
letters keep the old rules (the tests read capital letters).

## The corpus

`__fixtures__/phantom-roles/` holds six made-up CVs as extracted text;
`scripts/phantom-roles.test.cjs` (`npm run test:phantom-roles`) states the roles each must give and
then runs seven "header shapes" where the next role must still open. A real Word file with a list is
`__fixtures__/import/word-list-bullets.docx` (`npm run test:import`).

On main's parser of 13 Dec the corpus failed 38 of 60 checks. Only the glyph-bulleted file passed.

## Before changing the parser again

```bash
npx tsc -p tsconfig.test.json
DUMP=1 node scripts/parser-fixtures.test.cjs > before.txt
# make the change, compile again
DUMP=1 node scripts/parser-fixtures.test.cjs > after.txt
diff before.txt after.txt
```

For this change the diff was empty, and the dump of `test:import` differed only in generated ids.

## Still not handled

- Bullets typed in Title Case with no marker ("Preparation Of Method Statements") read as titles.
- A year inside an employer's name ("Expo 2020 Dubai") is read as a date.
- "Role, Company, City" joined by commas stays one title.
- A label line ("Responsibilities:") is kept as a bullet.
- A lower-case title of five words or more with no dates under it ("assistant manager customer
  service department") is read as a bullet of the role above.
- The education and projects blocks have their own header rules and were not changed.
