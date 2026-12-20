# A true quotation can support a false pairing

**The checker accepted ten of ten reversed replay results in a single sentence. Putting the same two claims in separate sentences caught all ten.** An agent could cite the right records and learn which attempt failed backwards.

Imagine a ledger that says A passed and B failed. The sentence “A failed and B passed” contains both labels and both identifiers. Checking that the right words occur somewhere in the cited records leaves open whether each label belongs to the named event.

## What reproduced

We ran the pinned Disco claims check (private source) on its archived fixture (private source). Its six calibration pages matched the expected refusals before the challenge ran. The [fixed design](design.md) creates a faithful entry and a reassigned one for each contrast. The citations stay the same. The [measurer](measure.py) tests the real claims functions. It does not run the whole play.

| Evidence and claim format | Pairs | Faithful accepted | False accepted |
|---|---:|---:|---:|
| One replay | 11 | 11 | 0 |
| Two replays in separate sentences | 10 | 10 | 0 |
| The same two replays in one sentence | 10 | 10 | 10 |
| One attempt on a row where all attempts agree | 27 | 27 | 0 |
| One attempt on a row where results differ | 9 | 9 | 9 |
| Two distinct diagnostic fields assigned to attempts | 6 | 6 | 6 |

A citations-only rule accepts both entries in all 73 pairs. Refusing everything loses every good entry. Looking up an exact (event, field, value) before rendering the claim separates all 73 pairs in this **restricted grammar**. That comparison changes the representation. It establishes no accuracy rate for arbitrary prose. See [the pair-level record](results.json).

**Correction after review.** The first parser treated text after the second separator as the whole diagnostic. Some rows carry an extra field. In two pairs that generated an invalid compound quotation and both versions were refused. Extracting the final field as specified changed the diagnostic row from four to six accepted crosses and removed both apparent false rejections. All other rows reproduced unchanged. The original design was left intact.

## What this can and cannot tell us

There are 51 source lines and three mixed-outcome tasks. Reusing them in templates makes the contrasts useful diagnostics but dependent observations. In particular, the ten joined contrasts reuse the same small replay pool. Do not report a typical error rate, a reliability estimate for natural summaries, an effect on users or evidence of changed model weights.

The next test is to hide checker decisions from independent reviewers, label naturally occurring summaries on a second archive, and randomize which summary a new actor sees. Check the downstream action against a separate executable oracle. [Passing a correction through two writers](../repair/README.md) goes further.

## Reproduce

Use a trusted Disco checkout containing the pinned sources. From the Genesis root run `python3 -B studies/meta/binding/measure.py /path/to/disco --verify`. The program pins the plan, two checkers and source lines before execution. Verification also compares the calibration hashes and decisions with the saved record after execution. It records only event identifiers, source line numbers and decisions. No original page, prompt or diagnostic text is required in the output.
