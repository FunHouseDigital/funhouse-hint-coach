# Listen voices

Listen plays a clip from `audio/` when one exists. The 503 English clips shipped in v0.3.0 use Amazon Polly voice **Ayanda** (South African English, en-ZA) on the **generative** engine, region us-east-1 (engine generative, voice Ayanda, region us-east-1). AWS describes generative as its most human and expressive engine. The earlier neural clips (v0.2.0 and before) are replaced.

## What AWS says (checked 2026-12-19)

| Question | Answer | Source |
|---|---|---|
| Is Ayanda generative? | Yes, English (South African) en-ZA, female. | [Generative voices](https://docs.aws.amazon.com/polly/latest/dg/generative-voices.html) |
| Which regions? | us-east-1, us-west-2, eu-central-1, eu-central-2, ap-northeast-1, ap-northeast-2, ap-southeast-1, ap-southeast-2, eu-west-2, ca-central-1, us-gov-west-1. Not af-south-1. The doc lists only some voices for eu-west-2, ca-central-1, eu-central-2 and GovCloud, and Ayanda is not in that short list, so use us-east-1 (the default here). | same page |
| SSML | `<prosody>` rate and volume only (no pitch), and only around whole sentences. `<phoneme>` and `<mark>` are partial. `<emphasis>` is not available. These scripts send plain text, so none of this matters today. | [Supported tags](https://docs.aws.amazon.com/polly/latest/dg/supportedtags.html), [prosody](https://docs.aws.amazon.com/polly/latest/dg/prosody-tag.html) |
| Size of one request | 3,000 billed characters. Our longest line is far below that. | [Quotas](https://docs.aws.amazon.com/polly/latest/dg/limits.html) |
| Price per million characters | Neural USD 16, generative USD 30 (us-east-1). | [Pricing](https://aws.amazon.com/polly/pricing/) |

Cost of all 503 clips (34,503 characters): generative about USD 1.04 (neural would be about USD 0.55). `--dry` prints this for you.

AWS notes that a model update can change how a generative voice sounds a little over time, and that it can very rarely cut or add a word at the end of a line.
Listen to the clips once after making them.

## Sesotho and isiXhosa

Amazon Polly has no Sesotho or isiXhosa voice, so those lines have no clip. In the app, Listen still shows. It plays a device voice for that language if the phone has one, and otherwise shows "There is no Sesotho voice on this laptop yet." Nothing breaks.

## 1. Listen to samples first

Six real sentences, each in Ayanda neural (A, the older voice) and Ayanda generative (B, the shipped voice). About 860 characters, about USD 0.02. Nothing in `audio/` changes.

```powershell
cd C:\Users\AyabulelaYokwana\Projects\funhouse-hint-coach
aws sso login --profile funhouse
$env:AWS_PROFILE = 'funhouse'
node scripts/make-audio-samples.js --dry   # optional: shows the sentences and cost
node scripts/make-audio-samples.js
```

Then open `C:\Users\AyabulelaYokwana\Projects\funhouse-hint-coach\voice-samples\index.html` in a browser. The folder `voice-samples/` is git-ignored.

## 2. Regenerate all the clips (Ayanda generative)

File names are a hash of voice, engine and text, so a new engine never reuses an old clip, and the 503 generative clips have their own names.
`audio/index.json` maps each text to its file and records the voice and engine. The app finds clips only through that map.

```powershell
cd C:\Users\AyabulelaYokwana\Projects\funhouse-hint-coach
aws sso login --profile funhouse
$env:AWS_PROFILE = 'funhouse'
node scripts/make-audio.js --dry                # generative Ayanda in us-east-1 is the default
node scripts/make-audio.js --prune
npm test
git add audio
git commit -m "Regenerate Listen clips with Ayanda generative"
```

Only English is made. Any hand-added Sesotho clips under `st` in `index.json` are kept. `--prune` deletes old clips that the new index no longer lists, so the app and USB pack do not carry both (git can restore them).

After that, bump the shell cache name (`sw.js`, `js/offline.js`, README table), rebuild the Android app and the web pack, and update the audio size text in the README and on the website, because the clips will be a different size.
