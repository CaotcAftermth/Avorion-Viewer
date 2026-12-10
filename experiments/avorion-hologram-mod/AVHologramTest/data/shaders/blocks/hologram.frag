// Avorion Viewer hologram experiment. No new uniforms or vertex attributes.
// Modes: 0 native baseline, 1 emission only, 2 opacity only, 3 combined, 4 magenta diagnostic.
// Self-contained fragment outputs. Relative includes resolve inside the mod,
// not against the base game's shader directory.
#ifdef HIGH
layout(location = 0) out vec4 outFragColor;
#ifdef DEFERRED
layout(location = 1) out vec4 outNormalColor;
layout(location = 2) out vec4 outPositionColor;
#endif
#else
out vec4 outFragColor;
#endif
#define AV_TEST_MODE 3
#define AV_HOLOGRAM_GLOW 1.5
#define AV_HOLOGRAM_OPACITY 0.5

in vec4 color;
in vec3 position;
in vec3 normal;

void main()
{
#if AV_TEST_MODE == 4
    outFragColor = vec4(1.0, 0.0, 1.0, 1.0);
#else
    float gain = 1.0;
    float alpha = 1.0;
#if AV_TEST_MODE == 1 || AV_TEST_MODE == 3
    // Viewer base emission at Glow Strength 1; native bloom remains in charge.
    gain = 0.5 + max(0.0, AV_HOLOGRAM_GLOW);
#endif
#if AV_TEST_MODE == 2 || AV_TEST_MODE == 3
    // Experimental: shader alpha alone cannot change native render-pass routing.
    alpha = clamp(color.a * AV_HOLOGRAM_OPACITY, 0.0, 1.0);
#endif
    outFragColor = vec4(color.rgb * gain, alpha);
#endif
#if defined(DEFERRED)
    // Keep the game's geometry-buffer contract intact.
    outNormalColor = vec4(normal, 0.0);
    outPositionColor = vec4(position, gl_FragCoord.z / gl_FragCoord.w);
#endif
}
