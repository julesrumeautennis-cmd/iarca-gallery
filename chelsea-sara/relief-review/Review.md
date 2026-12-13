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
