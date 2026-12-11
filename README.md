# Drawing with Data

Draw with data. A dependency-free tool that resamples a silhouette
into marks, digits and lines at descending resolutions, so you can pick the
coarsest version that still reads.

- **Sources:** built-in shapes, text, an uploaded image, or a 3D model
  (`.stl`, `.glb`, `.obj`) with turn / tilt / roll and a movable light. Images can be traced
  by colour: the tool finds the main hues of a scan, chart or drawing, and the chosen ones
  become the shape, with gaps closed, specks cleared and an enclosed pocket optionally filled.
- **Tiles mode:** symbol ramps (rings, dots, crosses, bars, geometric tiles) and
  data glyphs: binary 0/1, digits 0–9, ASCII density, with an optional "ground"
  field of faint zeros. With no gutter and no rounding, touching tiles can be merged into
  one shape.
- **Lines mode:** contours, rings, spiral, parallel lines, line halftone (stepped
  bars), waveforms and relief.
  With a 3D model the lines can wrap the form: terrain contours, latitude rings
  (one or two poles), helices and slices, with hidden surfaces removed.
  Echo draws the outline, an inner border at a set wall depth, and measurement ticks between.
- **Anchors mode:** the outline reduced to its anchor points, drawn as points with labels,
  thin or dotted links, bars, key nodes (shortest tree, ring, path…), fragments or
  stepped tiles, with straight, arced, S-curve or wire connections.
- **Frames mode:** measurement windows placed over the shape. Each window shows it clean,
  as an outline, magnified, or drawn by any other mode; the rest of the shape can be clean,
  faint, hidden or itself drawn by a mode ("flip"). Windows can also hold a column histogram,
  carry labels (number, position, coverage), or be scattered along the edge. Drag windows to
  move and resize them.
- **Heat mode:** each region of the shape blurred into heat, drawn as a smooth ramp, colour
  bands, isolines or an outline, with a dot grid over it.
- **Slices mode:** the shape inflated into a dome (or a loaded 3D model) and sliced into a
  turned stack of dot grids, with negative, carved and assembled variations.
- **Tone:** depth from edge, distance field, coverage, image luminance, a pasted
  or CSV data series, gradients, or 3D slices / depth / shading.
- **Output:** stroke-free filled SVG paths that import cleanly into Figma and
  Illustrator. Settings are kept in the URL as a shareable recipe. The size test shows the
  drawing small and reversed.
- **Working in the tool:** the side panel runs in order: ① upload (a built-in shape, your own
  image or 3D model, or the scanned-chart and 3D-knot samples; you can also drop a file on the
  page), ② style, ③ a preset, then the settings; ④ is the resolution row under the drawing, where you
  pick a step and export. Presets show as thumbnails drawn from your shape; the status line names the
  one you're on and marks it edited once you change it. ⌘Z / ⇧⌘Z undo and redo any change,
  presets included. Settings groups fold: the ones that decide the look start open, fine-tuning
  starts folded (a count marks a folded group), and anchor layers that are off take one line.
- **Your presets and the recipe:** "save this" at the end of the presets keeps the current look
  under a name, per mode, in your browser (everything but the source, so it carries to any shape);
  an orange dot marks yours, and × on hover deletes one. Export → edit recipe (or R) shows every
  setting that differs from the defaults, one per line: edit it, or paste a recipe or a shared link,
  and apply. The size test at the foot of the drawing shows it 32, 20 and 12px tall, then reversed.
- **Shortcuts:** 1–6 switch style, ← → step the resolution, E opens export, ⌘S downloads the SVG,
  + − 0 zoom, R edits the recipe, \ hides the side panel, L hides the resolutions, D switches to a compact layout without the guidance, and ?
  lists them all. The side panel and layout choices are remembered in your browser. The ladder is captioned with
  what changes from step to step, and each panel names its value (cells across, blur, columns…).

### Embedding

A page that loads the tool in an iframe can hand it a source image:

```js
frame.contentWindow.postMessage({ type: 'dwd-source', kind: 'image', url }, origin);
```

## Structure

Plain static files with no build step, loaded as ordinary scripts so `index.html` also opens
straight from disk.

- `js/core/` holds what every drawing mode shares: sources and 3D models (`sources.js`), the
  tone field, data series and contour tracing (`field.js`), glyphs and filled-path helpers
  (`glyphs.js`), outline loops (`outline.js`), trace by colour (`trace.js`), and the recipe,
  stage, ladder and export (`app.js`).
- `js/modes/` holds one file per drawing mode. Each calls `registerMode(...)` from
  `js/core/registry.js` with how many panels to draw, how to draw one and what the ladder steps (`step`),
  lists its presets with `registerPresets(...)`, and appears in the
  mode switcher automatically. Modes ported from earlier studies (anchors, heat,
  slices) keep the study's drawing code unchanged inside a closure, with settings panels built
  by `schemaControls(...)`.

## Running locally

Open `index.html` directly, or serve the folder:

```bash
python3 -m http.server 8732
```

then visit <http://localhost:8732>.

## Deploying

Static site, no build step. On Vercel, import the repo with the framework preset
set to **Other** and leave the build and output settings empty.

## License

© 2026 GoInvo. All rights reserved — see [LICENSE](LICENSE).
