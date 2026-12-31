# Validation plan

## Intended use
Support an athlete or coach in reviewing their own footage, not automated selection, diagnosis or legality decisions. The prototype estimates pose and derives projected geometry; it has not been validated against a motion-capture ground truth.

## Data collection
Collect short single-delivery clips only with permission. Keep raw videos outside git. Assign pseudonymous clip IDs and collect recording FPS, camera view, lighting, dominant arm and whether feet, wrists and head are visible. Split development and evaluation by athlete, not by randomly splitting neighboring frames of the same delivery.

## Annotation schema
Have two reviewers independently label the most defensible visible frame for gather, load, lead-arm lift, front-foot contact, release and follow-through. Record a range or “not observable” when uncertain rather than forcing a timestamp. Record projected angles at marked visible landmarks, with the camera view noted. Resolve label disagreements without using the model's predicted frame as a reference.

## Evaluation
| Metric | Definition |
|---|---|
| Phase candidate absolute error | Absolute time difference in seconds between a usable candidate and manually annotated phase |
| Coverage | Fraction of observable labeled phases for which a candidate is produced |
| Missingness | Fraction of frames where the required landmarks fail visibility or presence checks |
| Angle error | Absolute difference in projected degrees against independently marked landmarks from the same view |
| Repeatability | Within-athlete variation for repeated clips with equivalent setup |
| False confident predictions | Candidate shown despite the annotator marking an event not observable |

Report sample counts, median and spread, per camera view and arm. Include failure examples and abstention rates. Never publish fabricated accuracy or generalize from synthetic fixtures.

## Reliability gates
- Do not substitute a zero for missing or degenerate geometry.
- Preserve the distinction between a model-derived candidate and a manually selected frame.
- Avoid interpreting a projected angle as a true three-dimensional measurement.
- Re-run deterministic tests after geometry or phase-selection changes.
- Before testing on real people, obtain consent and define retention and deletion rules.

## Current validation status
Synthetic regression fixtures are included. Real-match footage evaluation, coach annotation and independent benchmarking remain future work.
