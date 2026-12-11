# Character Identity Specification

The user's uploaded artwork is the **single source of truth** for the character.
The pipeline never regenerates the cat from scratch — it slices the provided
sheets into transparent frames, so identity, markings and outfit are preserved
pixel-for-pixel.

## Visual identity

| Attribute | Description |
| --- | --- |
| Species / style | Cat, chibi watercolour-ink illustration |
| Fur | Warm brown tabby; dark brown striped tail and back; soft shading |
| Face | Cream muzzle and chest; tiny pink nose; closed happy eyes in several poses |
| Eyes | Very large, amber/golden irises with dark pupils and white highlights |
| Ears | Rounded, pink inner ear |
| Paws | White "mitten" front paws; white hind feet |
| Outfit | Burgundy/maroon knitted sweater-cape with cream knitted bow and a gold bell on the chest |
| Tail | Thick, striped, expressive (upright, curled, tucked per mood) |
| Props (per animation) | Hand (petting), hearts, rain cloud, tears, exclamation marks, stars, yarn/play poses, food & water bowls, blanket (knead), scratching post, wooden box (climb), window + mug (window gazing) |

## Reference material

Three sprite sheets (in `assets/cat/references/`):

1. `qwen_image_1796412143508.png` — emotions & events:
   PET, LOVE, SURPRISE, ANGRY, SAD, DRAG, FALL, WINDOW (4 frames each)
2. `tsk_a902cb23c31e9257_...png` — core locomotion & rest:
   IDLE, WALK, RUN, SIT, SLEEP (curled), JUMP, PLAY, STRETCH
3. `qwen_image_1796412142243.png` — activities:
   GROOM, EAT, DRINK, KNEAD, SCRATCH, CLIMB, SNEAK, POUNCE

## Consistency rules (enforced by the pipeline)

- All 96 frames come from the same three sheets — no cross-generation drift.
- Frames are cut on a uniform per-animation canvas, **bottom-centred** so the
  ground line stays stable while playing.
- Transparent alpha via background flood-fill from the crop borders (cream
  interiors — bow, muzzle, mug — are preserved because they are not
  border-connected), plus a 1px feather to de-jaggy the edges.
- Row labels ("PET", "WALK"…) are removed by baseline-aligned glyph detection;
  clouds, hearts, exclamation marks, drops, motion lines and steam are explicitly
  preserved by shape/tone tests.
- Manifest (`assets/cat/manifest.json`) records per-animation frame size, count,
  fps and loop flags — the runtime never guesses.

## Animation → engine state mapping

| Engine state | Clip(s) |
| --- | --- |
| IDLE | idle, sit |
| WALKING | walk, sneak |
| RUNNING | run |
| SITTING | sit, knead |
| SLEEPING | sleep |
| PLAYING | play, pounce, scratch |
| GROOMING | groom |
| FOLLOWING_CURSOR | walk, run |
| BEING_PETTED | petting |
| SURPRISED | surprise |
| JUMPING | jump |
| STRETCHING | stretch |
| EATING / DRINKING | eat / drink |
| SCRATCHING / KNEADING / SNEAKING / POUNCING | scratch / knead / sneak / pounce |
| DRAGGED / FALLING | drag / fall |
| LOVED / SAD | love / sad |
| WINDOW_GAZING | window |
