# Chelsea and Sara Hildén

[Visit the exhibition](https://iarca.vercel.app/).

To run the complete exhibition locally, download `viewer.zip` and all 18 painting ZIPs from the [native preview release](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-native-2026-12-11). Check the downloads against `SHA256SUMS`, then extract all ZIPs into the same empty directory. From that directory run `python3 -m http.server 8000` and open http://localhost:8000 in a WebGL 2 browser. The six historical paintings resolve under `works/<id>/hd/` and the others under `tactum/<id>/`.

This directory in the repository also contains the viewer, framed models and illustrated reports. For a Git checkout, extract the painting ZIPs here. Each painting ZIP contains the metadata and the original PNG bytes for every level of the color and relief pyramids. The release manifest lists the dimensions, level and tile count per painting.

For the revised relief, extract the [December 13 update](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-relief-2026-12-13) over that installation. It includes the 18 revised framed models, registered height corrections and updated viewer. Stored colours and native height pyramids come from the December 11 release.

For the revised relief, extract the [December 13 update](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-full-surface-2026-12-13) over that installation. It includes the 18 revised framed models, registered height corrections and updated viewer. Stored colours and native height pyramids come from the December 11 release.
The public collection now includes 23 works. The five collection additions (DSC-7200, DSC-7203, DSC-7204, DSC-7206 and DSC-7207) open their native Tactum viewers on the Chelsea site. The walking tour contains 18 installed works.

## Daylight and frames

The [Chelsea room](https://iarca.vercel.app/#chelsea) has a 6.86 m ceiling, a continuous east wall and an eight-pane skylight. The [Sara Hildén room](https://iarca.vercel.app/#sara) has a 6.35 m ceiling with two skylights, one in the middle and one above the pendant. Eight exposed beams cross each opening, 62 cm below the glass. Their shadows fall across the stone floor, where the sky reflection shifts as visitors move.

Both rooms and the Collection viewer display the 18 installed paintings with 6 mm matte black rails. The updated frame dimensions include a 2.5 mm clearance on each side of the canvas. The studio GLBs retain their original mouldings and paint geometry.

All five standalone Collection readers include the lighting correction. They share relief samples across tile boundaries and start with projected shadows off. Use **Grazing light** to inspect a ridge from the side. If restoring these viewers from the original December 14 archive, run `python3 zoom/viewer-lighting.py .` once against the unmodified scripts. The script checks all five hashes before writing.

With Playwright and Chrome installed, run `node tests/verifier-salles.cjs https://iarca.vercel.app/` to check mounts and navigation. Run `node tests/verifier-eclairage.cjs https://iarca.vercel.app/` to check the five lighting controls and tile joins.

## Guided tour and zoom

Select **Start the tour** to visit eight paintings in Chelsea, then ten in Sara Hildén. Select a painting to inspect it. **Back** returns to the same stop. **Finish** opens the Sara Hildén overview. You can walk freely throughout the visit.

For a local installation, use the viewer files from this branch. Put the 23 `.bin` files and 18 compressed `.glb` files from the [December 15 release](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-tour-2026-12-15) in a directory named `zoom` beside `index.html`. Keep the native datasets and original frames in place. The five standalone demos link to the online exhibition.

Each opening bundle contains compressed colour and relief tiles at every resolution. The reader decodes tiles in view, then refines them with the original PNGs. If the connection is slow, an already rendered painting becomes interactive while the rest of the bundle downloads. The compressed frames preserve the original vertex attributes, triangle winding and embedded textures.

With Playwright and Chrome installed, run `node tests/verifier-tour.cjs http://localhost:8000/` and `node tests/verifier-ouverture.cjs http://localhost:8000/` from this directory. The optional `--viewers` check requires the five standalone demos and their datasets on the same origin.

## Visitor controls and artwork records

The introduction explains walking and looking around. Select **Start the tour**, then use **Previous** and **Next** in either room. The painting title opens its details. **View in 3D** opens the surface viewer. **Back** returns to the same stop, and **Exit tour** keeps the current camera position. The **Help** button explains the controls for the current viewer and input device. The site remembers dismissed tips on that browser. If local storage is unavailable, it remembers them for the current page.

The [artwork records](artwork-records.json) are included in the browser build. They use the original asset IDs. The gallery displays verified titles where available. The source photographs, native relief data, model dimensions and internal filenames are unchanged.

- Ten works match images in [Costel Iarca’s shop](https://www.iarcagallery.com/shop). Their cards link to the corresponding listing. *Fisher Man* also appears in his [Graffiti portfolio](https://www.iarcagallery.com/copy-of-3d?pgid=l8250jxm-0a1af357-16b1-4726-9b4c-99cf279176a0). The artist describes his approach to raised lines in his [biography](https://www.iarcagallery.com/biography).
- The available records do not establish the paintings’ creation years or first publication dates. “Undated” means no verified creation date is available. “Added to collection” records the first documented inclusion in this two-room catalogue, on [December 11](https://github.com/julesrumeautennis-cmd/iarca-gallery/commit/9ce8138ed9ef3fe728013378f466457da47c4d75) or [December 14](https://github.com/julesrumeautennis-cmd/iarca-gallery/commit/98e08f09df0a34e8487bc752309c38bde102d639), 2026.
- Dimensions use width × height. Where a shop listing and the digital installation differ, the card shows the artist’s canvas dimensions separately from the model dimensions. Estimates remain labelled.

With Playwright and Chrome installed, run `node tests/verifier-guide.cjs https://iarca.vercel.app/` and `node tests/verifier-tour.cjs https://iarca.vercel.app/`. These cover all artwork cards, returning visitors, touch controls, keyboard access, the painting light, the complete tour and reverse travel between the rooms.

[Visitor research and artwork sources](visitor-notes.md)
