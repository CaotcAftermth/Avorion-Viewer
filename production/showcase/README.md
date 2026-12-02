# Avorion Viewer launch showcase

A silent, 30-second film in six scenes. The master is 3840 × 2160 at 60 fps. The distribution copy is 1920 × 1080, and the size-targeted Discord copy is 1280 × 720. All use H.264 MP4 and 16:9 framing.

[4K master](out/launch/Avorion-Viewer-4K.mp4) · [1080p distribution](out/launch/Avorion-Viewer-1080p.mp4) · [Discord MP4](out/launch/Avorion-Viewer-Discord.mp4) · [Scene previews](out/launch/scene-previews/) · [Contact sheet](out/launch/scene-previews/contact-sheet.jpg) · [Stream verification](out/launch/verification.json)

## Render

From the repository root, with Node 22 or newer:

```powershell
cd production/showcase
npm ci
npm run render -- --config launch.json
```

On Windows the capture uses Microsoft Edge. On other platforms install Playwright Chromium with `npx playwright install chromium`. Set `SHOWCASE_BROWSER` for the capture channel and `REMOTION_BROWSER_EXECUTABLE` for the browser used to composite. FFmpeg and ffprobe are installed inside this project. A WebGL2-capable render machine and an Avorion block texture folder are required for fresh captures.

```powershell
$env:AVORION_TEXTURE_DIR = 'D:\Games\Avorion\data\textures\blocks'
npm run sample
npm run preview -- --scene customize
npm run studio
```

The sample encodes 12 clean spacecraft frames and 12 editor frames at production resolution. Each scene is also registered in Studio. The full render writes the three release files, six independently playable scene previews and a verification report under `out/<config-name>/`. The `--compose-only` option on the render and preview commands reuses previously captured pictures. The preview command renders a 720p scene. The complete film takes 1,800 output frames.

## Change the build

1. Copy `launch.json` to a named configuration. Paths are relative to this production directory. Point `ship` and `turret` at actual XML files and set their display names. Set the texture path locally or through the environment.
2. Set the paint source and target as eight-digit Avorion ARGB values. Choose an exposed turret socket with enough clearance. The capture records its selected socket ID in `capture.json`. Set `turretSocket` to override the camera-facing default.
3. Supply a component XML in `component.file`, or use `component.extract` to select a real XML plan within the hero build. The shipped configuration uses the 29-block base from Tachi’s first embedded turret as a removable mounting collar. The capture assigns its underside as the attachment point. Set `component.blockId` to mount it on a particular receiving block. Check both detail shots whenever the ship changes.
4. Edit each camera key as `[normalizedTime, yawRadians, pitchRadians, zoomMultiplier]`. The multiplier is relative to native fit-to-model framing. The existing camera evaluator interpolates the keys with smooth easing. The inspector samples a visible block close to the center of the final Explore shot.
5. Adjust `scenes[].seconds`, copy, branding, emblem path, URL and `discordBytes`. Timing is rounded to whole 60 fps frames. Use the same model in the export screenshot, Sketchfab page and Workshop item. Update the three reference stills and `workshop.views` when changing this example. The two included Workshop views were captured from the real embedded player and can be composed offline. Omit the views to attempt a new public-page capture.
6. Run `npm run render -- --config your-build.json`. Review the six preview clips at phone size, particularly the attachment point, the dimension label and the URL.

The cache lives under `public/<config-name>/`. The capture records frames individually and resumes partial moving sequences. Changing source assets, capture code, texture inventory or camera inputs archives the previous cache under `.cache/`. A copy-only edit can reuse the existing images. The default Studio composition reads `launch.json`; pass custom configuration and folder as Remotion input props when opening a different cached production.

## Production design

| Time | Source and action | On-screen line |
| --- | --- | --- |
| 0–4 s | Fully textured Tachi, native shaded render, eased pullback and a restrained change in directional light | Your creations, beyond the game. |
| 4–9 s | Actual editor at the matching angle. Orbit, zoom, inspect surface lighting and select a real hull block | Every angle. Every detail. |
| 9–14 s | Actual Paint Mode, orange and teal states, side turret socket before and after mining laser placement, upper mounting collar before and after placement | Make it your own. |
| 14–19 s | Shaded assembled build, moving turntable with the actual GIF goal, then a native right orthographic blueprint with dimensions | From builds to blueprints. |
| 19–25 s | Real turret OBJ export, published Sketchfab model and two camera angles captured in its Steam Workshop embed | Let others explore your creations. |
| 25–30 s | Official application emblem, two-tone wordmark, tagline, browser availability and launch URL held on dark navy | AVORION VIEWER · Your creations, beyond the game. · Free. Browser-based. No installation. · Available now. |

## Implementation and provenance

- `stage.js` imports the app’s XML, lighting, camera, paint, turret mounting, component mounting and image-export modules. Ship frames use the production image exporter, explicit shader timestamps and local textures. The clean turntable is sampled at the master frame rate. The real GIF exporter has a 30 fps ceiling.
- `server.mjs` serves the existing viewer on loopback and exposes only the configured texture filenames to the capture. `capture.mjs` adds a reference to the running editor in the automation session’s response for `app.js`. The files served to ordinary application users are the repository originals. All browser state for capture is temporary.
- The launch cut uses two captured views from the public Workshop item. The full browser recording contained abrupt camera changes during the drag. Holding the two clear angles keeps the model legible. For new builds, `workshop.mjs` can capture a real drag and zoom in Steam’s Sketchfab iframe. If the service cannot present the model, the composition uses the configured Workshop screenshot. Completed captures can be reused offline.
- `composition.jsx` owns typography, shot timing and transitions. `produce.mjs` bundles the composition, renders the master, derives the distribution copies, and checks the video streams, dimensions, rate, frame counts and Discord byte target. Output frames and media tools stay outside the application bundle.
- Tachi and Mining Laser Turret (Small) are the manual’s author-provided examples by CaotcAftermth. The product supplies the logo, palette and wordmark treatment. Local game textures are read for the render. The deliverables contain no music.

[Tachi on Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=2561048163) · [Mining Laser on Steam Workshop](https://steamcommunity.com/sharedfiles/filedetails/?id=2849905413) · [Sketchfab model](https://sketchfab.com/models/3a57eea11aa943cdb88ec94da7f26336) · [Application sharing guide](../../docs/site/content/sketchfab-workshop.md)
