Avorion Viewer - Hologram Test 0.1.0

A local shader override, not a complete port of the viewer renderer.
Only data/shaders/blocks/hologram.frag is replaced. No stock game files,
textures, ship XML, shared block vertex shader, or saved galaxies are modified.
The mod contains no runtime Lua scripts. modinfo.lua is metadata only.

INSTALL / ENABLE
Copy the AVHologramTest folder into %APPDATA%/Avorion/mods/.
Restart Avorion, then enable "Avorion Viewer - Hologram Test" in Settings > Mods.
Do not force-enable if the game reports a compatibility error.
Use a disposable creative test galaxy; using mods may affect achievements.

CONTROLLED TEST
Use the same hologram block and camera for every comparison. Paint it a medium
blue/cyan rather than white so emission changes remain visible. Place an ordinary
solid block behind it to reveal transparency. Keep lighting/exposure unchanged.
Compare with Bloom both OFF (surface color) and ON (halo). Test a box and a wedge.
Compare against the unmodded game first, then the five modes below.
The default mode is Combined.

Run from this folder in PowerShell:
  ./Set-TestMode.ps1 -Mode Diagnostic
Diagnostic: opaque magenta holograms establish that the shader override loaded.
If they do not turn magenta, stop: asset override/loading is not yet verified.
  ./Set-TestMode.ps1 -Mode Baseline
Baseline: reproduces the installed shader outputs (paint RGB, alpha 1).
  ./Set-TestMode.ps1 -Mode Glow
Glow: doubles base emission with the viewer's default Hologram Glow of 1.5.
  ./Set-TestMode.ps1 -Mode Opacity
Opacity: outputs paint alpha multiplied by 0.5 without changing brightness.
  ./Set-TestMode.ps1 -Mode Combined
Combined: doubles base emission and multiplies paint alpha by 0.5.
Restart the game after each mode change, and capture the same camera view.

WHAT IS / IS NOT ESTABLISHED
The native shader inputs and deferred normal/position outputs are preserved.
No custom uniform binding or geometry generation is required.
Opacity is experimental: the game decides blending, depth writing, pass routing,
and sorting. Alpha 0.5 does NOT establish working transparency in the game.
The game controls HDR/bloom targets and thresholds, so 2x emission need not
produce the same halo as the viewer. No bloom/post-processing files are changed.
The viewer's directional face modulation and geometry-derived edge band are
not ported. The native fragment inputs do not contain the viewer's crease masks
or barycentrics. No Fresnel substitute or tiled fake edge pattern is introduced.

ROLL BACK
Disable this mod in Settings > Mods and restart Avorion. Stock shader files
remain intact. This is a local test package, not a published Workshop release.

References:
https://avorion.fandom.com/wiki/Mod_Example:_Modifying_Assets
https://avorion.fandom.com/wiki/Using_Mods

OFFSCREEN VALIDATION
36 native-interface compile/link variants and 30 float-pixel comparisons passed
using the installed block.vert and version.inl adapted to GLSL ES 300 for WebGL2.
Checks cover HIGH/LOW, instancing, forward/deferred, all five modes, baseline
parity, HDR output above 1.0, alpha, and preserved deferred geometry outputs.
This is not validation of the desktop game compiler, mod loader or render passes.

INCLUDE FIX
The fragment declares its own outputs and requires no version.inl include.
Avorion resolves relative shader includes within the mod directory; it does not
fall back to the stock shader directory for that path.
