# CricDNA

A cricket coaching prototype for video-based technique analysis, professional-style comparison and practice planning. This repository contains the latest published prototype's application source, including browser-based pose estimation and upgraded bowling phase analysis.

## Run locally (Windows)

1. Install Git and Python 3, then clone the private repository:

   ```powershell
   git clone https://github.com/Thuntysaibalaji/CricDNA.git
   cd CricDNA
   py -m http.server 8000 --directory dist
   ```

2. Open http://localhost:8000 in Chrome or Edge. Use the local HTTP server, not a double-clicked HTML file. The pose model and WebAssembly files are served from the same origin.

On macOS/Linux, replace `py` with `python3`.

## Project structure

- `dist/index.html`, `style.css`, `app.js` — interface, navigation and application logic.
- `dist/pose-engine.js` — on-device MediaPipe pose estimation and movement measurements.
- `dist/bowling-lab.js` — bowling phase detection, angles, quality checks and action-specific coaching.
- `dist/lab.js` — analysis and practice lab logic.
- `dist/manifest.webmanifest`, `sw.js`, `install.js` — progressive web app support.
- `dist/assets/` — images and app icons.
- `dist/vendor/mediapipe/` — pinned MediaPipe Tasks Vision runtime and pose model. See the included attribution and license.

## Prototype limitations

Pose measurements are estimates from visible video landmarks. Phase labels and coaching are rule-based, not a validated cricket biomechanics assessment or a trained cricket action classifier. The prototype does not establish bowling legality, exact 3D joint angles, ball speed, or an independently validated professional player match. Poorly visible or ambiguous videos should be rejected or flagged rather than assigned invented results. The long-term goal is coaching for batting, pace and spin bowling, fielding, wicketkeeping, and all-rounders.

## Working together

Accept the GitHub collaborator invitation first, then clone the repository. Create a branch for each change, commit, push and open a pull request to merge into `main`.

```powershell
git pull origin main
git switch -c feature/my-change
# Edit and test the application
git add .
git commit -m "Describe the change"
git push -u origin feature/my-change
```

Do not commit private videos, credentials or local configuration. The private hosted ChatGPT Site is separate from this GitHub repository; changes made here do not automatically publish to that Site.
