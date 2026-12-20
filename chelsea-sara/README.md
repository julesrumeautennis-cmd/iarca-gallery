# Iarca Gallery

[Visit the gallery](https://iarca.vercel.app/) or [go straight to Sara Hildén](https://iarca.vercel.app/#sara).

The Collection contains 33 paintings. Choose a painting for a full-screen photograph, a confirmed canvas size in inches when available, and a link to the artist’s listing when identified. [Artwork sources](artwork-provenance.md) explains each match. Open [Ballerina](https://iarca.vercel.app/#artwork/DSC-7208/photo), [Extra Dimensions](https://iarca.vercel.app/#artwork/DSC-7216/photo), [Imaginative Sympathy](https://iarca.vercel.app/#artwork/DSC-7230/photo), [Giving Advice](https://iarca.vercel.app/#artwork/DSC-7233/photo) or [Turning Point](https://iarca.vercel.app/#artwork/DSC-7234/photo) directly.

The latest additions are [Walking Through](https://iarca.vercel.app/#artwork/DSC-7244/3d), [Expands Horizons](https://iarca.vercel.app/#artwork/DSC-7245/3d), [Heritage 35600](https://iarca.vercel.app/#artwork/DSC-7247/3d), [World Of Dreams](https://iarca.vercel.app/#artwork/DSC-7248/3d) and [Kind Of Laughter](https://iarca.vercel.app/#artwork/DSC-7250/3d).

**View in 3D** opens the same viewer from a room or the Collection. **Details** moves toward a selected passage and turns the view to show raised paint. **Stop** interrupts the movement. **Next detail** visits the second passage. **Tilt** turns the painting to an oblique view and lets you drag to change the angle even while zoomed in. Press it again to return to a straight view. **Full view** fits the entire frame on screen. Visitors who prefer reduced motion go straight to each view.

Choose **Start the tour** for eight paintings in Chelsea followed by thirteen in Sara Hildén. Use **Previous** and **Next** to travel in either direction. **Back** restores the current stop. **Exit tour** leaves you free to walk. **Help** explains the controls.

## Architecture and surface

The [Chelsea room](https://iarca.vercel.app/#chelsea) has a 6.86 m ceiling, a continuous east wall and an eight-pane skylight. The [Sara Hildén room](https://iarca.vercel.app/#sara) has a 6.35 m ceiling with two skylights, one in the middle and one above the pendant. Eight exposed beams cross each opening, 62 cm below the glass. Their shadows fall across the stone floor, where the sky reflection shifts as visitors move.

The 21 room models have slim black frames. The original studio files stay separate. The [surface review](relief-review/2026-12-16/Review.md) covers the 23 reconstructions and the [comparison for Very Far](relief-review/2026-12-16/Very%20Far%20-%20opposed%20lighting.jpg) shows the revised profile. Heights are estimated from photographs.

## Close-ups

The same slim black frame surrounds the digital painting in both room and close-up views. A small colour and height atlas in motion/ holds the overview and both inspection regions. The camera travels on a continuous displaced surface while the original zoom bundle streams in the background. Once the camera arrives the viewer switches to the complete group of detailed tiles. The original colour and depth PNGs refine that area at rest. [Open Very Far directly](https://iarca.vercel.app/#artwork/DSC-7207/3d).

## Local installation

Use a checkout of this directory as the interface. The original 18 datasets are available from the [native preview release](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-native-2026-12-11). Check the painting ZIPs against SHA256SUMS and extract the datasets under the paths in catalogue.json. Six historical datasets use works/&lt;id&gt;/hd/ and the others use tactum/&lt;id&gt;/. Leave the current interface and models in place. The [first](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-relief-2026-12-13) and [second](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-full-surface-2026-12-13) December 13 releases preserve earlier versions.

Put the 23 .bin files and 18 fallback .glb files from the [December 15 release](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-tour-2026-12-15) in zoom/. Get the ten December 17 and December 20 opening bundles from the matching web packages in the studio archive and add them to zoom/. The fifteen most recent works use viewers/&lt;id&gt;/red/ for lossless refinements. Those datasets require the studio archive. The public gallery already serves them. For the December 17 demos, follow the [lighting installation instructions](../studio/README.md) after extraction. The archived demo pages are separate from the gallery viewer.

Run `python3 -m http.server 8000` in this directory and open [the local gallery](http://localhost:8000/) in a WebGL 2 browser. The viewer streams compressed colour and height for every level, decodes the visible area and refines it from original PNGs. A slow or unavailable bundle can be bypassed with native tiles. Closing cancels the transfer.

## Browser checks

The [December collection checks](tests/new-checks.md) cover preview composition, mobile navigation and both native detail regions on a staged deployment.

Install Playwright and Chrome. From this directory run the following commands against a complete local installation or substitute the public URL.

```sh
node tests/verifier-salles.cjs http://localhost:8000/
node tests/verifier-guide.cjs http://localhost:8000/
node tests/verifier-chargement.cjs http://localhost:8000/
node tests/verifier-tour.cjs http://localhost:8000/
node tests/verifier-ouverture.cjs http://localhost:8000/
node tests/verifier-inclinaison.cjs http://localhost:8000/
node tests/verifier-details.cjs http://localhost:8000/ --all
```
