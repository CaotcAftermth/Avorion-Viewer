// This module is served only by the loopback production harness.
import { textureLibrary } from "/src/avorion/lib/textures/textureLibrary.js";
import { parseAvorionXml, nativeToView } from "/src/block-model.js";
import { area, split } from "/src/layout.js";
import { ensureViewportOptions } from "/src/viewport-options.js";
import { frameVisibleModel } from "/src/model-framing.js";
import {
  blueprintSettings,
  captureImage,
  imageDefaults,
} from "/src/export/image-options.js";
import { exportImage } from "/src/export/image-pipeline.js";
import { captureKey, evaluateKeyedCamera } from "/src/turrets/camera-keys.js";
import { applyCamera } from "/src/turrets/showcase.js";
import { recordBlockColors } from "/src/color-workshop.js";
import { sceneSockets, surfaceSockets } from "/src/turrets/sockets.js";
import { importTurretXml } from "/src/turrets/core.js";
import { placeTurret, removeTurret } from "/src/turrets/mounts.js";
import {
  componentSetup,
  savedSocket,
  componentSockets,
  importComponent,
} from "/src/components/core.js";
import { assignComponent } from "/src/components/mounting.js";
import { addComponentAsset } from "/src/components/library.js";
import { addTurretAsset } from "/src/turrets/library.js";
import { pickGame } from "/src/game-renderer.js";

const pause = () => new Promise((resolve) => requestAnimationFrame(resolve));
export async function prepare(app, config, input) {
  const { scene, preferences } = app;
  const node = area(),
    inspector = area("properties");
  inspector.propertyTab = "shaders";
  app.workspace().root = split("x", 0.77, node, inspector);
  const view = node.view,
    display = ensureViewportOptions(view);
  Object.assign(preferences.value, {
    pixelRatio: 2,
    shaderAO: 0,
    shaderBloom: 0.18,
    worldEnabled: false,
    thinBlockThreshold: 0.005,
    shaderLight: 1.35,
    shaderAmbient: 0.5,
    shaderAzimuth: -42,
  });
  Object.assign(display, {
    shading: "RENDERED",
    background: "VIEWPORT",
    backgroundColor: "#121d29",
    showOverlays: false,
    showGizmo: false,
    objectOutline: false,
  });
  Object.assign(view, {
    yaw: 1.11,
    pitch: 0.3,
    grid: false,
    showThinBlocks: false,
    projection: "perspective",
  });
  const files = await Promise.all(
    input.names.map(
      async (name) =>
        new File(
          [
            await (
              await fetch("/capture-textures/" + encodeURIComponent(name))
            ).blob(),
          ],
          name,
        ),
    ),
  );
  await textureLibrary.setResolution(512);
  if ((await textureLibrary.loadFiles(files)) !== files.length)
    throw Error("Incomplete texture import");
  if (
    !(await app.openXmlFile(
      new File([input.ship], config.shipName + ".xml", { type: "text/xml" }),
    )) &&
    !scene.loaded
  )
    throw Error("Ship import failed");
  await pause();
  await pause();
  const canvas = document.querySelector('.area[data-editor="viewport"] canvas');
  if (!canvas) throw Error("Viewport missing");
  const rect = canvas.getBoundingClientRect();
  const full = { width: 3840, height: 2160 };
  const keyed = {};
  for (const [name, keys] of Object.entries(config.camera)) {
    const size = name === "explore" ? rect : full;
    const fitted = structuredClone(view);
    [fitted.yaw, fitted.pitch] = keys[0].slice(1, 3);
    frameVisibleModel(scene, fitted, size.width, size.height, {
      frameAllFill: name === "explore" ? 79 : 80,
    });
    keyed[name] = keys.map(([at, yaw, pitch, scale], i) =>
      captureKey(
        { ...fitted, yaw, pitch, zoom: fitted.zoom * scale },
        at,
        null,
        { id: name + i },
      ),
    );
  }
  const cleanView = structuredClone(view);
  const opts = {
    ...imageDefaults(cleanView, 3840, 2160),
    budget: 3072,
    overlays: false,
    gizmos: false,
    grid: false,
    labels: false,
    selection: false,
    dimensions: false,
    background: "solid",
    backgroundColor: "#101923",
  };
  let snapshot;
  const resetSnapshot = () => {
    snapshot = captureImage(scene, cleanView, preferences.value, full);
  };
  resetSnapshot();
  function setCamera(target, track, u) {
    applyCamera(target, evaluateKeyedCamera(u, keyed[track], null));
  }
  function redraw() {
    app.draw();
    return pause().then(pause);
  }
  async function plate(track, u, time) {
    setCamera(cleanView, track, u);
    snapshot.view = cleanView;
    snapshot.time = time;
    snapshot.preferences.shaderAzimuth =
      track === "opening" ? -63 + 29 * u : -40;
    snapshot.preferences.shaderAmbient =
      track === "opening" ? 0.38 + 0.15 * u : 0.54;
    const result = await exportImage(snapshot, opts, {
      encode: false,
      tileLimit: 4096,
    });
    const data = result.canvas.toDataURL("image/jpeg", 0.98).split(",")[1];
    result.canvas.width = 1;
    return data;
  }
  async function explore(u, time) {
    setCamera(view, "explore", u);
    view.imageTime = time;
    await redraw();
  }
  async function inspect() {
    const r = document
      .querySelector('.area[data-editor="viewport"] canvas')
      .getBoundingClientRect();
    const id = pickGame(
      scene,
      view,
      r.width,
      r.height,
      r.width * 0.51,
      r.height * 0.5,
      preferences.value,
    );
    if (!id)
      throw Error("Camera target misses the hull. Adjust the explore camera.");
    inspector.propertyTab = "object";
    display.outlineSelected = true;
    display.showOverlays = true;
    app.selectStructure([id]);
    app.render();
    await redraw();
  }
  function paint() {
    const changes = scene.model.blocks
      .filter((b) => b.color.toLowerCase() === config.paint.from)
      .map((b) => ({ id: b.id, color: config.paint.to }));
    if (!changes.length) throw Error("Paint selector did not match any blocks");
    recordBlockColors(scene, changes, "Repaint panels");
    app.refreshStructure();
    resetSnapshot();
    return changes.length;
  }
  // Pick an exposed socket on the camera-facing side, with an explicit ID override for other assets.
  const sockets = sceneSockets(scene).filter((s) => s.fitSize >= 0.5);
  const candidates = sockets
    .filter((s) => s.normal[0] > 0.8)
    .sort((a, b) => b.fitSize - a.fitSize || b.position[0] - a.position[0]);
  const turretSocket =
    sockets.find((s) => s.id === config.turretSocket) ||
    candidates[0] ||
    sockets[0];
  if (!turretSocket) throw Error("Ship needs an exposed turret socket");
  const turret = await addTurretAsset(
    importTurretXml(input.turret, config.turretName, "showcase-turret"),
  );
  const current = scene.model.turretMounts?.find(
    (m) => m.socketId === turretSocket.id,
  );
  if (current) removeTurret(scene, turretSocket.id);
  function detail(socket, magnitude) {
    Object.assign(view, {
      target: nativeToView(socket.position),
      yaw: 1.24,
      pitch: 0.36,
      panX: 0,
      panY: 0,
      zoom: magnitude,
      projection: "perspective",
    });
    view.imageTime = 9;
    app.draw();
  }
  function attachTurret() {
    const instance = placeTurret(
      scene,
      turret,
      turretSocket,
      Math.min(turretSocket.fitSize, 3),
      turret.sourceSize || 0.5,
    );
    scene.selectedTurretId = instance.id;
    app.refreshStructure();
    resetSnapshot();
  }
  const componentXml =
    input.component ||
    new XMLSerializer().serializeToString(
      new DOMParser()
        .parseFromString(input.ship, "application/xml")
        .querySelector(config.component.extract),
    );
  let asset = importComponent(
    componentXml,
    config.component.name,
    "showcase-component",
  );
  const underside = [...asset.blocks].sort(
    (a, b) => a.position.y - a.size.y / 2 - (b.position.y - b.size.y / 2),
  )[0];
  const primary = surfaceSockets(underside).sort(
    (a, b) => a.normal[1] - b.normal[1],
  )[0];
  asset.sockets = [
    {
      id: "primary",
      blockId: underside.id,
      name: "Primary",
      position: primary.position,
      rotation: primary.rotation,
    },
  ];
  asset.attachmentSocketId = "primary";
  asset.attachment = {
    position: primary.position,
    rotation: surfaceSockets(underside).sort(
      (a, b) => b.normal[1] - a.normal[1],
    )[0].rotation,
  };
  asset = await addComponentAsset(asset);
  const mountBlock =
    scene.model.blocks.find((b) => b.id === config.component.blockId) ||
    [...scene.model.blocks]
      .filter((b) => b.size.x > 0.7 && b.size.z > 0.7)
      .sort(
        (a, b) => b.position.y + b.size.y / 2 - (a.position.y + a.size.y / 2),
      )[0];
  const top = surfaceSockets(mountBlock).sort(
    (a, b) => b.normal[1] - a.normal[1],
  )[0];
  const saved = savedSocket(scene.model, top, asset.name);
  const setup = componentSetup(scene.model);
  scene.model.componentSetup = { ...setup, sockets: [...setup.sockets, saved] };
  const port = componentSockets(scene).find((s) => s.id === saved.id);
  function attachComponent() {
    scene.model.componentSetup = assignComponent(scene, asset, port);
    scene.appearanceRevision++;
    scene.selectedComponentMountId =
      scene.model.componentSetup.mounts.at(-1).id;
    app.refreshStructure();
    resetSnapshot();
  }
  async function blueprint() {
    const settings = blueprintSettings();
    Object.assign(settings.single, {
      dimensions: true,
      dimensionCage: false,
      dimensionFontSize: 38,
    });
    const o = {
      ...imageDefaults(cleanView, 3840, 2160, "blueprint"),
      camera: "right",
      shipName: config.shipName,
      dimensions: true,
      blueprintSettings: settings,
      titleBlock: true,
      backgroundColor: "#122c42",
      budget: 3072,
    };
    const result = await exportImage(snapshot, o, { tileLimit: 4096 });
    return result.canvas.toDataURL("image/png").split(",")[1];
  }
  return {
    plate,
    explore,
    inspect,
    paint,
    attachTurret,
    attachComponent,
    blueprint,
    redraw,
    turretDetail: () => detail(turretSocket, 0.55),
    componentDetail: () => {
      detail(port, 0.95);
      view.pitch = 0.94;
    },
    tab: (name) => {
      inspector.propertyTab = name;
      app.render();
    },
    view,
    scene,
    resetInspection: () => {
      display.showOverlays = false;
      scene.selectedIds.clear();
      scene.selectedId = null;
      scene.selected = false;
      inspector.propertyTab = "shaders";
      app.render();
    },
    info: {
      blocks: scene.model.blocks.length,
      textures: textureLibrary.loadedCount,
      socket: turretSocket.id,
      componentBlocks: asset.blocks.length,
    },
  };
}
