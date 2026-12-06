# Evaluation and acceptance tests

## 1. What must be measured

Do not report only overall accuracy. The harmful error is an unsuitable image being accepted and sent to the lesion classifier.

Report on the locked test set:

- four-class confusion matrix and per-class precision, recall, F1, support;
- macro F1 and balanced accuracy;
- `valid_lesion_photo` recall (valid-lesion false-rejection rate);
- invalid-image false-accept rate: fraction of `skin_no_visible_lesion`, `non_skin`, and `poor_quality` rows accepted as valid lesion;
- each invalid class’s false-accept rate separately;
- acceptance/rejection rate and `uncertain_retake` rate;
- calibrated confidence distribution and threshold used;
- bootstrap confidence intervals where feasible;
- inference latency and peak memory on target Android/iOS hardware.

## 2. Mandatory test slices

Generate metrics and a confusion matrix for every slice with sufficient support:

- action label;
- non-skin dominant content, especially watch/jewellery, electronics/earbuds, toy, wall/material, fabric, and other object;
- lighting; camera angle; distance; background;
- device family/platform;
- hair presence; voluntary skin-tone group;
- source type.

Do not calculate or present a subgroup score when the slice has too few independent groups; report `insufficient support` with its count instead.

## 3. Acceptance-test fixture suite

Create a small, immutable fixture folder that is never used for training or threshold selection. Include hand-reviewed examples of:

- a clear centred lesion expected to accept;
- hairy wrist with no focal lesion expected to reject as `skin_no_visible_lesion`;
- clean hand with no focal lesion expected to reject as `skin_no_visible_lesion`;
- watch, earbud, toy car, beige wall, fabric, and skin-coloured object expected as `non_skin`;
- blurry lesion, glare lesion, dark lesion, and off-centre lesion expected as `poor_quality`.

The CI test should assert the expected app action, class-order compatibility, model-manifest integrity, deterministic preprocessing tensor shape, and that rejected fixtures never invoke lesion inference.

## 4. Threshold selection protocol

1. Train model on train only.
2. On validation, choose the acceptance threshold that reduces invalid-image false accepts while retaining an agreed minimum valid-lesion recall.
3. Freeze architecture, preprocessing, weights, class map, and threshold.
4. Evaluate once on locked test. Do not retune from test failures.
5. If changes are made, create a new experiment/version and repeat the procedure.

Set the numeric acceptance goal with your supervisor after observing collection constraints. A suggested project reporting target is: minimize invalid false accepts first, then show the recall tradeoff clearly. Do not claim a target was achieved without its held-out counts and confidence intervals.

## 5. Comparison experiments

For the dissertation, compare these systems on the same locked fixture/test set:

| System | Purpose |
|---|---|
| Current heuristic gatekeeper | Baseline: colour/variance/edge thresholds in `src/ml/gatekeeper.ts` |
| Learned gatekeeper only | Measures semantic acceptance improvement |
| Learned gatekeeper + optional heuristic quality checks | Measures whether cheap checks improve/impair decisions |
| Optional preprocessing experiments | Baseline vs CLAHE/hair-removal/segmentation, trained and evaluated consistently |

Report errors honestly. A gatekeeper may lower object false accepts while falsely rejecting some valid lesion images; both outcomes matter.

## 6. Release criteria

Do not replace the app’s heuristic gatekeeper until all are true:

- schema, group-leakage, duplicate, and class-order checks pass;
- test fixtures produce required actions;
- the gatekeeper uses only local/offline assets;
- TFLite output agrees with reference Python output within declared numerical tolerance;
- test metrics and all requested slices are exported;
- rejected images demonstrably bypass lesion model inference;
- no medical/diagnostic claim is added to the UI.
