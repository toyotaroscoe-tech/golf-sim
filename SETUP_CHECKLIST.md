# Phase 0.5 Ultra 4K Golf Simulator — GitHub Pages App Store & Phone Setup Checklist

## 1. Exact Working Folder on Your PC
Your complete, working simulator lives inside:
`Mega Drive > Contractor work > Pats golf simulator project > Phone launch monitor > golfsim > golfsim > public > js`

### Required Files (9 Total)
Keep all 9 of these files together in the same folder when uploading to GitHub Pages:
1. `index.html`
2. `manifest.json`
3. `main.js`
4. `hud.js`
5. `physics.js`
6. `phone_tracker.js`
7. `scene.js`
8. `course.js`
9. `camera.js`

---

## 2. How to Add It to Your GitHub Pages App Store
1. Create a folder in your GitHub Pages repository named `golf-sim/` (or copy the contents of `public/js/` into that folder).
2. Upload all **9 files** listed above into `golf-sim/` (make sure `index.html` is at `golf-sim/index.html`, not nested inside a subfolder).
3. Add a card/link in your App Store hub pointing to `./golf-sim/index.html`.
4. Commit & push to GitHub. GitHub Pages automatically serves over **HTTPS**, which unlocks the phone camera (`getUserMedia`) on Android Chrome.

---

## 3. Running on Your Samsung Galaxy S24 FE + TV
1. **Mirror to TV:** Connect your S24 FE via **USB-C to HDMI** (lowest latency) or **Smart View** (wireless).
2. **Open & Install:** Open your GitHub Pages URL in **Google Chrome**, tap the **three dots (⋮) → Add to Home screen / Install app** to launch full-screen without browser bars.
3. **Ball & Tripod Setup:**
   * Place the phone on a low tripod **3–4 ft beside/slightly behind** the hitting mat aimed at the ball zone.
   * Keep lighting bright and steady (avoid flickering LEDs or shifting shadows inside the target ring).
   * Tap **Arm Camera**, wait ~1.5 seconds for `CALIBRATING…` to turn green (`ARMED · READY`), and swing!
   * Use **Ball: Foam (1.35x)** for indoor foam balls or **Ball: Real (1.0x)** into a hitting net.

---

## 4. Local PC Testing Command (Whenever Editing)
Open Command Prompt inside `Phone launch monitor\golfsim\golfsim` and run:
```bash
python -m http.server 8085 -d public
```
Then open `http://localhost:8085/js/` in Chrome.
