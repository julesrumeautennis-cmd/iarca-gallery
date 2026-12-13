# V7D1B V2 relief review

The colour and D overviews cover all 18 works. The contact sheet pairs one selected finest-level colour tile per painting with the existing height field under raking light. These samples support a collection review. They cannot resolve the height of every mark in an entire painting.

## DSC-7047

The black oval is painted relatively flat. A nine-pixel-wide band traced around the outline on the 600-pixel reference contained 112,352 samples on the review grid. Every sample had zero added height. Its three tracings follow the broad blue-grey upper cord, the curving strand to its left and a short inner blue-green segment. Each tracing tapers at its ends. Other wires retain their existing modeled relief where a crossing or the photographed shadow was difficult to resolve. At review level 4 the revised segments reach 2.94 mm including their underlying surface. These are model estimates. The source photograph supplies no depth measurement.

## Tableau référence 1

The vase strands and the table remain the approved B reference. The new map follows relief within the flower heads, particularly the folds and loaded ends of the white petals and ridges within the red flowers. Compare the colour, original depth and revised depth under the same light in the two Colour-Before-After contact strips.

## Other works

A second pass examined individually registered native landmark crops on each of the other 16 works. Each now has localized corrections. The guides and collection-checks.json record the selected features, candidate heights and mesh vertex counts. Each group in Collection-relief-comparison.jpg shows native colour, previous relief and revised relief under identical raking light. Some candidate regions already met their proposed height. The counts distinguish these from surfaces that actually changed.

## Production files

The protected studio masters remain in their original locations. The minimum-height maps in the Chelsea public relief-v2 folder are registered to the native colour grid. The viewer merges them into the decoded D channel for displacement and raking light. The framed gallery GLBs in exposition/oeuvres-v2 carry a lower-resolution geometric version using the same map. Native colour tiles remain the source for close inspection.

To reproduce the audit and corrections, use Python with NumPy, Pillow and OpenCV. Run audit.py, detail-review.py, reconstruct.py and mesh.py from this directory. The first two scripts read the legacy public datasets over HTTPS. Rebuilding the gallery interface and deriving the public GLBs are separate publication steps.

To reproduce the second pass, run collection_relief.py followed by collection_proof.py. Use the supplied landmark-guides.json for this collection only.

## Whole-canvas revision

The current delivery supersedes the landmark-only revisions described above. Each painting was sampled throughout in overlapping image windows. The reconstruction estimates a height floor from a lit ridge, a darker adjoining foot and a recovery in brightness beyond it, with support along the trace. Existing height is retained where it already exceeds the estimate. For DSC-7042, 22 additional guides follow long cord runs on the flag side, with local photographic support along each guide. The painted emblem, the black rim on DSC-7047 and the approved lower vase and table on the bouquet are explicit comparison areas. The close-up strip reads left to right as native colour, previous relief and revised relief under the same light. In the full-collection overview, yellow overlays show where the surface gained height. The percentage in each report is based on model gains exceeding 0.1 mm at the comparison resolution. Physical paint height was estimated from photographs.

The scripts full_surface.py, finish_surface.py and whole_review.py reproduce the full-canvas pass from the December 13 landmark delivery in whole-canvas/baseline. The gallery uses the full height maps during inspection and lighter meshes for the room view.
