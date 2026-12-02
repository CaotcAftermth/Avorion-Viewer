import React, { useMemo } from "react";
import {
  AbsoluteFill,
  Composition,
  Img,
  Sequence,
  getStaticFiles,
  interpolate,
  registerRoot,
  staticFile,
  useCurrentFrame,
} from "remotion";
import defaults from "./launch.json";

const W = 3840,
  H = 2160,
  FPS = 60;
const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" };
const ease = (t) => t * t * (3 - 2 * t);
const image = (folder, file) => staticFile(folder + "/" + file);
const number = (i) => String(i).padStart(4, "0");
function Picture({ src, style = {} }) {
  return (
    <Img
      src={src}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        display: "block",
        ...style,
      }}
    />
  );
}
function Caption({ text, frame, label, accent, hero = false }) {
  const fade = ease(interpolate(frame, [2, 24], [0, 1], clamp));
  return (
    <div
      style={{
        position: "absolute",
        left: 175,
        right: 130,
        bottom: hero ? 145 : 70,
        color: "#f2f3f4",
        fontSize: hero ? 172 : 148,
        fontWeight: 600,
        letterSpacing: "-.043em",
        lineHeight: 1.04,
        opacity: fade,
        transform: "translateY(" + (1 - fade) * 16 + "px)",
      }}
    >
      {label && (
        <div
          style={{
            fontSize: 67,
            letterSpacing: ".065em",
            textTransform: "uppercase",
            color: accent,
            marginBottom: 14,
          }}
        >
          {label}
        </div>
      )}
      {text}
    </div>
  );
}
function Editor({ src, scale = 1 }) {
  return (
    <div
      style={{
        position: "absolute",
        inset: "57px 97px 342px",
        overflow: "hidden",
        border: "2px solid #43505b",
        borderRadius: 18,
        boxShadow: "0 22px 70px #0007",
      }}
    >
      <Picture
        src={src}
        style={{ objectFit: "fill", transform: "scale(" + scale + ")" }}
      />
    </div>
  );
}
function SharePlate({ src, frame, origin = "50% 43%" }) {
  return (
    <div
      style={{
        position: "absolute",
        top: 65,
        left: 145,
        right: 145,
        bottom: 325,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <Img
        src={src}
        style={{
          maxWidth: "100%",
          height: "100%",
          objectFit: "contain",
          filter: "drop-shadow(0 18px 38px #0006)",
          transformOrigin: origin,
          transform: "scale(" + (1 + frame * 0.00018) + ")",
        }}
      />
    </div>
  );
}
function Brand({ brand, folder }) {
  const frame = useCurrentFrame(),
    reveal = ease(interpolate(frame, [0, 19], [0, 1], clamp));
  const words = brand.name.split(" "),
    accent = words.pop();
  return (
    <AbsoluteFill
      style={{
        alignItems: "center",
        justifyContent: "center",
        opacity: reveal,
        color: "#e8e9ea",
        textAlign: "center",
      }}
    >
      <Img
        src={image(folder, "brand.svg")}
        style={{ width: 219, height: 219, marginBottom: 54 }}
      />
      <div
        style={{
          fontSize: 232,
          fontWeight: 750,
          letterSpacing: ".025em",
          lineHeight: 1,
        }}
      >
        {words.join(" ")} <span style={{ color: brand.accent }}>{accent}</span>
      </div>
      <div style={{ fontSize: 145, letterSpacing: "-.025em", marginTop: 64 }}>
        {brand.tagline}
      </div>
      <div style={{ fontSize: 125, color: "#c2c7cd", marginTop: 20 }}>
        {brand.benefits}
      </div>
      <div
        style={{
          width: 154,
          height: 6,
          background: brand.accent,
          margin: "92px 0 40px",
        }}
      />
      <div style={{ fontSize: 116, color: "#d5d9de" }}>{brand.cta}</div>
      <div
        style={{
          fontSize: 163,
          color: brand.accent,
          fontWeight: 600,
          marginTop: 10,
        }}
      >
        {brand.url}
      </div>
    </AbsoluteFill>
  );
}
export function Scene({ config, folder, id }) {
  const f = useCurrentFrame(),
    s = config.scenes.find((x) => x.id === id),
    n = Math.round(s.seconds * FPS),
    u = f / n,
    src = (file) => image(folder, file);
  const hasWorkshopClip = useMemo(
    () =>
      config.workshop.live ??
      getStaticFiles().some(
        (file) => file.name === folder + "/workshop-live/complete.json",
      ),
    [config.workshop.live, folder],
  );
  const base = {
    fontFamily: '"Segoe UI", Arial, sans-serif',
    background: config.brand.background,
    overflow: "hidden",
  };
  let body;
  if (id === "closing")
    return (
      <AbsoluteFill style={base}>
        <Brand brand={config.brand} folder={folder} />
      </AbsoluteFill>
    );
  if (id === "opening")
    body = (
      <>
        <Picture src={src("opening/" + number(f) + ".jpg")} />
        <AbsoluteFill
          style={{
            background:
              "linear-gradient(0deg,rgba(5,10,17,.94),transparent 33%)",
          }}
        />
      </>
    );
  if (id === "explore")
    body = <Editor src={src("explore/" + number(f) + ".jpg")} />;
  if (id === "customize") {
    const files = [
      "paint-before",
      "paint-after",
      "turret-before",
      "turret-after",
      "component-before",
      "component-after",
    ];
    const index = [0.126, 0.34, 0.46, 0.67, 0.79, 1].findIndex(
      (end) => u < end,
    );
    body = <Editor src={src(files[index] + ".jpg")} />;
  }
  if (id === "create") {
    const moving = Math.round(n * 0.62);
    const controlOpacity = ease(
      interpolate(u, [0.12, 0.16, 0.49, 0.53], [0, 1, 1, 0], clamp),
    );
    body =
      f < moving ? (
        <>
          <Picture src={src("turntable/" + number(f) + ".jpg")} />
          <AbsoluteFill
            style={{
              background: "linear-gradient(0deg,#080e18 1%,transparent 28%)",
            }}
          />
          {controlOpacity > 0 ? (
            <Img
              src={src("turntable-goal.png")}
              style={{
                position: "absolute",
                right: 145,
                bottom: 85,
                width: 1380,
                height: "auto",
                opacity: controlOpacity,
                borderRadius: 8,
                boxShadow: "0 12px 45px #0008",
              }}
            />
          ) : null}
        </>
      ) : (
        <div style={{ position: "absolute", inset: "42px 70px 315px" }}>
          <Picture
            src={src("blueprint-sheet.png")}
            style={{ objectFit: "contain" }}
          />
        </div>
      );
  }
  if (id === "share") {
    const name =
      u < 0.32
        ? "export.png"
        : f < Math.ceil(n * 0.55)
          ? "model.png"
          : "workshop.png";
    const onWorkshop = name === "workshop.png",
      views = config.workshop.views;
    const live = onWorkshop && !views?.length && hasWorkshopClip;
    const start = Math.ceil(n * 0.55),
      local = Math.max(0, f - start);
    const index = views?.length
      ? Math.min(
          views.length - 1,
          Math.floor((local * views.length) / (n - start)),
        )
      : 0;
    const shot =
      onWorkshop && views?.length ? views[index].split("/").at(-1) : name;
    body = (
      <SharePlate
        src={src(live ? "workshop-live/" + number(local) + ".jpg" : shot)}
        frame={onWorkshop ? 0 : f}
      />
    );
  }
  const label = {
    explore: u < 0.65 ? "Rendered viewport" : "Block inspector",
    customize:
      u < 0.34 ? "Paint Mode" : u < 0.67 ? "Turret mount" : "Component socket",
    create: u < 0.62 ? "Turntable" : "Orthographic blueprint",
    share: u < 0.32 ? "OBJ export" : u < 0.55 ? "Sketchfab" : "Steam Workshop",
  }[id];
  return (
    <AbsoluteFill style={base}>
      {body}
      <Caption
        text={s.title}
        frame={f}
        label={label}
        accent={config.brand.accent}
        hero={id === "opening"}
      />
    </AbsoluteFill>
  );
}
export function Film({ config, folder, only }) {
  let start = 0;
  return (
    <AbsoluteFill>
      {config.scenes
        .filter((s) => !only || s.id === only)
        .map((s) => {
          const from = start,
            length = Math.round(s.seconds * FPS);
          start += length;
          return (
            <Sequence
              key={s.id}
              name={s.id}
              from={from}
              durationInFrames={length}
            >
              <Scene config={config} folder={folder} id={s.id} />
            </Sequence>
          );
        })}
    </AbsoluteFill>
  );
}
const meta = ({ props }) => ({
  durationInFrames: props.config.scenes
    .filter((s) => !props.only || s.id === props.only)
    .reduce((n, s) => n + Math.round(s.seconds * FPS), 0),
});
function Root() {
  return (
    <>
      {["Launch", ...defaults.scenes.map((s) => s.id)].map((id) => (
        <Composition
          key={id}
          id={id}
          component={Film}
          width={W}
          height={H}
          fps={FPS}
          durationInFrames={1800}
          calculateMetadata={meta}
          defaultProps={{
            config: defaults,
            folder: "launch",
            only: id === "Launch" ? null : id,
          }}
        />
      ))}
    </>
  );
}
registerRoot(Root);
