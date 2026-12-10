# Iarca Gallery

Interactive exhibition with six works, 3D inspection, adjustable lighting and relief maps. Serve this folder over HTTP, for example with `python3 -m http.server 8000`. Open http://localhost:8000 in a WebGL 2 browser.

The browser loads gallery.js, bundled from gallery.source.js with Three.js and Spark. The works directory contains web editions of the framed models and reports.

## HD inspection

View in 3D loads the selected work’s Tactum D height/roughness and color tiles on demand. Keep the original PNG bytes intact. The gallery uses the GLB for the frame, reverse and loading fallback. Drag the lamp to relight the surface, then release to restore Tactum’s default light. Relief is simulated, not measured.

The deployed bundle is checked in. To rebuild locally, install three@0.187.0, @sparkjsdev/spark@2.4.0 and esbuild@0.28.2 with npm install --no-save and run node build.cjs. No build step is required to serve the static site.

Tactum Viewer by Jorge Cano, adapted for this exhibition. See tactum/NOTICE, tactum/LICENSE and tactum/THREE-LICENSE.
