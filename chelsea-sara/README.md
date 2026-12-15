# Chelsea and Sara Hildén

[Visit the exhibition](https://iarca-chelsea.vercel.app/).

To run the complete exhibition locally, download `viewer.zip` and all 18 painting ZIPs from the [native preview release](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-native-2026-12-11). Check the downloads against `SHA256SUMS`, then extract all ZIPs into the same empty directory. From that directory run `python3 -m http.server 8000` and open http://localhost:8000 in a WebGL 2 browser. The six historical paintings resolve under `works/<id>/hd/` and the others under `tactum/<id>/`.

This directory in the repository also contains the viewer, framed models and illustrated reports. For a Git checkout, extract the painting ZIPs here. Each painting ZIP contains the metadata and the original PNG bytes for every level of the color and relief pyramids. The release manifest lists the dimensions, level and tile count per painting.

For the revised relief, extract the [December 13 update](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-relief-2026-12-13) over that installation. It includes the 18 revised framed models, registered height corrections and updated viewer. Stored colours and native height pyramids come from the December 11 release.

For the revised relief, extract the [December 13 update](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-full-surface-2026-12-13) over that installation. It includes the 18 revised framed models, registered height corrections and updated viewer. Stored colours and native height pyramids come from the December 11 release.
The public collection now includes 23 works. The five collection additions (DSC-7200, DSC-7203, DSC-7204, DSC-7206 and DSC-7207) open their native Tactum viewers on the Chelsea site. The walking tour contains 18 installed works.

## Guided tour and zoom

Select **Start the tour** to visit eight paintings in Chelsea, then ten in Sara Hildén. Select a painting to inspect it. **Back** returns to the same stop. **Finish** opens the Sara Hildén overview. You can walk freely throughout the visit.

For a local installation, use the viewer files from this branch. Put the 23 `.bin` files and 18 compressed `.glb` files from the [December 15 release](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-tour-2026-12-15) in a directory named `zoom` beside `index.html`. Keep the native datasets and original frames in place. The five standalone demos link to the online exhibition.

Each opening bundle contains compressed colour and relief tiles at every resolution. The reader decodes tiles in view, then refines them with the original PNGs. If the connection is slow, an already rendered painting becomes interactive while the rest of the bundle downloads. The compressed frames preserve the original vertex attributes, triangle winding and embedded textures.

With Playwright and Chrome installed, run `node tests/verifier-tour.cjs http://localhost:8000/` and `node tests/verifier-ouverture.cjs http://localhost:8000/` from this directory. The optional `--viewers` check requires the five standalone demos and their datasets on the same origin.
