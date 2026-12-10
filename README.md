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
  thin or dotted links, bars, key nodes (shortest tree, ring, hub…), beams, fragments or
  stepped tiles, with straight, arced, S-curve or wire connections.
- **Frames mode:** measurement windows placed over the shape. Each window shows it clean,
  as an outline, magnified, or drawn by any other mode; the rest of the shape can be clean,
  faint, hidden or itself drawn by a mode ("flip"). Windows can also hold a column histogram,
  carry labels (number, position, coverage), or be scattered along the edge. Drag windows to
  move and resize them.
- **Heat mode:** each region of the shape blurred into heat, drawn as a smooth ramp, colour
  bands, isolines or an outline, with a dot grid over it.
- **Figure/ground mode:** the shape cut out of a container (circle, squircle, tiles, arcs, a
  letter…) as a knockout, xor, swap or inset, filled with a data texture.
- **Slices mode:** the shape inflated into a dome (or a loaded 3D model) and sliced into a
  turned stack of dot grids, with negative, carved and assembled variations.
- **Tone:** depth from edge, distance field, coverage, image luminance, a pasted
  or CSV data series, gradients, or 3D slices / depth / shading.
- **Output:** stroke-free filled SVG paths that import cleanly into Figma and
  Illustrator. Settings are kept in the URL as a shareable recipe. The size test shows the
  drawing small and reversed.
- **Working in the tool:** every mode has a row of presets under the mode switch; the chip
  stays lit while the settings match and shows as edited once you change them (click it to go
  back). ⌘Z / ⇧⌘Z undo and redo any change, presets included. Settings groups fold: the ones
  that decide the look start open, fine-tuning starts folded (a dot marks a folded group with
  edited settings), and anchor layers that are off take one line. The ladder is captioned with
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
  mode switcher automatically. Modes ported from earlier studies (anchors, heat, figure/ground,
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
