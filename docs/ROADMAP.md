# Hint Coach roadmap

Goal: a world-class, open-source learning helper for children in rural African schools. It must work with no internet,
stay under 1 GB in total, run on the school's Windows laptops and on Android phones, and look and feel as good as the
best children's apps. English first, Sesotho as the test for other local languages.

Status words: **DONE** (built and pushed), **PARTLY** (started), **TODO** (not started), **HUMAN** (a person must do it, a bot cannot).

## 1. The original critique (week 1) and where each point stands

| # | Weakness found at the start | Status now |
|---|---|---|
| 1 | The 491 MB model is 94% of the pack but serves only 2 of 12 exercises. A keyword check already exists. No numbers show the model beats it. It costs about 1 GB of RAM. | PARTLY. Phones and any hosted copy now skip the model. Laptops still use it. **Decision still open:** measure model vs keyword check on the eval page and decide whether to keep it (see 3.2). |
| 2 | Almost no content: 12 exercises, one lesson sequence. No progression, mastery, "next exercise" or rewards. | TODO. Only the "Well done" star and Thuso cheering were added. |
| 3 | Wrong hardware: Windows-only `.cmd` launcher with a PowerShell bypass that antivirus dislikes; no phone path; desktop-only layout. | DONE for phones: installable web app, signed Android APK, mobile-first layout. PARTLY for laptops: the `.cmd` launcher is unchanged (see 3.3). |
| 4 | Did not look world class. | DONE. Brand colours, Fredoka and Nunito fonts, Thuso, chunky buttons, Kids-app feel. Sentence screen and `/eval` page still have the older look. |
| 5 | Language access unsolved: Sesotho empty, UI labels English even in Sesotho mode, no audio, no pictograms, no real i18n. | PARTLY. English audio done (236 clips, voice Ayanda) plus Listen buttons and device-voice fallback. Sesotho still empty. UI labels not translated. No pictograms. |
| 6 | Nothing is saved, so no evidence. The CSV now has timestamp, time on task and attempt number (item 5.1). No teacher view. | TODO. This is the main gap behind "prove it works". |
| 7 | Thin pedagogy: only a 3-step hint ladder. No worked examples, "show me", spaced revisits, or first-vs-tenth-attempt awareness. All hints are drafts never used with learners. | TODO. |
| 8 | Not open source in practice: private, no contributor files, no CI, no pack schema or authoring tool, pinned-hash test blocks edits, manual cache bumps. | MOSTLY DONE. Public repo, contributing guide, code of conduct, security policy, issue forms, PR template, Android and Pages workflows. Still TODO: a test workflow, a pack schema and authoring tool, automatic cache versioning. |
| 9 | Updates are expensive: re-copying about 500 MB by USB. | PARTLY. The Android app is 10 MB and the web copy 38 MB. The Windows USB pack is still about 530 MB (estimate) per update. |
| 10 | Smaller issues: four hard-coded screens, generic hints when a route mistake is not recognised, learner-code pattern `L` plus digits only, nothing tested on a real low-end device. | TODO, except real-device testing which is HUMAN (see 2.1). |

## 2. Next 2 to 4 weeks: prove it on real devices

| ID | Task | Who | Done when |
|---|---|---|---|
| 2.1 | Phone test: install `HintCoach.apk` on one cheap Android phone and run the 7-step checklist from the last release notes. | HUMAN | Written result with phone model and Android version; bugs filed with the bug form. |
| 2.2 | Laptop test on a real 4 GB Windows laptop: [lounge-laptop-test.md](testing/lounge-laptop-test.md). Also Edge, Windows 10 and real airplane mode (listed as untested in the README). | HUMAN | Filled in [lounge-laptop-results.txt](testing/lounge-laptop-results.txt). |
| 2.3 | Turn on GitHub Pages (Settings > Pages > Source: GitHub Actions), run "Publish web app", then point the website at it: one link to GitHub, one link to the working app. Delete the old copy on funhousedigital.com. | HUMAN, then bot | Pages URL opens and installs; README and repo website field updated. |
| 2.4 | Re-upload the social preview image. Add topics `edtech` and `sesotho`. Set the org avatar to Thuso. Turn on private vulnerability reporting. | HUMAN | Link previews show your image. |
| 2.5 | Add a GitHub Action that runs `npm test` on every push and pull request (Ubuntu runners have Chrome, so the browser rating test runs there too). | bot | Green check on pull requests. |
| 2.6 | Rename the default branch from `feat/build` to `main`, add version tags and a CHANGELOG. | HUMAN for the rename, bot for the rest | `main` is the default. |
| 2.7 | Run `npm test` on a PC with Chrome or Edge (the browser rating test is skipped in the sandbox). | HUMAN or 2.5 | Test output shows it ran. |
| 2.8 | Back up `hintcoach-release.jks` in two places and write down the certificate fingerprint. | HUMAN | Two copies exist. |

## 3. Decisions that change the plan

3.1 **Languages after Sesotho.** Which next (isiZulu, isiXhosa, Setswana, Afrikaans, others)? Check which have a Polly voice. Where none exists, a local speaker records the clips.
3.2 **Keep the 491 MB model?** Run `/eval` on the real laptop and compare model vs keyword check. If the model does not clearly win on the two sentence exercises, drop it. That frees about 500 MB for content and removes the memory risk.
3.3 **Windows distribution.** The launcher `Start Hint Coach.cmd` still triggers SmartScreen and antivirus warnings. If the model is dropped, laptops can use the same installed web app or the Android-style package and the `.cmd` file can go.
3.4 **Phones and the two sentence exercises.** The keyword check is weaker. Keep it, or hide those two exercises on phones?
3.5 **Google Play.** Needed only if you want a Play listing. The app targets Android 14 today. Play needs a newer target, which needs edge-to-edge layout work and testing on a real Android 15 or 16 phone.
3.6 **Thuso licence.** Currently all rights reserved. Revisit if you want other organisations to reuse the mascot.

## 4. Learning quality and content (the biggest gap)

| ID | Task | Who | Done when |
|---|---|---|---|
| 4.1 | Teacher review of every hint. Remove the DRAFT notes only after a teacher signs off. | HUMAN | Review log per pack. |
| 4.2 | Progression: a "next exercise" step, a finish screen per lesson, simple mastery per concept, a gentle reward system (stars, Thuso reactions). | bot, with design review | A learner can move through a lesson without the facilitator touching the dropdown. |
| 4.3 | New hint types: a worked example, a "show me" step before "ask your facilitator", and revisit of missed concepts. | bot, teacher review | Pack format documents each step. |
| 4.4 | More content: aim for hundreds of exercises across the lessons, each with a question, common mistakes and three hints. Use the Exercise idea issue form. | teachers + bots | Counts per grade published in the README. |
| 4.5 | DONE (route turn mistakes: turn_wrong_way, turn_wrong_place, turn_missing, turn_extra). More route misconceptions in the engine so fewer answers fall into "no match" and the generic hint. | bot | New cases in `eval/cases.json`; pinned hashes updated with a reason. |
| 4.6 | DONE (sentence screen and `/eval` restyled, shell cache v13, `tests/browser-screens.js`, before and after shots in `docs/previews/`). Restyle the sentence screen and the `/eval` page to match the new look. | bot | Screenshots at 360 px and 1366 px. |
| 4.7 | Pictures for the hint steps and the sort cards so pre-readers can use them. | design + bot | Cards show a picture and the word. |
| 4.8 | Pack schema (JSON Schema) and an authoring tool so a teacher can write an exercise without editing JSON. | bot | A pack that fails the schema is rejected in CI. |
| 4.9 | Make the learner code pattern configurable (`L1` only today). | bot | Documented setting. |

## 5. Evidence and the teacher view

| ID | Task | Who | Done when |
|---|---|---|---|
| 5.1 | DONE. Timestamp, time on task and attempt number are in the CSV. Free of names and free text. | bot | New columns documented in the README privacy table. |
| 5.2 | Optional local progress saved on the device with an explicit facilitator switch, plus a simple teacher report (which hints help, which exercises stall). | bot, privacy review | Off by default; clear button still works. |
| 5.3 | Run a small pilot with a class. Measure whether hints help (the Helpful / Not helpful ratings are already recorded). | HUMAN | One-page results. |
| 5.4 | Notes are lost if Android closes the app in the background. Add a facilitator-triggered autosave or a warning. | bot | Notes survive a backgrounded app (when the switch in 5.2 is on). |

## 6. Languages and voice

| ID | Task | Who | Done when |
|---|---|---|---|
| 6.1 | Sesotho hints: a Sesotho speaker fills the sheet [docs/sesotho-translation-sheet.txt](sesotho-translation-sheet.txt); a maintainer runs `scripts/apply-sesotho.js` (preview first). | HUMAN + bot | Sesotho fields filled and checked. |
| 6.2 | Sesotho voice: Polly has no Sesotho voice, so recordings by a Sesotho speaker, added to `audio/index.json` under `st`. | HUMAN | Listen plays Sesotho clips. |
| 6.3 | Translate the interface labels (buttons, "Stuck?" box, welcome text), which stay English even in Sesotho mode today. | bot after 6.1 | Language switch changes the whole screen. |
| 6.4 | Spoken messages for "Well done", errors and status lines, not only hints and questions. | bot | Listen on those too. |
| 6.5 | Optional auto-read of each new hint (a facilitator switch, off by default). | bot | Setting in the side panel. |
| 6.6 | Regenerate audio whenever a hint or question changes (`node scripts/make-audio.js`, it only pays for new text). Add a CI check that fails when a hint has no clip. | bot | CI check exists. |

## 7. Distribution, updates and size

| ID | Task | Who | Done when |
|---|---|---|---|
| 7.1 | Small update packs: an app-only pack (no model) so schools do not recopy 500 MB. | bot | Update pack under 50 MB. |
| 7.2 | Automatic cache versioning so no one has to edit `sw.js` and `js/offline.js` by hand. | bot | One source for the version. |
| 7.3 | A size budget check in CI: whole app under 1 GB, Android APK and web copy under agreed limits. | bot | CI fails when exceeded. |
| 7.4 | Google Play listing (only if 3.5 says yes). | HUMAN + bot | Listing live. |

## 8. Accessibility and quality gaps still open

- Never tested with a screen reader (TalkBack on Android, NVDA on Windows).
- No dyslexia-friendly option and no text size control.
- Only checked at 320, 360, 412 and 740×360 pixel widths in a desktop browser. Real phones and tablets are untested.
- The Java wrapper in `android/` has never run on a device. Share sheet, Downloads save and back-button behaviour are unverified.

## 9. What is done (for reference)

- Visual design in two passes: [css/app.css](../css/app.css), Fredoka and Nunito fonts, Thuso poses, icons, mobile first.
- Sort screen with drag and drop plus tap; predict screen with a live stage.
- Listen buttons, 503 spoken clips (Ayanda generative, South African English), device-voice fallback, audio saved for offline use.
- Installable web app with Thuso icons and a manifest; phones skip the model and its 29 MB runtime.
- Android app: [android/README.md](../android/README.md), signed `HintCoach.apk` built by a GitHub Action with your own key, no internet permission, share-sheet export.
- Web pack for any host and a GitHub Pages workflow (waiting for Pages to be switched on).
- Public repo with contributing guide, code of conduct, security policy, issue forms and a PR template.
- Hosted copies without the model fall back to the keyword check.

## 10. Rules for any bot working in this repo

1. Read [CONTRIBUTING.md](../CONTRIBUTING.md) first. Never put learner data, names, photos or real exports anywhere.
2. Do not change `engine.js`, `eval/cases.json` or `packs/*.json` without updating `tests/pinned-hashes.js` and saying why.
3. When shipped files change, bump the cache name in `sw.js` and `js/offline.js`, and in the README table.
4. Run `npm test` and report what was and was not tested. Say plainly when something was not tried on a real device.
5. Do not touch Thuso's pictures, the signing key, secrets or repository settings.
6. Write plain text with no em dashes.
