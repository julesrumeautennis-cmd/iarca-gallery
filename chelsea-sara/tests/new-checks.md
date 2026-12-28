# December 27 collection release checks

Run these commands from the repository root with Chrome and Playwright 1.65.2 available. Set `CAPTURE` to a local directory to keep review images. The [current manifest](../../studio/december-27.json) identifies the new works. The checks require all 48 earlier paintings in their original order followed by the twelve additions.

1. Run `node chelsea-sara/tests/new-collection.cjs --photos-only` during preparation. This checks the 1,500 px photographs and 460 px thumbnails, their composition, and phone and desktop navigation. This partial check cannot clear a release.
2. Run `node chelsea-sara/tests/new-collection.cjs` before merging. It also requires dimensions, separate detail targets, full-screen previews, and the colour and height maps used for camera movement.
3. Run `node chelsea-sara/tests/new-deployment.cjs "$GALLERY_URL"` against the staged production URL before promotion. Run it again with `GALLERY_URL=https://iarca.vercel.app/` after promotion. The test checks the same catalogue, opens each 3D deep link, waits for the zoom bundle, verifies the exact native colour and relief tiles at both targets, and returns to the Collection. The native title and canvas dimensions must match the model. The D height field must include a raised landmark and a flat control. Adding height from a strand at a flat control fails the test. A missing, blank or inaccessible dataset also fails the check. A complete local installation can also be tested on a loopback URL.

4. Run `node chelsea-sara/tests/verifier-eclairage.cjs "$GALLERY_URL" --batch` to check each new standalone viewer. It verifies adjacent tile textures, both shadow states, the visible paint under opposite lamps and the actual lamp angles. Set `CAPTURE` to retain the paired lighting images.

Chrome decodes the original photograph, miniature and motion preview at their native sizes. Each comparison uses the mean colour in 32 × 32 cells. This gives fine strands the same weight under software and GPU rendering. The preview threshold remains a mean RGB difference below 12. The software Chrome regression for *Outside World* also requires a difference below 4 for each correct preview and rejects a half-turn at the same dimensions.

The duplicate guard compares all 1,770 pairs of thumbnails in four orientations and their reflections. It also checks for repeated identifiers, reused image paths and artist links with altered tracking parameters. Run `node --test chelsea-sara/tests/new-distinct.cjs` to test these checks and the inspection coordinates for the earlier 25 works.

Use `--previous` with the card, deployment or lighting commands to retest the 25 previous additions. The workflow checks their cards, motion atlases and height maps on every push.

On GitHub Actions, the test browser retains the 3D canvas drawing buffer and reads the rendered pixels directly. This avoids stalled compositor screenshots on software rendering. Each frame must show opaque paint in the central 240 × 240 pixels. The two rendered details must differ and both must load the expected highest-resolution tiles. The gallery code and its WebGL settings remain unchanged. The card tests use complete browser screenshots. With `CI` unset the 3D checks also capture the full interface.

The **Iarca collection checks** workflow tests pull requests and pushes. A successful GitHub deployment event or a manual run with the root Vercel URL includes steps 3 and 4. Select the revision being tested when running manually. Production promotion is separate. The workflow has read-only repository access and retains screenshots for seven days. No Vercel tokens or private archive credentials are needed.

The inventory check supplies the twelve IDs to the deployment matrix. Each painting has separate viewer and lighting jobs with independent time limits. Each job sets `IARCA_CHECK_PAINTING` and rejects an unknown ID. With the variable unset, both deployment commands still check all twelve works. The viewer job requires the three card layouts, the 3D view and both details. The lighting job requires both opposing lamp captures.

On software-rendered CI jobs, a detail fails after six minutes without a new full-resolution tile for that artwork, or after fifteen minutes total. A failed target response ends the check immediately. Successfully decoding both precise target tiles and checking the rendered frame are still required. Local browser checks keep the one-minute limit.
