# Iarca painting rooms

The static website ships its own browser bundles. It can run independently from the studio application. It needs the published gallery files for full-resolution inspection.

## Rebuild

Use a clean checkout of the studio painting room at the revision pinned in `build.cjs`. Set `IARCA_ROOM_SOURCE` to that checkout and `IARCA_ROOM_MODULES` to the directory containing React 19.3.1, React DOM 19.3.1 and Three.js 0.187.0. The source checkout needs the exhibit tour components, the room models and camera in the viewer package, the Iarca catalogue, the button class helper and the Inter Latin font. Use the original Iarca workspace as `IARCA_WORKSPACE`. It supplies the existing Tactum viewer, Sharp 0.35.6 and esbuild 0.28.2.

From the gallery repository root, run the following commands.

```sh
export NODE_PATH="$IARCA_WORKSPACE/.tools/node_modules"
node studio/build-collection.cjs --home
node studio/room/build.cjs
node chelsea-sara/tests/new-room.cjs
```

The first command that builds the site refreshes the shell, catalogue navigation and native inspection code without registering or replacing any paintings. The last twelve sets of camera regions and native dimensions are in `december-27-surfaces.json`. These reproduce the published renderer inputs. The room build generates the standalone client in `visite.js`. It uses local canvas previews for distant paintings and loads the four closest installed meshes on demand. A check rejects any mismatch between the installed paintings and the tour stops.

## Check a deployment

Run `node chelsea-sara/tests/new-room.cjs "$GALLERY_URL"` with a complete gallery served over HTTP or HTTPS. Check desktop and touch layouts, direct links to both rooms, free movement, close inspection and returning to the same selection. The staged site must pass the native collection checks before promotion.

The gallery title returns to the original homepage. The tour owns the hashes `#chelsea`, `#sara`, `#walk`, `#stop-N`, `#work-ID` and `#collection`. The catalogue retains the shared `#artwork/ID/photo` and `#artwork/ID/3d` links. A visitor opening the native inspector inside the room retains the mounted scene and receives a browser history entry for the close-up.

Inter is distributed under the included SIL Open Font License.
