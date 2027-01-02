// Matemática pura clima→mar/estrelas (extraída de js/main.js, issue #114).
// Sem DOM e sem THREE — determinística e testável via Node.

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;

export function seaWeatherParams({
  mode,
  night,
  cameraY,
  overcast,
  intensity,
  dayExposure,
  nightExposure,
}) {
  const oc = (mode === 'real' && !night && cameraY >= 2)
    ? clamp01(overcast ?? 0)
    : 0;
  const rain = mode === 'real' ? clamp01(intensity ?? 0) : 0;
  const starFade = 1 - rain;
  const exposure = night ? nightExposure : lerp(dayExposure, 0.48, oc);
  const distortionScale = night ? 3.2 : lerp(7.5, 15, oc);
  return { oc, starFade, exposure, distortionScale };
}
