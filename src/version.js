// App version, semantic versioning (MAJOR.MINOR.PATCH). 1.0.0 is the first
// stable release. Bump MAJOR for changes that break saved projects or established
// workflows, MINOR for new features, PATCH for fixes.
// Keep package.json "version" in step (tests/version.test.mjs checks it).
export const APP_VERSION = '1.2.2';
// The 0.x pre-releases each added one feature area; the About dialog lists them.
export const FEATURE_AREAS = [
  ['0.1', 'Workspace', 'Blender-style tiled areas, workspaces, menus, maximize and focus mode'],
  ['0.2', 'Ship import', 'Avorion XML import, native block shapes and orientations, selection and framing'],
  ['0.3', 'Game shading', 'WebGL2 game shader, local block textures, materials, glow and decals'],
  ['0.4', 'Ship Structure', 'Outliner, block inspector, scene properties, visibility and isolate'],
  ['0.5', 'Color and paint', 'Color Editor, Paint Mode, palettes, regions and preserved XML save'],
  ['0.6', '3D export', 'Advanced Export to GLB, OBJ, STL and 3MF with mesh repair'],
  ['0.7', 'World and lighting', 'Skybox, ambient lighting, shadows, outlines and depth of field'],
  ['0.8', 'Image export', 'Stills, turntable GIF and WebM, and annotated blueprints'],
  ['0.9', 'Turrets', 'Turret library, sockets, studio, animation, effects and weapon coverage'],
  ['0.10', 'Asset library', 'Asset folders, model browser, favorites and saved sessions'],
  ['0.11', 'Preferences and languages', 'Preferences, keymaps, input styles and 8 interface languages'],
  ['0.12', 'Components and socket editing', 'Component library, sockets, transforms, symmetry, attachment tools and XML baking'],
];

// Grouped under the actual stable release rather than inventing shipped 0.x versions.
export const STABLE_RELEASE_HIGHLIGHTS = [
 'Model Projects and Workspace Profiles, browser recovery, and source-XML replacement with transfer previews.',
 'Canonical geometry, progressive native-resolution textures, and rendering/memory diagnostics.',
 'Turret Simulation Editor with simple previews, coaxial behavior, optional phases, camera keys, and timed events.',
 'Purposeful preset cameras, shared camera adjustments, camera locking, FreeCam, and cardinal mounting previews.',
 'Unified Export Turret: models, images, blueprints, simulation/turntable animation, and resized native turret XML.',
 'Directional and spherical coverage, turret-type filtering, adaptive sampling, inspection, and baseline comparisons.',
 'Asset subfolders, search, duplicate detection, and clearer protected-folder import/link alternatives.',
 'Continuous numeric dragging, improved modal close/recovery behavior, and viewport/header contrast.',
 'Emission-only bloom preserving tuned Glow, hologram, vein, propulsion, and material effects.',
 'Sphinx user manual, responsive navigation, workflow references, feedback reporting, and export validation.'
];
export const RELEASE_NOTES = [
 {version:'1.2.2',date:'2026-12-10',title:'Blueprint editing and presentation refinements',changes:[
  'Added right-click blueprint menus for creating annotations and shapes, editing leader lines and joints, disconnecting callouts, scaling or rotating shapes, and deleting selected elements.',
  'Leader tails can snap directly to another leader joint. Joint insertions and removals update connected callouts; connections whose target is removed retain their current position.',
  'Added adjustable corner rounding for polygon shapes, with rounded geometry shared by the preview and exported blueprint.',
  'Blueprint views can switch independently between orthographic and perspective projection. Shaded blueprints now include an optional model silhouette outline.',
  'Blueprint sheet and title-block backgrounds now follow the selected background. Title blocks use the view name and display dimension units only when dimensions are enabled, matching the selected meters or block units.',
  'Refined export controls with a settings icon for Customize blueprint and aligned customization and resolution-preset rows with the input column.'
 ]},
 {version:'1.2.1',date:'2026-12-09',title:'Blueprint shapes and annotation tools',changes:[
  'Added blueprint shapes: circles, triangles, squares, pentagons, hexagons, and octagons. Adjust size, rotation, border color and width, optional fill color, and fill opacity; drag shapes and their resize handles directly in the preview.',
  'Expanded annotations with multiple leader lines and editable joints. Leader tails can attach to the text border or another leader line for branched callouts.',
  'Annotation text now wraps across multiple lines and adjusts within its view bounds. Leader lines connect to the text box border, and arrowheads follow the final line segment.',
  'Shapes and annotations have separate per-view visibility controls and coordinated selection. Their geometry and styling scale with export resolution and are included in blueprint output.'
 ]},
 {version:'1.2.0',date:'2026-12-08',title:'Fleet Mode beta',changes:[
  'Added a dedicated Fleet workspace with a multi-model viewport, Fleet Asset Library, model Outliner, and Fleet Properties. Shared merged geometry improves multi-ship rendering performance while preserving model paint and surface detail.',
  'Import Fleet assets from XML files, folders, or the loaded model. Includes accurate model thumbnails, asset folders and right-click actions, plus an optional zero-thickness block filter beside the Fleet tab.',
  'Arrange models with Linear, Grid, Formation, and Turntable layouts. Formation uses an unskewed diamond grid with Width and Depth controls; Turntable supports outward-facing ships. Choose Model bounds or Center to center spacing, Bow/Center alignment, and Floor/Center alignment.',
  'Drag placed models onto available snap points, including their original point. Available points appear while dragging, even when hidden. Added XYZ movement handles and right-click Focus, axis restrictions, position snapping, Reset rotation, Hide, and Detach. Movement supports cancellation and Undo/Redo.',
  'Save and reopen Fleet scenes as .avfleet files. File Open and Save workflows now support Fleet documents alongside model projects and workspace profiles.',
  'Added dedicated Fleet image and blueprint exports. Side profiles stack models vertically with Bow/Center alignment; front profiles offer horizontal or vertical showcases. Fixed blueprint scale inputs and Frame All while preserving a common fitted baseline across views.',
  'Corrected excessive Formation spacing caused by large models and empty slots. Slots can shrink by reassigning affected models without deleting them; numeric edits no longer snap back during refreshes. Requested and effective Turntable radius are shown separately.',
  'Fixed Fleet selection, navigation cube interaction, and depth-precision surface artifacts with World backgrounds. Restored Outliner visibility/isolation controls and left-aligned names with decorative arrows. Cleaned up repeated Properties labels and made Scene/Export buttons visible at rest.',
  'Export memory budgets now default to 1025 MiB. Fleet Animation access is grayed out and unavailable in this beta release.'
 ]},
 {version:'1.1.19',date:'2026-12-06',title:'Textured section cuts',changes:['Section cut surfaces now use block paint and projected base material textures, with diagonal hatching and thin contour outlines. Hangar openings and modeled interiors remain intact.','Section settings include a hatch toggle, strength, and pixel spacing. Defaults are 0.75 strength and 25-pixel spacing. Blueprint exports retain line drawing.','Right-click now opens the selection radial menu in Paint Mode when the Select tool is equipped. Paint brushes retain the magnifier.']},
 {version:'1.1.18',date:'2026-12-06',title:'Shipyard Discord release',changes:['Join the Avorion Shipyard community through the Discord link in the top right of the app. The icon highlights for 20 seconds after closing Welcome or restoring a session.','New startup announcements appear at the top of the viewport. Disable them in Preferences or customize their message, duration, and appearance in notifications.json.']},
 {version:'1.1.17',date:'2026-12-05',title:'Wedge contact seam correction',changes:['Correct internal-face coverage for wedges and other block shapes, including faces covered by multiple neighbors. Removes repeated dark stripes on the verified Tachi sloping-hull close-up while preserving exposed edges, gaps, source geometry and material tuning.']},
 {version:'1.1.16',date:'2026-12-05',title:'Hull contact seams',changes:['Reduce dotted dark contact seams on sloping hulls with a conservative slope-scaled depth offset, including wedge and partial contacts. Model geometry, XML coordinates and material tuning are preserved.']},
 {version:'1.1.15',date:'2026-12-02',title:'Expanded interface translations',changes:[
  'Expanded German, Spanish, French, Japanese, Polish, Brazilian Portuguese, Russian and Simplified Chinese translations across editors, dialogs, tools and status messages.',
  'Translate dynamically added interface text and messages, and refresh visible text when switching languages.',
  'Localized viewport labels, navigation cube faces and tooltips, region zoom hints, project status and exported view labels. Long navigation cube labels fit within their faces.',
  'Keep model file names and individual block labels unchanged during interface translation.'
 ]},
 {version:'1.1.14',date:'2026-12-01',title:'Documentation image alignment',changes:['Center documentation figures inside their image links at every display density, including Sketchfab & Steam Workshop screenshots.']},
 {version:'1.1.13',date:'2026-12-01',title:'Community links',changes:['The title bar links to Sketchfab (upload models and link them to Steam), GitHub (upload and access your models) and Discord. Links open in a new tab.','New manual page Sketchfab & Steam Workshop: export an OBJ, host it on Sketchfab, and attach it to a Steam Workshop item.']},
 {version:'1.1.12',date:'2026-12-01',title:'Restore defaults everywhere',changes:['Adjustable settings across Preferences, viewport popovers, export dialogs, Weapon Coverage, Turret Studio, turret cameras, socket display, scene states and the paint toolbar show a restore-default icon beside modified values. Restore returns that setting to its factory default. Keymap Reset now uses the same icon.']},
 {version:'1.1.11',date:'2026-12-01',title:'Blueprint field defaults',changes:['Modified blueprint settings show a restore-default icon beside their value. Restore returns that field to its factory default.']},
 {version:'1.1.10',date:'2026-12-01',title:'Standalone turret line drawings',changes:['Exports use complete shaders rather than temporary loading shaders, fixing shaded standalone turrets when Line drawing is selected.']},
 {version:'1.1.9',date:'2026-12-01',title:'Blueprint interaction',changes:['Keep preview geometry alive while customizing blueprints and reduce drag render resolution; restore full preview quality on release.']},
 {version:'1.1.8',date:'2026-12-01',title:'Blueprint appearance',changes:['Choose Line drawing or Shaded model. Ship line drawings show mounted turret contours without block-edge clutter; standalone turrets retain full line detail.']},
 {version:'1.1.7',date:'2026-12-01',title:'Properties tab switching',changes:['Switch Properties tabs without recreating the 3D viewport.']},
 {version:'1.1.6',date:'2026-12-01',title:'Components icon',changes:['Replaced the Properties Components icon with the supplied chip silhouette.']},
 {version:'1.1.5',date:'2026-12-01',title:'Documentation image enlargement',changes:['Click any manual image to open an enlarged view. Large images use the available window, and small control captures are magnified.']},
 {version:'1.1.4',date:'2026-12-01',title:'Palette icons',changes:['Replaced Paint palettes and Model Palette icons with the supplied silhouettes and refreshed their documentation.']},
 {version:'1.1.3',date:'2026-12-01',title:'Selection-following inspector',changes:['Removed Pin attachment inspector. Properties follows the current attachment selection, including saved layouts that previously contained a pin.']},
 {version:'1.1.2',date:'2026-12-01',title:'Contextual asset organization',changes:['Right-click folders, assets, or empty library space for contextual actions on Turrets and Components. Empty folders are saved; deleting a folder moves its contents up one level.']},
 {version:'1.1.1',date:'2026-12-01',title:'Duplicate import notice',changes:['Duplicate XML imports show a dialog naming the existing asset and its clickable library location. Selecting the location opens its folder and selects the asset.']},
 {version:'1.1.0',date:'2026-12-01',title:'Workflow and stability refinements',changes:[
  'Canonical is now the normal renderer; Legacy remains a deprecated compatibility/recovery option.',
  'Viewport Overlays can toggle all axes together or each axis separately.',
  'Developer Mode controls developer tools in the reorganized Help menu.',
  'Preferences search recognizes zero thickness and 0 thickness.',
  'Turret assets can be moved into folders by dragging; duplicate imports offer a direct link to the existing asset.',
  'Removing a turret asset used by the current model requires confirmation.',
  'Fixed a turret-profile error caused by viewport teardown during model/project changes.',
  'Added separate patch notes and reverse-chronological About history; clicking outside About closes it.',
  'Documentation examples use Tachi and the small Mining Laser turret, with Workshop links.'
 ]}
];
