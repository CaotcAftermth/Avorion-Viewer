# Textures

Textures supply optional game surface detail. Without them, the viewer uses plain colors and fallback surfaces. Loading textures changes appearance, not block geometry.

## Load game textures

Open **File > Asset folders…** and choose **Import Textures folder…**, then select the game's **blocks** folder. Welcome also offers **Load texture folder…**. Use a material or rendered display mode to examine the result.

For a remembered link, use **Link Textures folder…**. If the browser blocks AppData or Program Files, import directly or copy blocks to `Documents/Avorion Textures/blocks` and link that copy. See [Folders & saved models](../assets/) for reconnecting, refreshing, and storage behavior.

## Preview and native resolution

**Properties > Shaders > Texture Resolution** offers fixed resolutions and **Native (512 px preview)**. Native first displays a lightweight preview, then upgrades visible texture maps to their original dimensions. A briefly softer preview during loading does not mean the originals were replaced. Fixed-resolution options resample the display maps.

Imported originals can be retained in this browser and restored on later visits. Wait for loading and upgrades before judging detail. You do not need to reimport the same textures to switch display resolution. Another browser or device may require its own import; project files are not a backup of your texture library.

## Troubleshoot appearance

Check display mode, the loaded texture status, Texture Resolution, and Info warnings. Lighting, shader settings, and the source texture itself also affect the result. Updating a copy of the game folder does not automatically refresh imported files; import again or update and relink your copy.

**File > Unload textures** removes the loaded/saved texture import without deleting the game folder. Clearing site data can also remove retained textures.

## Asset rights

Use textures you are allowed to access and redistribute. The manual's tutorial examples require no imported game texture pack.
