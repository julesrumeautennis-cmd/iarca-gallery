# Chelsea and Sara Hildén

[Visit the exhibition](https://iarca-chelsea.vercel.app/).

To run the complete exhibition locally, download `viewer.zip` and all 18 painting ZIPs from the [native preview release](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-native-2026-12-11). Check the downloads against `SHA256SUMS`, then extract all ZIPs into the same empty directory. From that directory run `python3 -m http.server 8000` and open http://localhost:8000 in a WebGL 2 browser. The six historical paintings resolve under `works/<id>/hd/` and the others under `tactum/<id>/`.

This directory in the repository also contains the viewer, framed models and illustrated reports. For a Git checkout, extract the painting ZIPs here. Each painting ZIP contains the metadata and the original PNG bytes for every level of the color and relief pyramids. The release manifest lists the dimensions, level and tile count per painting.

For the revised relief, extract the [December 13 update](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-relief-2026-12-13) over that installation. It includes the 18 revised framed models, registered height corrections and updated viewer. Stored colours and native height pyramids come from the December 11 release.

For the revised relief, extract the [December 13 update](https://github.com/julesrumeautennis-cmd/iarca-gallery/releases/tag/chelsea-sara-full-surface-2026-12-13) over that installation. It includes the 18 revised framed models, registered height corrections and updated viewer. Stored colours and native height pyramids come from the December 11 release.
The public collection now includes 23 works. The five collection additions (DSC-7200, DSC-7203, DSC-7204, DSC-7206 and DSC-7207) open their native Tactum viewers on the Chelsea site. The walking tour contains 18 installed works.
