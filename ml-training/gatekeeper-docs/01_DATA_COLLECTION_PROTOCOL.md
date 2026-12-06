# Data collection protocol

## 1. Collection principle

Collect **real phone-camera captures**, because the deployment problem is real phone-camera variation. Existing dermoscopy images may supplement `valid_lesion_photo`, but must not be the main gatekeeper dataset and must be recorded as a different source.

Capture raw files first. Do not edit, beautify, apply filters, remove hair, or apply CLAHE before annotation. The preparation pipeline will create a reproducible app-style square crop later.

## 2. Required image categories

### A. `valid_lesion_photo`

Collect visible focal lesions/spots, including benign-looking lesions. One lesion should be inside the guide and occupy roughly 10–70% of the square crop; retain contextual skin around it. Capture variation in lesion colour, size, body region, skin tone, hair, and camera.

Do not require pathology labels for this gatekeeper class. Do not include lesions where a subject has not consented to research use.

### B. `skin_no_visible_lesion`

Collect normal-looking skin that should not be sent to the lesion classifier:

- clean-shaven and hairy wrists/forearms;
- palms, backs of hands, fingers, arms, legs, torso areas where consented;
- light through dark skin tones;
- dry skin, freckles, veins, scars, tattoos, moles outside the guide, lotion/shine;
- skin at close and far distances where no focal lesion is framed.

This class is essential. It teaches “skin” is not sufficient evidence of a lesion.

### C. `non_skin`

Use both ordinary and deliberately difficult negatives:

- watches, watch straps, rings, bracelets, earbuds/headphones, glasses;
- toy cars, toys, keyboards, phones, screens, cables, remote controls;
- walls, wood, tiles, carpet, fabric, paper, leather, furniture;
- food, fruit, plants, pets, outdoor scenes, hands holding objects;
- skin-coloured objects, beige/peach walls, brown leather/wood, patterned materials;
- close-ups and distant shots, because colour/texture heuristics can be fooled at either scale.

Use images you own or have permission/licence to use. Do not download arbitrary copyrighted or personal images without recording licence/provenance.

### D. `poor_quality`

Collect real failures, ideally with a lesion/skin scene so this class does not become merely “black image” detection:

- motion or focus blur;
- underexposure, overexposure, backlighting, hard flash glare, uneven shadows;
- heavy JPEG/compression artefacts; wet/oily glare; lens smudge;
- lesion too small, partially cut off, outside the guide, or multiple lesions;
- finger/hair/clothing/object occluding the lesion;
- extreme tilted angle/perspective; very close macro or far-away image.

Do not label a clear, well-framed healthy wrist as poor quality; it is `skin_no_visible_lesion`.

## 3. Variation matrix

For every semantic category, intentionally cover the following. Record each item as metadata, not merely in a notebook note.

| Dimension | Minimum values to collect |
|---|---|
| Lighting | daylight shade, indoor warm, indoor cool, low light, backlit, flash/glare |
| Angle | near perpendicular, mild left/right tilt, mild up/down tilt, severe tilt (`poor_quality`) |
| Distance | close/usable, normal guided distance, too far (`poor_quality` when lesion cannot be assessed) |
| Background | mostly skin, clothing, bedding, table/wall, outdoor; do not make background a shortcut for labels |
| Capture device | at least several Android/iPhone models where possible; record anonymized device family/model |
| Skin appearance | diverse Fitzpatrick/self-described grouping if voluntarily provided; hairy and clean-shaven; avoid using automated colour estimates as ground truth |
| Framing | centred lesion, off-centre lesion, no lesion, multi-lesion, object-dominant |

## 4. Practical collection targets

For an initial final-year-project baseline, target at least **300 independently captured image groups per action class** after quality review; 500+ per class is materially better. An image group means one subject/object/session scene, not ten near-identical burst frames.

Within each class, avoid a single person, location, device, or object dominating. For `non_skin`, collect at least 30 independently captured groups for each high-risk failure family: watches/jewellery, earbuds/electronics, toys, walls/materials, and other household objects. These are coverage targets, not a claim that they prove clinical performance.

Keep at least 20% of groups for final test and another 15–20% for validation; see the split document. Collection must continue until every required class/slice has test examples.

## 5. Privacy and consent

- Obtain explicit consent for all participant skin images; record consent version/id, not names.
- Avoid faces, identifying jewellery, addresses, full documents, screens, and EXIF GPS data. Crop/remove or exclude them before export.
- Use randomized `subject_id`, `session_id`, and `image_id`; keep the identity mapping outside the ML repository.
- Store raw images in restricted storage. Commit only code/schemas and, if permitted, a de-identified prepared dataset.
- Record source/licence for every non-skin image.

## 6. Directory layout

```text
gatekeeper-data/                         # normally not committed
├── raw/                                 # immutable originals; restricted
│   └── <image_id>.jpg
├── metadata/
│   ├── gatekeeper_master.csv
│   ├── annotations.csv
│   └── classes.csv
├── prepared/                            # generated; exact app-style crop
│   ├── train/<image_id>.jpg
│   ├── val/<image_id>.jpg
│   └── test/<image_id>.jpg
├── manifests/
│   ├── split_manifest.csv
│   └── duplicate_audit.csv
└── reports/
```

Use an opaque UUID-like `image_id`, lower-case `.jpg`, and never encode diagnosis or personal information in the filename.
