# Sent to Tilawa

Opened 17 Dec 2026 as https://github.com/yazinsai/tilawa/pull/81, with the owner's yes. The numbers there are newer (five reciters, engine 2.5.1) and the line saying doubled letters are skipped was taken out. Below is the draft as it was approved.

Pull request to yazinsai/tilawa, from the owner's GitHub account.

**Title:** core: hear a swapped consonant that is not in the makharij table (و/ف and attested words)

The v5 word verifier only reports a letter slip when the pair is in `MAKHARIJ_TABLE`. A swap outside it, like وَلَا read as فَلَا, passes in silence even though the model's `log_probs` separate the two clearly.

This adds a second question over the same `log_probs`, with no model change: the CTC forward log-probability of prev + word + next with one consonant replaced, minus the same for the word as written.

- A word-initial و or ف is always tried as the other (limit 5 nats).
- Any other consonant is tried only when the result is itself a word in the reference (limit 9 nats). Without that rule, good recitation draws false reports.
- Forms accepted by `isExactForm`, geminates, and letters of the isolated form are skipped.
- Cheap: a spelling cannot be likelier than 1, so most words stop after one pass.

Results with the v3 Lite model on 2.5.0, six studio reciters, words spliced between ayahs of the same reciter. Limits were set on eight surahs and checked on sixteen others:

| | reported |
|---|---|
| و/ف swapped | 98 of 144 |
| other consonant swapped (attested word) | 55 of 144 |
| same word spliced from another ayah (control) | 2 of 288 |
| untouched ayahs | 0 in 4,287 words |
| untouched words of the spliced ayahs | 5 in 8,798 words |

On 2.5.0 as released, the same kind of test reported 3 of 144 for و/ف and 3 of 48 for other letters (earlier clips, not the same ones).

Not tested: learners' voices, phone microphones. Slips that make no Quran word are only covered for و/ف. Related: #52.

Found while building Durus, a free Quran app for iPhone (durus.space).

Before opening it: put the check inside `packages/tilawa-core/src/runtime/word-verifier.ts` on their current main (it has moved since 2.5.0), add a test to `packages/sdk/test/word-verifier.test.ts`, and run their tests.
