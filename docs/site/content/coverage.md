# Analyze weapon coverage

## Start an analysis

Coverage estimates where attached turrets can aim and whether geometry blocks their paths. Attach or restore turrets before starting.

1. Open **Properties > Weapon Coverage**.
2. Enable **Show Weapon Coverage**.
3. Choose **Directional Slices** or **Spherical Heatmap**.
4. Choose sampling quality: Low is useful for a quick slice preview; Spherical Heatmap defaults to High.
5. Wait for analysis to finish.
6. Increase quality to investigate a particular result.

The tab has four main sections: **Coverage**, **Turret Settings**, **Results**, and **Advanced**. Coverage holds the main display and quality controls; its **Display Options** are collapsed by default, while **Slice Settings** starts open. Per-turret participation, fixed aiming, groups, and field color are under **Turret Settings**. The Turrets tab's **Edit coverage assumptions** shortcut opens that section.

## Choose the display metric

Coverage Display is available in Spherical Heatmap and Legacy field view. The default Arcs and dead zone slice uses its combined geometric display instead.

| Coverage Display | What to examine |
|---|---|
| **Clear Coverage** | Directions or points with a clear eligible firing path |
| **Potential Coverage** | Coverage allowed by the aiming assumptions before obstruction classification |
| **Obstructed Coverage** | Eligible paths blocked by geometry |
| **Blind Spots** | Areas without clear coverage |
| **Change vs Baseline** | Direction-by-direction changes against a compatible spherical baseline |

Counts represent turrets, not barrels, shots, or damage. Analysis uses each turret's first authored muzzle (or its estimated fallback), not every barrel. Clear coverage does not prove that all barrels can hit at once.

## Read Directional Slices

Choose **Top**, **Front**, or **Port (Left)** for the three perpendicular analysis planes. Each button opens the matching orthographic view and frames the coverage. Changing planes clears the inspected turret and starts the slice at the ship center; pan and zoom remain available. Opposite directions repeat these planes, and no oblique analysis plane is offered.

The default **Arcs and dead zone** display has two parts:

- Outer rings and the count band show distant aiming directions.
- The inner field shows finite nearby positions and dead zones.

One ring per turret uses numbering that corresponds to mount markers. Clear portions use the turret color; amber indicates an in-arc but blocked direction. White boundaries in the inner field identify transitions in clear coverage counts.

**Slice position** moves the nearby analysis plane along its named native axis. **Dead-zone analysis radius** changes the inner field's extent.

The outer rings describe targets on the sector perimeter. Each ring uses the same finite target samples and angular divisions as the surrounding field boundary. Moving the slice or changing its extent updates both the field and its rings. The ring lanes are display offsets; all lanes describe the same target circle.

**Legacy field view** provides the earlier continuous field presentation. Use the spherical display when you need a clearer numerical overlap view.

## Read Spherical Heatmap

The sphere samples positions around the ship at the selected radius. It helps you find weak directions and directions served by several turrets.

Use **Sphere radius** to choose the analysis distance. The default **Vivid spectrum** uses color to show counts, with dark areas for zero coverage. **Soft spectrum** offers muted colors. Smooth heatmap shading and its color-zone falloff adjust presentation without changing evaluated counts.

**Automatic count color scale** derives its upper bound from the mounted turret count. Turn it off and use a fixed upper bound when you want consistent count colors across comparisons.

**Sphere radius is an analysis distance, not weapon range.**

## Filter turrets and obstacles

**Coverage > Turret Selection** offers All Turrets, Selected Turrets, or a Turret Group. Assign groups in **Turret Settings**.

The scope filters the displayed result. The underlying analysis evaluates all enabled turrets. Changing a display filter does not require a new analysis.

**Coverage > Display Options** can show the ship, grid, structural obstructions, or only overlapping clear coverage. The overlap filter appears for Clear Coverage. **Show Ship** changes display visibility; it does not remove the hull from obstruction analysis.

In **Advanced > Obstacles**, choose whether hidden, transparent, or decorative geometry participates as obstacles. Hidden and decorative geometry are excluded by default.

**Advanced > Experimental & Legacy** contains the legacy slice style and **GPU hull rays (experimental)**. GPU hull rays can accelerate the hull part on supported hardware. If unavailable, the app uses its CPU path. Grazing contacts can differ between the paths.

## Inspect a point

Under **Results**, enable **Inspect coverage points**, then inspect the displayed field. Read the exact analyzed sample, contributing turrets, and blocking geometry. Point-specific actions appear after a point has been inspected. Statistics and export controls appear when an analysis result is available.

Use **Select contributing turrets** to identify those mounts. **Open slice through inspected point** creates a side slice through that point.

The visible color field interpolates samples. The inspected sample is more specific than a color boundary drawn between samples. Higher quality can help with narrow gaps, but sampling is still approximate.

## Compare a layout change

1. Finish an analysis of the original layout.
2. Open **Results > Comparison & Export**.
3. Select **Save as comparison baseline** and give it a name.
4. Change the layout or aiming assumptions.
5. Wait for the revised analysis.
6. Read the statistics and choose **Change vs Baseline** if compatible.

Per-direction difference requires a spherical baseline with matching radius and quality. Otherwise, the app can compare summary statistics but falls back to Clear Coverage for the field.

Use **Export coverage CSV** or **Export coverage JSON** to keep sample targets, classifications, counts, and contributor information. Do not treat the in-app baseline as a downloaded backup.

## Understand analysis limits

Coverage uses imported pivot and muzzle information where available. Missing muzzle information can require estimates. Traversal, fixed-aim behavior, and spread include assumptions. Mounted turret geometry does not obstruct firing paths.

Muzzle rays pass through their own turret design, including its base, body, and barrels. Included ship hull blocks can still block them. Other mounted turrets are transparent to coverage rays, and targets inside turret geometry remain valid.

Coverage does not calculate damage, simulate a battle, prove simultaneous barrel hits, or reproduce native game behavior exactly. Keep the assumptions consistent when comparing layouts.

Coverage overlays are viewport-only in this release. They are not included in the image or blueprint exports.

## Use the turret type legend

The default slice combines dead space for all analyzed turrets. Click a design in the legend to isolate that type; click it again to return to the overview. Ctrl-click (Cmd-click on macOS) adds or removes types from the displayed set. Edited variants stay separate. Click a ring to inspect one turret; clicking the viewport returns to the selected types.

Type entries include thumbnails, mounted counts, and a shared progress indication. They cannot be selected during evaluation. Ring hover shows the assigned turret number even with point inspection disabled. Turret numbers remain visible when a body or barrel is exposed, even if the mounting face is hidden.

## Read precision and loading states

Analysis establishes a complete coarse map before refining it. Low, Medium, and High change sampling precision. Zooming in requests finer detail after a short pause; zooming out retains computed detail. Returning to a compatible plane or scope can reuse cached results. Geometry, mount, visibility, or obstacle-rule changes invalidate them.

A budget or approximation warning means you should inspect the result cautiously; fine gaps and narrow cones can be missed. A higher display smoothness is not a more precise evaluation. **Recalculate Coverage** requests a fresh analysis, and **Reset coverage defaults** restores the display/analysis settings.

## Adjust the spherical display

Spherical Heatmap starts at High quality with a radius based on the model dimensions, enlarged as needed to enclose its geometry. Slice and sphere quality/count-scale preferences are retained separately.

**Automatic count color scale** uses two-thirds of the mounted turret count, rounded up. Disable it for a consistent manual upper bound across comparisons. Manual capacity includes occupied positions and valid unoccupied mounting faces.

**Smooth heatmap shading** starts enabled, with **Color zone falloff (°)** at 3.5. Falloff spans 0–5°: zero keeps direct transitions; larger values broaden the blend. Zero-coverage samples remain zero. **Show precise boundaries** overlays sampled count-change contours. Vivid spectrum, Soft spectrum, and Blue / Orange change presentation, not inspected counts or statistics.

Point inspection defaults to a plain-language firing summary and numbered turret statuses. Open Results for the complete list. **Advanced > Show technical inspection details** restores raw coordinates, classifications, and blocker IDs without recalculating coverage.
