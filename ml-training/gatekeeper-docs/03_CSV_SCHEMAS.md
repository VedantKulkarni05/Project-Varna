# CSV schemas

All CSV files are UTF-8, comma-delimited, have a header row, use ISO-8601 timestamps, and use an empty cell for unknown/withheld values. `image_id` is the immutable join key. Values marked required must be present before splitting/training.

## 1. `classes.csv`

This is the single source of truth for output order.

```csv
class_index,action_label,app_action,description
0,valid_lesion_photo,accept_for_lesion_model,Clear centred focal lesion photo suitable for lesion classifier
1,skin_no_visible_lesion,reject_no_lesion,Skin present but no visible centred focal lesion
2,non_skin,reject_non_skin,Object or scene is dominant rather than intended skin lesion
3,poor_quality,reject_retake,Intended skin or lesion image is unusable
```

## 2. `gatekeeper_master.csv` — canonical training manifest

One row per original capture selected for the dataset. This is the only file the preparation/split pipeline should use as input.

| Field | Required | Type / allowed values | Meaning |
|---|---:|---|---|
| `image_id` | yes | opaque string, unique | Immutable ID, e.g. UUID. |
| `raw_image_path` | yes | relative path | Original image under `raw/`; never absolute path. |
| `prepared_image_path` | generated | relative path | App-style prepared crop created after split. |
| `action_label` | yes | four values in `classes.csv` | Final adjudicated primary target. |
| `class_index` | generated | integer 0–3 | Derived by joining `classes.csv`; never hand-enter independently. |
| `include_in_model` | yes | `true`/`false` | `false` for excluded data; excluded rows never train/evaluate. |
| `exclude_reason` | conditional | controlled text | Required when `include_in_model=false`. |
| `group_id` | yes | opaque string | Same scene/object/lesion capture group; never split across partitions. |
| `subject_id` | conditional | opaque string | Same consenting person; blank for object-only images. |
| `session_id` | yes | opaque string | One capture session/date/place setup. |
| `source_type` | yes | `phone_camera`,`licensed_external`,`existing_dataset` | Provenance. Phone camera is preferred. |
| `source_license_or_consent_id` | yes | opaque string | Consent/version or licence reference. |
| `device_family` | yes | controlled free text | Anonymized phone model/family; no device serial. |
| `platform` | yes | `android`,`ios`,`other` | Capture platform. |
| `capture_timestamp` | optional | ISO-8601 | Use date/time only if privacy policy permits. |
| `capture_orientation` | yes | `portrait`,`landscape`,`square` | Original capture orientation. |
| `raw_width`,`raw_height` | yes | positive integers | Original pixels. |
| `contains_skin` | yes | `yes`,`no`,`uncertain` | Annotation attribute. |
| `lesion_visible` | yes | `yes`,`no`,`uncertain` | Annotation attribute, not diagnosis. |
| `lesion_centered` | yes | `yes`,`no`,`not_applicable` | Annotation attribute. |
| `quality_status` | yes | `usable`,`unusable` | Annotation attribute. |
| `quality_issues` | yes | semicolon controlled vocabulary | Empty only when usable/no issue. |
| `dominant_content` | yes | controlled vocabulary | Main subject family. |
| `lighting` | yes | `daylight_shade`,`indoor_warm`,`indoor_cool`,`low_light`,`backlit`,`flash_glare`,`mixed`,`unknown` | Actual capture setting. |
| `camera_angle` | yes | `perpendicular`,`mild_tilt`,`severe_tilt`,`unknown` | Relative to skin/object surface. |
| `distance_band` | yes | `close`,`normal`,`far`,`unknown` | Relative framing, not centimetres. |
| `background_type` | yes | `skin`,`clothing`,`bedding`,`wall_table`,`outdoor`,`mixed`,`unknown` | Visible background. |
| `hair_presence` | conditional | `none`,`light`,`dense`,`not_applicable`,`unknown` | Use only when skin is visible. |
| `skin_tone_group` | optional | voluntary approved category or `withheld` | Never infer from pixels. |
| `lesion_bbox_x/y/w/h` | recommended | decimal 0–1 or blank | Normalized box on prepared crop for valid lesion only. |
| `sha256` | generated | 64-char lowercase hex | Hash of immutable raw file. |
| `perceptual_hash` | generated | string | Used for duplicate audit. |
| `split` | generated | `train`,`val`,`test` | Assigned by grouped split only. |
| `final_labeler_id` | yes | opaque string | Reviewer/adjudicator identifier. |
| `label_version` | yes | e.g. `v1.0` | Labeling-rule version. |
| `notes` | optional | short text | No health details or personal information. |

## 3. `annotations.csv` — immutable annotation history

One row per annotation event, allowing disagreements to be measured.

```csv
annotation_id,image_id,annotator_id,annotation_timestamp,action_label,contains_skin,lesion_visible,lesion_centered,quality_status,quality_issues,dominant_content,confidence,needs_review,annotation_notes
ann_0001,img_0001,labeler_a,2026-10-31T12:00:00+05:30,skin_no_visible_lesion,yes,no,not_applicable,usable,,normal_skin,high,false,
```

`confidence` is the annotator’s `high`/`medium`/`low` confidence, not model confidence. `needs_review=true` for ambiguity.

## 4. `split_manifest.csv`

Generated once and versioned. It is the authoritative list used by loaders.

```csv
image_id,group_id,subject_id,session_id,action_label,split,prepared_image_path,sha256,label_version,split_seed,split_version
img_0001,grp_010,subj_02,sess_04,valid_lesion_photo,train,prepared/train/img_0001.jpg,<hash>,v1.0,42,v1.0
```

## 5. `duplicate_audit.csv`

Generated by preparation. It records exact or perceptually similar image pairs and resolution.

```csv
image_id_a,image_id_b,sha256_match,perceptual_distance,same_group,action_taken,reviewer_note
```

No image can appear in more than one split; near duplicates from the same subject/session/object scene must be assigned to one `group_id` or excluded.
