# 1.1.12 — Restore defaults everywhere

- Adjustable settings throughout the viewer now show the restore-default icon to the right of the value when it differs from its factory default. Clicking it restores that setting alone through the control's normal update path; the icon then disappears.
- Covered: Preferences (including World and Shaders in Properties), viewport Overlays and Shading popovers and the View sidebar panel, 3D Model Export, Image Export, Weapon Coverage, Turret Studio preview settings, turret camera preset adjustments, turret showcase and animation-export settings, socket display colors and opacity, scene Engine State and Thruster Preview, and the paint toolbar's brush radius.
- Keymap bindings replace the always-visible **Reset** button with the same icon.
- Unmodified settings keep an invisible slot, so values stay aligned when an icon appears. Automatic Weapon Coverage values (sphere radius, analysis extent) restore to automatic.
- Not included: per-object data with no factory value (socket positions, turret mount transforms, names, block colors), and mode selectors such as Export type.

Shared implementation: `src/restore-default.js`. Blueprint customization keeps its existing restore implementation.

Validation: 710 unit tests pass, including `tests/restore-default.test.mjs`. `tests/restore-defaults.check.mjs` verifies Preferences, the viewport popover, 3D export and image export in a real browser. The existing blueprint, coverage-properties, socket-appearance, camera-settings, welcome and item-view-sidebar browser checks pass. Five other browser checks fail for reasons that predate this change (welcome screen overlay, a removed Component scale field, the four-area turret workspace, transport icon sizing, and a server expected on port 5183).
