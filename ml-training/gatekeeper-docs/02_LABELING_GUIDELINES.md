# Labeling and annotation guidelines

## 1. Primary label decision tree

Apply this order to the prepared square crop, not the raw camera frame.

1. Is the file readable and a real image? If no, exclude it from the training dataset and record `exclude_reason`.
2. Is a real scene/object dominant rather than skin? Label `non_skin`.
3. Is there a visible, centred, focal lesion/spot and enough visual quality to assess it? Label `valid_lesion_photo`.
4. Is skin visible but there is no clear focal lesion in the guide? Label `skin_no_visible_lesion`.
5. Otherwise, if a lesion/skin scene is intended but is unusable due to capture failure, label `poor_quality`.

Priority rule for overlap: use `non_skin` when an object is the dominant subject; use `poor_quality` when the intended subject is skin/lesion but capture quality/framing makes it unusable. Record all applicable attribute flags even when only one primary label is chosen.

## 2. Precise label definitions

| Label | Include | Exclude |
|---|---|---|
| `valid_lesion_photo` | one focal spot/lesion, visible boundaries/appearance, centred, usable focus/exposure | close-up normal skin, multiple unframed lesions, lesion too small, heavy occlusion/glare |
| `skin_no_visible_lesion` | normal skin; hairy or hairless wrist/hand; a lesion outside crop; skin texture/veins/freckles without a selected focal target | an actual centred lesion, object-dominant scene, intentionally unusable capture |
| `non_skin` | watches, earbuds, toy cars, walls, clothes, objects, scenes, screens; a hand holding an object when object dominates | a skin/lesion photo merely with a small background object |
| `poor_quality` | blurred/dark/glared/occluded/too-far/off-guide/too-close/multi-lesion image intended as a lesion/skin capture | clear healthy skin; clear non-skin object photo |

## 3. Required annotation attributes

These attributes make future error analysis possible. They are not all required as model targets in v1.

- `contains_skin`: `yes`, `no`, `uncertain`.
- `lesion_visible`: `yes`, `no`, `uncertain`.
- `lesion_centered`: `yes`, `no`, `not_applicable`.
- `quality_status`: `usable`, `unusable`.
- `quality_issues`: semicolon-separated controlled values: `blur`, `underexposed`, `overexposed`, `glare`, `shadow`, `occluded`, `too_far`, `too_close`, `off_center`, `multiple_lesions`, `compression`, `lens_smudge`, `other`.
- `dominant_content`: controlled category such as `lesion`, `normal_skin`, `watch_jewellery`, `electronics`, `toy`, `wall_material`, `fabric`, `food_plant`, `animal`, `other_object`.
- `capture_*` metadata described in the CSV schema.

## 4. Bounding box (recommended)

For every `valid_lesion_photo`, annotate `lesion_bbox_x/y/w/h` as normalized values from 0 to 1 relative to the prepared square crop. The box should cover the visible focal lesion, not the entire body part. Set these columns blank for other labels.

This is not required for v1 classification training, but it enables a future lesion-centering/size quality rule and makes annotation review faster.

## 5. Annotation process

1. Annotator A labels every image independently using the decision tree.
2. At least 20% of images, all test images, and all uncertain examples receive a second independent annotation.
3. Keep both original labels in `annotations.csv`; never overwrite them.
4. A reviewer adjudicates disagreements and records a rationale in `gatekeeper_master.csv`.
5. Do not alter test labels after inspecting model predictions. If a label is objectively wrong, record a correction log and rerun the entire evaluation transparently.

## 6. Prohibited shortcuts

- Do not label by filename, folder, source, device, subject, skin tone, or background alone.
- Do not label `valid_lesion_photo` based on presumed cancer severity.
- Do not use generated/augmented versions as independently labelled originals.
- Do not assign a different label to near-duplicate frames of the same scene without an explicit capture-quality reason.
