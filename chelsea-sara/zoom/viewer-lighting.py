#!/usr/bin/env python3
"""Apply the gallery's daylight treatment to the five archived Tactum viewers."""
import hashlib
import sys
from pathlib import Path

WORKS = ("DSC-7200", "DSC-7203", "DSC-7204", "DSC-7206", "DSC-7207")
BUNDLE = "assets/index-Bm_7wmz_.js"
ORIGINAL = "9ca4e478f17182d5f2544f49a592c1c3bc85b779e941da799aeeaa6e5d63536d"

# The original terrain samples a 256-pixel height field with 257 vertices.
# Adjacent meshes must agree both on displacement at a shared vertex and on
# the central difference across it. Bind existing GPU textures, including
# diagonals for corners. This works with both the preview and native 16-bit
# maps, without copying or filtering the source images.
HEIGHT = """// Neighbour order is W E N S NW NE SW SE. UV increases towards the top.
uniform sampler2D neighbours[8];

vec2 neighbourHeight(sampler2D tile, vec2 p, vec2 fallback) {
  if (textureSize(tile, 0).x < 2) return fallback;
  return texture2D(tile, p).rg;
}

float decodeHeight(vec2 p) {
  vec2 h = texture2D(heightMap, p).rg;
  vec2 side = step(vec2(1.0), p) - step(p, vec2(0.0));
  if (any(notEqual(side, vec2(0.0)))) {
    // A sample on a boundary lies halfway between the two pixel centres.
    // A sample one step beyond a boundary lies entirely in the next tile.
    vec2 blend = abs(side) * (0.5 + 0.5 * step(vec2(0.5001), abs(p - 0.5)));
    vec2 across = p - side;
    vec2 x = h, y = h;
    if (side.x < 0.0) x = neighbourHeight(neighbours[0], vec2(across.x, p.y), h);
    if (side.x > 0.0) x = neighbourHeight(neighbours[1], vec2(across.x, p.y), h);
    if (side.y > 0.0) y = neighbourHeight(neighbours[2], vec2(p.x, across.y), h);
    if (side.y < 0.0) y = neighbourHeight(neighbours[3], vec2(p.x, across.y), h);
    vec2 corner = 0.5 * (x + y);
    if (side.x < 0.0 && side.y > 0.0) corner = neighbourHeight(neighbours[4], across, corner);
    if (side.x > 0.0 && side.y > 0.0) corner = neighbourHeight(neighbours[5], across, corner);
    if (side.x < 0.0 && side.y < 0.0) corner = neighbourHeight(neighbours[6], across, corner);
    if (side.x > 0.0 && side.y < 0.0) corner = neighbourHeight(neighbours[7], across, corner);
    h = mix(mix(h, x, blend.x), mix(y, corner, blend.x), blend.y);
  }
  return dot(h, vec2(256.0, 1.0)) / 257.0;
}
"""

BIND = """
  _bindNeighbours() {
    if (!this._neighboursDirty) return;
    this._neighboursDirty = false;
    const offsets = [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[1,-1],[-1,1],[1,1]];
    for (const tile of this.pool.values()) {
      if (!tile.ready) continue;
      const {level,cx,cz,half} = tile.node, size = half * 2;
      const maps = tile.mat.uniforms.neighbours.value;
      for (let i=0; i<offsets.length; i++) {
        const [dx,dz] = offsets[i];
        const adjacent = this.pool.get(level + ":" + (cx + dx*size) + ":" + (cz + dz*size));
        maps[i] = adjacent?.ready ? adjacent.mat.uniforms.heightMap.value : this._blackTex;
      }
    }
  }
"""

# Keep flat paint at its recorded colour. Broad fill replaces additive glare.
# Fine relief catches a restrained directional light and deliberate grazing
# angles give a stronger response. A bright stroke retains its tonal range.
LIGHT = """  // Soft gallery light. Keep the photographed colour on a flat surface.
  float grazing = 1.0 - smoothstep(0.20, 0.68, L.y);
  float strength = albedoEnabled ? mix(0.34, 0.70, grazing) : 0.88;
  float slope = dot(N.xz, L.xz) - 0.35 * L.y * (1.0 - N.y);
  float amount = strength * slope - 0.26 * (1.0 - shadowFactor);
  amount /= 1.0 + 1.25 * abs(amount);
  vec3 color = albedo * (1.0 + min(amount, 0.0));
  color += 1.85 * max(amount, 0.0) * albedo * (1.0 - albedo);

"""


def transform(source):
    def replace(old, new, count=1):
        nonlocal source
        if source.count(old) != count:
            raise ValueError("Viewer source changed at " + old[:48])
        source = source.replace(old, new)

    # Match both visible and depth geometry when visitors turn shadows on.
    for _ in range(2):
        start = source.index("float decodeHeight(vec2 uv) {")
        end = source.index("\n}", start) + 2
        replace(source[start:end], HEIGHT)
    replace("heightMap:{value:this._blackTex}",
            "heightMap:{value:this._blackTex},neighbours:{value:Array(8).fill(this._blackTex)}", 2)
    replace("r.uniforms.heightMap.value=s.mat.uniforms.heightMap.value,",
            "r.uniforms.neighbours.value=s.mat.uniforms.neighbours.value,"
            "r.uniforms.heightMap.value=s.mat.uniforms.heightMap.value,")
    replace("_checkReady(t){", BIND + "_checkReady(t){this._neighboursDirty=true;")
    replace("_disposeEntry(t,e){", "_disposeEntry(t,e){this._neighboursDirty=true;")
    replace("this.wireGroup.visible=e}", "this.wireGroup.visible=e;this._bindNeighbours()}")
    start = source.index("  vec3 diffuse = lightColor * NdotL * shadowFactor;")
    end = source.index("  gl_FragColor = vec4(color, opacity);", start)
    replace(source[start:end], LIGHT)

    # Opt in to cast shadows. Update existing tile materials immediately when
    # toggled, and keep the light direction in sync with the on-screen control.
    replace("this._shadowEnabled=!0", "this._shadowEnabled=!1")
    replace("yt.onchange=", "yt.checked=u._shadowEnabled;yt.onchange=")
    replace("setShadowEnabled(t){this._shadowEnabled=t}",
            "setShadowEnabled(t){this._shadowEnabled=t;this._shadowDirty=true;"
            "for(const tile of this.pool.values())tile.mat.uniforms.shadowEnabled.value=t}")
    replace("this._elevation=gn.clamp(e,_l,gl),this._updateVisuals()}",
            "this._elevation=gn.clamp(e,_l,gl),this._updateVisuals(),"
            "this._terrain.setLightDir(this._dirVector())}")
    replace("b.setAngles(gn.degToRad(-135),Math.PI/7)", "b.setAngles(gn.degToRad(-135),Math.PI/4)")
    return source


def apply(root):
    paths = [root / "viewers" / work / BUNDLE for work in WORKS]
    for path in paths:
        if hashlib.sha256(path.read_bytes()).hexdigest() != ORIGINAL:
            raise ValueError("Unexpected viewer version at " + str(path))
    result = transform(paths[0].read_text(encoding="utf-8")).encode("utf-8")
    for path in paths:
        path.write_bytes(result)
    print("Updated", len(paths), "Tactum viewers. SHA-256", hashlib.sha256(result).hexdigest())


if __name__ == "__main__":
    if len(sys.argv) != 2:
        raise SystemExit("Usage: python3 viewer-lighting.py SITE_ROOT")
    apply(Path(sys.argv[1]))
