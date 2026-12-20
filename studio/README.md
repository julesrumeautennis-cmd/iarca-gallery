# December Collection build

Run from the repository root alongside the original Iarca Studio workspace. If the repository is elsewhere, set `IARCA_WORKSPACE` to the directory that contains `Iarca - Chelsea` and `.tools`. The builder reads Studio sources and substitutes the portable records in memory. All generated site files stay in `chelsea-sara`.

`node studio/build-collection.cjs` builds the five photographic proofs using their existing 1,500 px photos and 460 px thumbnails. The builder refuses to replace a complete 3D surface with a proof. Use the [photo checks](../chelsea-sara/tests/new-checks.md) for this stage.

## Preserve the installed collection

The December 20 manifest is in [december-20.json](december-20.json). Each entry records the studio ID, original title, artist link, size in inches, registered photograph size, provisional canvas size in metres and a short visual description. Photograph and canvas dimensions are in width × height order. The model uses a provisional 1.27 m long edge and the photograph’s proportions. Artist dimensions appear separately on the card. If the artist’s listing omits the physical dimensions, set `inches` to `null`. The physical record then keeps `canvas` as `null` and the card reads “Dimensions unconfirmed”.

The build checks the order of the previous 28 paintings and rejects reused identifiers or artist links before downloading any web package. [december.json](december.json) identifies the December 17 works. Their [surface metadata and motion regions](december-17-surfaces.json) supplement the 23 datasets in the original Studio installation. These values reproduce the December 17 viewer bundle byte for byte with the original build tools.

## Register one archive at a time

With an authenticated GitHub CLI, use `node studio/build-collection.cjs --archive OWNER/REPO RELEASE_TAG`. This option checks the delivery receipt and downloads one web ZIP at a time. It verifies each file and removes the opening bundle before reading the next work. Temporary downloads are cleared on exit. The viewer, model and editable files stay in the archive. Continue with steps 3 and 4 below.

## Register completed surfaces

1. Verify each worker web ZIP against its delivery checksum. Extract the web ZIP for each artwork into a separate directory under `WEB_EXPORTS` named for its studio ID. Every directory should contain `ARCHIVE-SHA256SUMS`, `verified-works.json`, `metadata.json`, `motion-regions.json`, `motion` and `zoom`.
2. Run `node studio/build-collection.cjs --packages "$WEB_EXPORTS"`. The builder checks the web files, detail coordinates, motion regions and bundle headers for all five works. It embeds the new surface metadata and copies only the motion maps into the repository.
3. Stage each verified viewer ZIP’s `site` directory at `viewers/<id>/` and the matching opening bundle at `zoom/<id>.bin`. Apply the gallery lighting to each extracted site with `node studio/install-lighting.cjs chelsea-sara/viewers/<id>`. This fixes the stock lamp control and shared tile edges using the verified gallery script. It preserves the D channel and albedo. The native tiles may be assembled on the deployment host. Keep private ZIPs outside the web root.
4. Run the strict local and [deployment checks](../chelsea-sara/tests/new-checks.md). They require the real surfaces and complete browser navigation before promotion.

For a full local installation using `tactum/<id>/` directly, run `node studio/build-collection.cjs --surfaces "$PUBLIC_DIRECTORY" "$TARGETS_JSON" "$MOTION_REGIONS_JSON"` instead. Both JSON inputs are keyed by studio ID. This mode also checks every expected native albedo and D tile on disk.
