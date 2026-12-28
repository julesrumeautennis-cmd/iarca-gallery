# December Collection build

Run from the repository root alongside the original Iarca Studio workspace. If the repository is elsewhere, set `IARCA_WORKSPACE` to the directory that contains `Iarca - Chelsea` and `.tools`. The builder reads Studio sources and substitutes the portable records in memory. All generated site files stay in `chelsea-sara`.

`node studio/build-collection.cjs` builds the twelve photographic proofs using their existing 1,500 px photos and 460 px thumbnails. The builder refuses to replace a complete 3D surface with a proof. Use the [photo checks](../chelsea-sara/tests/new-checks.md) for this stage.

## Preserve the installed collection

The [current manifest](december-27.json) contains 12 paintings in catalogue order. Each record identifies its registered photograph, artist title where confirmed, physical dimensions in the order used by the artist (height × width in inches) when known, provisional canvas in metres and the English image description. The physical record is empty when the artist's size cannot be verified. The website labels that size “Dimensions unconfirmed”. DSC-7296, DSC-7360, DSC-7364 and DSC-7379 retain their studio identifiers until the titles are confirmed. The spelling of *The Mirror Of Realty* follows the artist’s listing. The proportions of *Remainder Of Youth* support reading the mixed inch and foot marks in the listing as 70 × 60 inches. The installed size is provisional.

The model has a provisional long edge of 1.27 m and retains the photograph’s proportions. The builder checks that the 48 existing works keep their order and artwork identities. It reads the three previous groups from [December 17](december.json), [December 20](december-20.json) and [December 21](fifteen.json). Their saved [first](december-17-surfaces.json), [second](december-20-surfaces.json) and [third](fifteen-surfaces.json) sets of native metadata preserve the 25 earlier views.

## Register one archive at a time

With an authenticated GitHub CLI, use `node studio/build-collection.cjs --archive OWNER/REPO RELEASE_TAG`. This option checks the delivery receipt and downloads one web ZIP at a time. It verifies each file and removes the opening bundle before reading the next work. Temporary downloads are cleared on exit. The viewer, model and editable files stay in the archive. Continue with steps 3 and 4 below.

## Register completed surfaces

1. Verify each worker web ZIP against its delivery checksum. Extract the web ZIP for each artwork into a separate directory under `WEB_EXPORTS` named for its studio ID. Every directory should contain `ARCHIVE-SHA256SUMS`, `verified-works.json`, `metadata.json`, `motion-regions.json`, `motion` and `zoom`.
2. Run `node studio/build-collection.cjs --packages "$WEB_EXPORTS"`. The builder checks the web files, detail coordinates, motion regions and bundle headers for all twelve works. It embeds the new surface metadata and copies only the motion maps into the repository.
3. Stage each verified viewer ZIP’s `site` directory at `viewers/<id>/` and the matching opening bundle at `zoom/<id>.bin`. Apply the gallery lighting to each extracted site with `node studio/install-lighting.cjs chelsea-sara/viewers/<id>`. This fixes the stock lamp control and shared tile edges using the verified gallery script. It preserves the D channel and albedo. The native tiles may be assembled on the deployment host. Keep private ZIPs outside the web root.
4. Run the strict local and [deployment checks](../chelsea-sara/tests/new-checks.md). They require the real surfaces and complete browser navigation before promotion.

For a full local installation using `tactum/<id>/` directly, run `node studio/build-collection.cjs --surfaces "$PUBLIC_DIRECTORY" "$TARGETS_JSON" "$MOTION_REGIONS_JSON"` instead. Both JSON inputs are keyed by studio ID. This mode also checks every expected native albedo and D tile on disk.
