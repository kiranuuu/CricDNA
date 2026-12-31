# CricDNA | Cricket action analysis

**A browser-based virtual cricket coaching prototype using computer vision.**

CricDNA helps an athlete review sampled video frames, inspect projected joint angles and turn observations into a practice plan. The goal is to make technique review more accessible while keeping the limitations of single-camera pose estimation visible.

[Application source](CricDNA-main/dist/) · [Validation plan](docs/validation.md) · [Tests](tests/pose.test.cjs)

![CricDNA cricket visual](CricDNA-main/dist/assets/hero.png)

## What the prototype does

| Capability | Implementation |
|---|---|
| Pose estimation | MediaPipe Tasks Vision with a bundled pose landmarker model, running in the browser |
| Technique measurements | Projected elbow and knee angles, torso lean, normalized wrist and foot positions |
| Bowling phase review | Six heuristic phase candidates, with manual frame selection and angle overlays |
| Ball position review | Two manually selected positions give an image-plane direction, not measured speed |
| Training support | Rule-based coaching, practice planning and athlete progress interface |
| Quality controls | Rejects insufficient usable samples and clips with multiple detected people |

## Architecture

```mermaid
flowchart LR
 A[Local video] --> B[Sample video frames]
 B --> C[MediaPipe pose landmarks]
 C --> D[Confidence and visibility checks]
 D --> E[2D geometry and normalized features]
 E --> F[Phase candidates]
 F --> G[Manual review and coaching]
```

No external API key is required to run the bundled prototype. Video is decoded and processed by the browser's pose engine; do not commit private footage or credentials.

## Run locally

Prerequisites: Git, Python 3 and a modern Chromium-based browser.

```bash
git clone https://github.com/kiranuuu/CricDNA.git
cd CricDNA
python -m http.server 8000 --directory CricDNA-main/dist
```

Open [http://localhost:8000](http://localhost:8000). On Windows, use `py` if `python` is unavailable. Serve the app over HTTP rather than opening the HTML file directly.

For analysis, use a clear, steady clip containing one athlete, with the head, wrists and legs visible. Inspect the candidate phase frames and correct them manually when necessary.

## Engineering checks

Node.js 20 or newer is recommended. No npm dependencies are needed for the synthetic geometry and quality-control tests.

```bash
npm test
```

The tests exercise joint geometry, aspect-ratio correction, low-confidence landmarks, missing phase measurements, manual ball marks and rejection of insufficient samples. They are deterministic synthetic fixtures; they do not measure real-world pose-model accuracy. Additional geometric checks exercise translation, uniform scaling, mirrored left/right landmarks, aspect-ratio correction, pre/post-release boundaries and invalid manual phase selections.

## Repository layout

```text
CricDNA-main/
  dist/
    index.html          App entry point
    app.js              Workspace and application logic
    pose-engine.js      Pose inference and feature extraction
    bowling-lab.js      Phase review and measurement tools
    lab.js              Practice and analysis logic
    vendor/mediapipe/   Bundled model and runtime
docs/validation.md       Evaluation protocol
tests/pose.test.cjs      Regression tests
tests/pose-regression.cjs  Geometry invariance and phase-window checks
```

## Limits and next steps

- Measurements are image-plane estimates, not exact 3D biomechanics.
- Phase labels are heuristic candidates; actual foot contact and ball release need visual confirmation.
- This is not a validated bowling legality, injury-risk or ball-speed assessment.
- Planned evaluation: consented, coach-labeled clips, independent recordings, phase-timing error and measurement repeatability. See the [validation plan](docs/validation.md).

## Credits

This repository retains the existing CricDNA prototype and its [original project notes](CricDNA-main/README.md), which reference [Thuntysaibalaji/CricDNA](https://github.com/Thuntysaibalaji/CricDNA). The MediaPipe runtime and model attribution are included in [the bundled notice](CricDNA-main/dist/vendor/mediapipe/ATTRIBUTION.txt). Asset and code rights should be confirmed by the project contributors before redistribution under a new license.
