# Contributing to Hint Coach

Thank you for helping children in rural schools learn to code. Every kind of help counts: a teacher's check of a hint,
a Sesotho sentence, a bug found on an old phone, a new exercise, or a code fix.

Please read the [Code of Conduct](CODE_OF_CONDUCT.md) first. The short version: be kind, and keep children safe.

## The one rule that matters most: no learner data

Hint Coach is made for children. Never put any of this in an issue, pull request, screenshot, test file or commit:

- a child's name, age, school, photo, voice or handwriting
- a real CSV export that links a learner code to a person
- anything that could identify a child

Learner codes such as `L1` and `L2` are fine. If you find real learner data already in the repo, do not discuss it in public.
Tell the maintainers using the contact in [SECURITY.md](SECURITY.md).

## Ways to help

| You are | Good first steps |
|---|---|
| A teacher or facilitator | Read the hints in [`packs/`](packs/). Open a "Classroom feedback" issue when a hint is confusing, wrong, or too hard to read. |
| A Sesotho speaker, or a speaker of another African language | Fill in the sheet in [`docs/sesotho-translation-sheet.txt`](docs/sesotho-translation-sheet.txt) and open a "Translation" issue. You do not need to know how to code. |
| A tester | Try the app on a real phone or school laptop and open a "Bug report" issue. Old and cheap devices are the most useful. |
| An exercise author | Open an "Exercise idea" issue. Describe the mistake a child makes and the three hints that would help. |
| A developer | See "Developing" below. |

## Developing

You need Node 18 or newer. There is no build step and no dependency to install.

```
npm test                       # all the checks (one browser test is skipped if Chrome or Edge is not installed)
node scripts/fetch-model.js    # optional: the 491 MB helper model, only needed for the sentence exercises on a laptop
```

To try the app, serve the folder with any static web server and open it on `127.0.0.1` or `localhost`
(service workers and the model need that, and `file://` does not work). For example:

```
python3 -m http.server 8000    # then open http://127.0.0.1:8000
```

### Rules for the code

- **Plain JavaScript modules, no frameworks, no dependencies.** Keep the app small enough to read in an afternoon.
- **Nothing leaves the device.** No analytics, no web fonts, no CDNs, no network calls except fetching the app's own files.
- **Everything must work offline.** If you add a file that the app loads, add it to the file lists in [`js/offline.js`](js/offline.js).
- **When shipped files change, bump the cache name** in both [`sw.js`](sw.js) and [`js/offline.js`](js/offline.js) (for example `hint-coach-shell-v8` to `v9`), and in the README table. If you forget, laptops keep showing the old version.
- **Stay small.** The app must stay under 1 GB in total, and a phone should download only a few megabytes. Do not add large files without asking first.
- **Children first.** Touch targets of at least 48 px. Colour is never the only signal. Respect `prefers-reduced-motion`. Test at 320 px wide.
- **Hints are written for a grade 3 or 4 reader in a second language.** Short sentences. No jargon. One idea per hint.

### Changing the exercise packs or the engine

[`tests/pinned-hashes.js`](tests/pinned-hashes.js) pins `engine.js`, `eval/cases.json` and the files in `packs/`. This is on purpose, so no one changes
what a child is told by accident. When you change one of them:

1. Make the change and say clearly in the pull request what changed and why.
2. Run `sha256sum <file>` (or `CertUtil -hashfile <file> SHA256` on Windows) for each file you changed.
3. Put the new hash in `tests/pinned-hashes.js` in the same pull request.
4. If you changed a hint or prompt, the spoken clips are out of date. Say so in the pull request. A maintainer will run `node scripts/make-audio.js`.

All hints are drafts until a teacher has checked them. Please do not remove the DRAFT notes.

### Translations

Sesotho (and future languages) go through a filled-in sheet, not by editing JSON by hand. See the notes at the top of
[`scripts/apply-sesotho.js`](scripts/apply-sesotho.js). The script shows a preview and a change list first, and only a maintainer writes the real packs.

### The Android app

See [`android/README.md`](android/README.md). After changing the web app, run `node scripts/make-android-assets.js` before building.

## Pull requests

1. Fork the repo and make a branch.
2. Keep each pull request about one thing.
3. Run `npm test` and say what you tested on (browser, phone or laptop model, Android version).
4. Fill in the pull request template.

A maintainer will reply as soon as they can. This is a small team, so please be patient.

## Licences for what you contribute

- Code is under the [MIT licence](LICENSE).
- Exercise packs, hints and translations are under [CC BY 4.0](LICENSE-packs).
- The Thuso mascot artwork belongs to FunHouse Digital and is not open for contributions or changes. See [`NOTICE`](NOTICE).

By sending a contribution you agree that it can be shared under these licences.
