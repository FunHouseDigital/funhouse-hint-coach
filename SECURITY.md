# Security and privacy policy

Hint Coach is used by children, so privacy and safety problems are taken seriously.

## What to report

Please report, in private:

- any way learner information could leave the device, be stored when it should not, or be seen by someone else
- any network call the app should not make (the app should only fetch its own files)
- a problem in `usb/Start Hint Coach.cmd`, the local server or the Android app that could harm the computer or phone
- a secret, key or personal detail that was committed by mistake
- a risk in the build files or the GitHub Actions workflows (for example a leaked signing key)

Ordinary bugs, unclear hints and feature ideas belong in a normal [issue](https://github.com/FunHouseDigital/funhouse-hint-coach/issues/new/choose).

## How to report

**Do not open a public issue.** Instead, write to **operations@funhousedigital.com** with the subject `Hint Coach security`.
Include what you found, how to reproduce it, and which version or commit you used. If you can, do not include real learner data.

If GitHub's private "Report a vulnerability" button is shown on the repository's Security tab, you may use that too.

## What to expect

We will read every report and answer as soon as we can. This is a small team, so we cannot promise exact times.
We will tell you when it is fixed, and we will credit you if you want to be named.

## Which versions are covered

Only the latest code on the default branch, and the most recent Android build from the
[Android APK workflow](https://github.com/FunHouseDigital/funhouse-hint-coach/actions/workflows/android.yml).

## How the app protects learners

- No account, no analytics, no web fonts, no CDNs. The app fetches only its own files.
- Learner notes live in memory only and are gone when the tab or app closes, unless a facilitator exports them.
- Learner codes are anonymous (`L1`, `L2`). Names are refused.
- The Android app has no internet permission at all.

See the "Privacy design" section of the [README](README.md) for the full list.
