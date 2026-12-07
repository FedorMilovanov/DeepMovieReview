# The only indexable way in described itself in 25 characters (v1)

Status: fixed and verified on `arena/b6938c4d-deepmoviereview`.

## The defect

`/films` is the catalogue and the only indexable route into it. Its description:

```ts
description: "Разборы фильмов Caustics.",
```

25 characters. Measured against its siblings on the same build:

| Route | Description length |
| --- | --- |
| `/` | 152 |
| `/methodology` | 130 |
| `/films` | **25** |

A meta description is what a search result shows a reader who has not opened
the page yet. A reader deciding between two Caustics results learns nothing
from «Разборы фильмов Caustics.» — while the sibling pages, written in the same
commit era, all say what the site actually does.

## The fix

```ts
description:
  "Каталог разборов Caustics: что фильм утверждает и на чём это держится — сюжет, люди, отношения, форма и библейский синтез.",
```

122 characters, inside the 110–160 band the other pages use and inside the 160
limit two existing tests already enforce.

Deliberately not a list of films: the catalogue is empty pre-launch and will
grow, and a description naming one film would need rewriting on every addition
or would be false the day it empties. It describes the offer instead.

## Verification

New pin in `tests/regression.test.ts`: every indexable entry page declares a
description between 60 and 160 characters, and the root description still
composes from `SITE_NAME` rather than being hard-coded. Restoring the 25-character
string turns it red; restore is `cmp`-clean and green.

Rendered after the fix: `/films` description is 122 characters, one `h1`, one
`main`, zero images without `alt`, canonical resolves with the build origin
(`docs/123` context).

Gates: typecheck 0, lint 0/0 (269 files), style 74 CSS,
`npm test` 175/175 + 268/268, production build compiled.
