/* =========================================================================
   shaders.js — all GLSL for the scene
   ========================================================================= */
(function (global) {
  'use strict';

  /* ------------------------------------------------------------ shared chunk */
  const SKY = /* glsl */`
uniform vec3  uSunDir;      // direction TO the sun
uniform vec3  uSunColor;
uniform vec3  uZenith;
uniform vec3  uHorizon;
uniform vec3  uHaze;
uniform float uTime;
uniform float uNight;       // 0 day .. 1 night
uniform float uCloud;       // coverage
uniform vec3  uCloudShade;
uniform vec3  uCloudLit;
uniform float uWind;

float hash21(vec2 p){
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float hash31(vec3 p){
  p = fract(p * 0.3183099 + vec3(0.11, 0.17, 0.13));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float vnoise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i), b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0)), d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
const mat2 FM = mat2(1.62, 1.18, -1.18, 1.62);
float fbm(vec2 p, int oct){
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 6; i++){
    if (i >= oct) break;
    v += a * vnoise(p);
    p = FM * p; a *= 0.5;
  }
  return v;
}

float cloudField(vec3 d, float sharp){
  if (d.y < 0.004) return 0.0;
  vec2 cp = d.xz / max(d.y, 0.055);
  cp = cp * 0.30 + vec2(uTime * 0.0042 * (0.6 + uWind), uTime * 0.0016);
  float n = fbm(cp * 1.35, 5);
  float n2 = fbm(cp * 2.7 + 11.0, 4);
  n = n * 0.78 + n2 * 0.22;
  float cov = smoothstep(uCloud, uCloud + sharp, n);
  // fade clouds out at the horizon and right above it
  cov *= smoothstep(0.02, 0.20, d.y);
  cov *= 1.0 - smoothstep(0.55, 0.98, d.y) * 0.35;
  return cov;
}

vec3 skyColor(vec3 dir, float sunDiscGain){
  vec3 d = normalize(dir);
  float y = d.y;
  float up = clamp(y, 0.0, 1.0);
  vec3 col = mix(uHorizon, uZenith, pow(up, 0.42));
  // ground haze below horizon
  col = mix(uHaze * 0.92, col, smoothstep(-0.12, 0.045, y));

  float sd = max(dot(d, uSunDir), 0.0);

  // stars at night
  if (uNight > 0.001){
    vec3 sp = d * 140.0;
    vec3 ip = floor(sp);
    float r = hash31(ip);
    float star = smoothstep(0.9975, 0.9995, r) * smoothstep(0.02, 0.30, y);
    float tw = 0.65 + 0.35 * sin(uTime * 2.3 + r * 90.0);
    col += vec3(0.85, 0.9, 1.0) * star * tw * uNight * 1.6;
  }

  // sun disc + halo
  float disc = smoothstep(0.99955, 0.99985, sd);
  float halo = pow(sd, 900.0) * 0.7 + pow(sd, 60.0) * 0.22 + pow(sd, 7.0) * 0.09;
  col += uSunColor * (disc * 22.0 + halo * 2.4) * sunDiscGain;

  // clouds
  float cov = cloudField(d, 0.26);
  if (cov > 0.001){
    // fake self-shadowing: sample density slightly toward the sun
    vec3 dl = normalize(d + uSunDir * 0.16);
    float cov2 = cloudField(dl, 0.26);
    float lit = clamp(cov - cov2 * 0.85 + 0.30, 0.0, 1.0);
    vec3 ccol = mix(uCloudShade, uCloudLit, lit * lit);
    ccol += uSunColor * pow(sd, 12.0) * 0.35 * lit;
    col = mix(col, ccol, cov * (0.55 + 0.45 * uDayMix));
  }

  // horizon warm band at low sun
  float band = exp(-abs(y) * 9.0) * pow(max(sd * 0.5 + 0.5, 0.0), 3.0);
  col += uSunColor * band * 0.18;
  return col;
}
`;

  // uDayMix is used above; declare it inside SKY to keep call sites simple
  const SKY_FIX = SKY.replace('uniform float uWind;', 'uniform float uWind;\nuniform float uDayMix;');

  /* --------------------------------------------------------------- solid vs */
  function solidVS(instanced) {
    return /* glsl */`
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec3 aNrm;
layout(location = 2) in vec3 aCol;
layout(location = 3) in vec4 aMat;
${instanced ? `
layout(location = 4) in mat4 aModel;
layout(location = 8) in vec3 aTint;` : `
uniform mat4 uModel;
uniform mat3 uNrmMat;
uniform vec3 uTint;`}
uniform mat4 uVP;
uniform mat4 uLightVP;

out vec3 vWorld;
out vec3 vNrm;
out vec3 vCol;
out vec4 vMat;
out vec3 vTint;

void main(){
  mat4 M = ${instanced ? 'aModel' : 'uModel'};
  mat3 NM = ${instanced ? 'transpose(inverse(mat3(M)))' : 'uNrmMat'};
  vec4 wp = M * vec4(aPos, 1.0);
  vWorld = wp.xyz;
  vNrm = normalize(NM * aNrm);
  vCol = aCol;
  vMat = aMat;
  vTint = ${instanced ? 'aTint' : 'uTint'};
  gl_Position = uVP * wp;
}`;
  }

  /* ------------------------------------------------------------- solid fs */
  const SOLID_FS = /* glsl */`
precision highp float;
in vec3 vWorld;
in vec3 vNrm;
in vec3 vCol;
in vec4 vMat;
in vec3 vTint;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uSkyAmb;
uniform vec3 uGroundAmb;
uniform vec3 uRimColor;
uniform float uFogDensity;
uniform float uFogHeight;
uniform float uShadowStrength;
uniform float uEmissive;      // night-time lamp boost
uniform float uEnvIntensity;
uniform mat4 uLightVP;
uniform highp sampler2DShadow uShadowMap;
uniform float uShadowTexel;

${SKY_FIX}

float shadowFactor(vec3 wpos, vec3 N, float ndl){
  // normal offset, scaled by how grazing the light is
  vec3 wp = wpos + N * (0.006 + 0.022 * (1.0 - clamp(ndl, 0.0, 1.0)));
  vec4 sc = uLightVP * vec4(wp, 1.0);
  vec3 pc = sc.xyz / sc.w * 0.5 + 0.5;
  if (pc.x < 0.002 || pc.x > 0.998 || pc.y < 0.002 || pc.y > 0.998 || pc.z > 1.0) return 1.0;
  float bias = mix(0.00035, 0.00008, ndl);
  float s = 0.0;
  for (int y = -1; y <= 1; y++){
    for (int x = -1; x <= 1; x++){
      vec2 o = vec2(float(x), float(y)) * uShadowTexel;
      s += texture(uShadowMap, vec3(pc.xy + o, pc.z - bias));
    }
  }
  s /= 9.0;
  // fade the shadow out at the edge of the map
  vec2 e = min(pc.xy, 1.0 - pc.xy);
  float edge = smoothstep(0.0, 0.06, min(e.x, e.y));
  return mix(1.0, s, edge);
}

float distGGX(float ndh, float a){
  float a2 = a * a;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d);
}
float smithG(float ndv, float ndl, float a){
  float k = a * 0.5;
  return (ndv / (ndv * (1.0 - k) + k)) * (ndl / (ndl * (1.0 - k) + k));
}

void main(){
  vec3 N = normalize(vNrm);
  vec3 V = normalize(uCamPos - vWorld);
  if (!gl_FrontFacing) N = -N;

  vec3 albedo = vCol * vTint;
  float rough = clamp(vMat.x, 0.035, 1.0);
  float metal = clamp(vMat.y, 0.0, 1.0);
  float a = rough * rough;

  vec3 L = normalize(uSunDir);
  float ndl = dot(N, L);
  float sh = shadowFactor(vWorld, N, max(ndl, 0.0));
  sh = mix(1.0, sh, uShadowStrength);

  // wrapped diffuse keeps soft toy-like shading on feathers
  float wrap = 0.32;
  float diff = max((ndl + wrap) / (1.0 + wrap), 0.0);
  diff *= mix(0.35, 1.0, sh);

  vec3 F0 = mix(vec3(0.045), albedo, metal);
  vec3 diffCol = albedo * (1.0 - metal);

  vec3 col = diffCol * uSunColor * diff;

  // specular
  if (ndl > -0.2){
    vec3 H = normalize(L + V);
    float ndv = max(dot(N, V), 1e-4);
    float ndh = max(dot(N, H), 0.0);
    float vdh = max(dot(V, H), 0.0);
    vec3 F = F0 + (1.0 - F0) * pow(1.0 - vdh, 5.0);
    float D = distGGX(ndh, a);
    float G = smithG(ndv, max(ndl, 1e-4), a);
    float spec = D * G * 0.25 / (ndv * max(ndl, 1e-4) + 1e-4);
    col += uSunColor * F * min(spec, 40.0) * sh * step(0.0, ndl);
  }

  // ambient: hemisphere + sky reflection
  vec3 amb = mix(uGroundAmb, uSkyAmb, N.y * 0.5 + 0.5);
  col += diffCol * amb;

  vec3 R = reflect(-V, N);
  R.y = abs(R.y) * 0.82 + 0.02;
  vec3 env = skyColor(R, 0.35);
  vec3 Fenv = F0 + (max(vec3(1.0 - rough), F0) - F0) * pow(1.0 - max(dot(N, V), 0.0), 5.0);
  col += env * Fenv * uEnvIntensity * (1.0 - rough * 0.72);

  // rim light
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0);
  col += uRimColor * rim * vMat.w * (0.35 + 0.65 * max(ndl * 0.5 + 0.5, 0.0));

  // emissive
  col += albedo * vMat.z * uEmissive;

  // distance fog matched to the sky
  float dist = length(uCamPos - vWorld);
  vec3 vd = normalize(vWorld - uCamPos);
  float hAvg = max((vWorld.y + uCamPos.y) * 0.5, 0.0);
  float dens = uFogDensity * exp(-hAvg / uFogHeight);
  float fog = 1.0 - exp(-pow(dist * dens, 2.0));
  fog = clamp(fog, 0.0, 1.0);
  col = mix(col, skyColor(vd, 0.25), fog);

  fragColor = vec4(col, 1.0);
}`;

  /* ---------------------------------------------------------------- shadow */
  const SHADOW_VS = /* glsl */`
layout(location = 0) in vec3 aPos;
#ifdef INSTANCED
layout(location = 4) in mat4 aModel;
uniform mat4 uModel;
#else
uniform mat4 uModel;
#endif
uniform mat4 uLightVP;
void main(){
#ifdef INSTANCED
  gl_Position = uLightVP * aModel * vec4(aPos, 1.0);
#else
  gl_Position = uLightVP * uModel * vec4(aPos, 1.0);
#endif
}`;
  const SHADOW_FS = /* glsl */`
precision highp float;
void main(){}
`;

  /* ------------------------------------------------------------------- sky */
  const SKY_VS = /* glsl */`
layout(location = 0) in vec2 aPos;
out vec2 vUv;
void main(){
  vUv = aPos;
  gl_Position = vec4(aPos, 1.0, 1.0);
}`;
  const SKY_FS = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform mat4 uInvVP;
uniform vec3 uCamPos;
${SKY_FIX}
void main(){
  vec4 p = uInvVP * vec4(vUv, 1.0, 1.0);
  vec3 dir = normalize(p.xyz / p.w - uCamPos);
  vec3 c = skyColor(dir, 1.0);
  fragColor = vec4(c, 1.0);
}`;

  /* ----------------------------------------------------------------- water */
  const WATER_VS = /* glsl */`
layout(location = 0) in vec2 aXZ;
uniform mat4 uVP;
uniform vec2 uCenter;
uniform float uTime;
uniform float uWind;
uniform float uShoreX;
out vec3 vWorld;
out vec2 vLocal;

const int NWAVES = 5;

void gerstner(vec2 p, float amp, float atten, out vec3 disp, out vec3 nrm){
  disp = vec3(0.0);
  vec3 tang = vec3(1.0, 0.0, 0.0);
  vec3 bino = vec3(0.0, 0.0, 1.0);
  // dir.xy, wavelength, steepness
  vec4 w0 = vec4( 0.98,  0.20, 26.0, 0.34);
  vec4 w1 = vec4( 0.80, -0.60, 15.0, 0.30);
  vec4 w2 = vec4( 0.55,  0.84,  8.5, 0.26);
  vec4 w3 = vec4( 0.98, -0.16,  5.0, 0.22);
  vec4 w4 = vec4( 0.30,  0.95,  2.7, 0.16);
  vec4 ws[5];
  ws[0] = w0; ws[1] = w1; ws[2] = w2; ws[3] = w3; ws[4] = w4;
  for (int i = 0; i < NWAVES; i++){
    vec4 w = ws[i];
    vec2 d = normalize(w.xy);
    float k = 6.2831853 / w.z;
    float c = sqrt(9.81 / k);
    float f = k * dot(d, p) - c * uTime;
    float a = w.w * amp * atten;
    float q = min(1.0, 0.62 / (k * a * float(NWAVES) + 1e-4));
    q = min(q, 0.85);
    float sf = sin(f), cf = cos(f);
    disp.x += q * a * d.x * cf;
    disp.z += q * a * d.y * cf;
    disp.y += a * sf;
    float wa = k * a;
    tang.x += -q * wa * d.x * d.x * sf;
    tang.z += -q * wa * d.x * d.y * sf;
    tang.y +=  wa * d.x * cf;
    bino.x += -q * wa * d.x * d.y * sf;
    bino.z += -q * wa * d.y * d.y * sf;
    bino.y +=  wa * d.y * cf;
  }
  nrm = normalize(cross(bino, tang));
}

void main(){
  vec2 wp = aXZ + uCenter;
  float shoreD = wp.x - uShoreX;
  float atten = smoothstep(-4.0, 34.0, shoreD);
  float amp = 0.55 + 0.85 * uWind;
  vec3 disp, nrm;
  gerstner(wp, amp, atten, disp, nrm);
  vec3 w = vec3(wp.x + disp.x, disp.y, wp.y + disp.z);
  // dive the sheet under the beach so the waterline sits where the sand is,
  // not at the geometric shoreline
  float shoreMask = smoothstep(7.2, 12.0, wp.x);
  w.y = mix(-3.0, w.y, shoreMask);
  vWorld = w;
  vLocal = wp;
  gl_Position = uVP * vec4(w, 1.0);
}`;

  const WATER_FS = /* glsl */`
precision highp float;
in vec3 vWorld;
in vec2 vLocal;
out vec4 fragColor;

uniform vec3 uCamPos;
uniform vec3 uWaterDeep;
uniform vec3 uWaterShallow;
uniform float uFogDensity;
uniform float uFogHeight;
uniform float uShoreX;
uniform float uWaterLineX;
uniform vec3 uSkyAmb;
uniform highp sampler2DShadow uShadowMap;
uniform mat4 uLightVP;
uniform float uShadowTexel;

${SKY_FIX}

const int NWAVES = 5;
vec3 gerstnerN(vec2 p, float amp, float atten, out float height, out float jac){
  vec3 disp = vec3(0.0);
  vec3 tang = vec3(1.0, 0.0, 0.0);
  vec3 bino = vec3(0.0, 0.0, 1.0);
  vec4 ws[5];
  ws[0] = vec4( 0.98,  0.20, 26.0, 0.34);
  ws[1] = vec4( 0.80, -0.60, 15.0, 0.30);
  ws[2] = vec4( 0.55,  0.84,  8.5, 0.26);
  ws[3] = vec4( 0.98, -0.16,  5.0, 0.22);
  ws[4] = vec4( 0.30,  0.95,  2.7, 0.16);
  for (int i = 0; i < NWAVES; i++){
    vec4 w = ws[i];
    vec2 d = normalize(w.xy);
    float k = 6.2831853 / w.z;
    float c = sqrt(9.81 / k);
    float f = k * dot(d, p) - c * uTime;
    float a = w.w * amp * atten;
    float q = min(1.0, 0.62 / (k * a * float(NWAVES) + 1e-4));
    q = min(q, 0.85);
    float sf = sin(f), cf = cos(f);
    disp.y += a * sf;
    float wa = k * a;
    tang.x += -q * wa * d.x * d.x * sf;
    tang.z += -q * wa * d.x * d.y * sf;
    tang.y +=  wa * d.x * cf;
    bino.x += -q * wa * d.x * d.y * sf;
    bino.z += -q * wa * d.y * d.y * sf;
    bino.y +=  wa * d.y * cf;
  }
  jac = 1.0;
  return normalize(cross(bino, tang));
}

float distGGX(float ndh, float a){
  float a2 = a * a;
  float d = ndh * ndh * (a2 - 1.0) + 1.0;
  return a2 / (3.14159265 * d * d);
}

void main(){
  vec3 V = normalize(uCamPos - vWorld);
  float shoreD = vLocal.x - uShoreX;
  float atten = smoothstep(-6.0, 40.0, shoreD);
  float amp = 0.55 + 0.85 * uWind;
  float h, jac;
  vec3 N = gerstnerN(vLocal, amp, atten, h, jac);

  // flatten normal with distance to avoid shimmering aliasing
  float dcam = length(uCamPos.xz - vLocal);
  float detail = 1.0 - smoothstep(40.0, 260.0, dcam);
  N = normalize(mix(vec3(0.0, 1.0, 0.0), N, 0.25 + 0.75 * detail));

  // micro ripple normal
  vec2 rp = vLocal * 1.35 + vec2(uTime * 0.35, uTime * 0.21);
  float rn = fbm(rp, 3) - 0.5;
  N = normalize(N + vec3(rn * 0.10, 0.0, rn * 0.08) * detail);

  vec3 L = normalize(uSunDir);
  vec3 H = normalize(L + V);
  float ndv = max(dot(N, V), 1e-3);
  float ndh = max(dot(N, H), 0.0);
  float fres = 0.02 + 0.84 * pow(1.0 - ndv, 5.0);

  // reflection
  vec3 R = reflect(-V, N);
  R.y = max(R.y, 0.008);
  vec3 refl = skyColor(R, 1.0);

  // body colour
  float depthT = smoothstep(0.0, 130.0, shoreD);
  vec3 body = mix(uWaterShallow, uWaterDeep, depthT);
  // subsurface glow on wave backs facing the sun
  float sss = pow(max(dot(V, -L), 0.0), 3.0) * smoothstep(0.0, 0.9, h / max(amp, 0.001));
  body += uSunColor * sss * 0.16 * vec3(0.35, 0.85, 0.75);

  vec3 col = mix(body, refl, fres);

  // sun glitter
  float spec = distGGX(ndh, 0.075 + 0.10 * (1.0 - detail));
  spec *= distGGX(ndh, 0.30) * 1.4;
  col += uSunColor * spec * fres * 6.0;

  // crest foam
  float crest = smoothstep(0.95, 1.55, h / max(amp * 0.55, 0.001));
  float fnz = fbm(vLocal * 2.2 + vec2(uTime * 0.25, -uTime * 0.16), 3);
  float foam = crest * smoothstep(0.52, 0.82, fnz) * detail * 0.85;

  // shore foam band with run-up, keyed to where the sand actually meets water
  float wl = vLocal.x - uWaterLineX;
  float run = sin(uTime * 0.62 + vLocal.x * 0.05) * 0.9 + sin(uTime * 0.31 + 1.7) * 1.1;
  float band = 1.0 - smoothstep(0.0, 1.9 + run, wl);
  float bandNoise = fbm(vec2(vLocal.y * 0.55, vLocal.x * 0.4) + uTime * 0.18, 4);
  foam += band * smoothstep(0.46, 0.80, bandNoise) * 1.0;
  foam += (1.0 - smoothstep(0.0, 0.9, wl)) * 0.85;
  foam = clamp(foam, 0.0, 1.0);

  vec3 foamCol = mix(vec3(0.62, 0.72, 0.78), vec3(1.0), 0.82) * (uSunColor * 0.45 + uSkyAmb * 0.75);
  col = mix(col, foamCol, foam * 0.88);

  // shadow of the promenade cast onto the water
  vec4 sc = uLightVP * vec4(vWorld, 1.0);
  vec3 pc = sc.xyz / sc.w * 0.5 + 0.5;
  if (pc.x > 0.0 && pc.x < 1.0 && pc.y > 0.0 && pc.y < 1.0 && pc.z < 1.0){
    float s = texture(uShadowMap, vec3(pc.xy, pc.z - 0.0015));
    col *= mix(1.0, 0.55 + 0.45 * s, 0.85);
  }

  // fog into the sky
  float dist = length(uCamPos - vWorld);
  vec3 vd = normalize(vWorld - uCamPos);
  float hAvg = max((vWorld.y + uCamPos.y) * 0.5, 0.0);
  float dens = uFogDensity * exp(-hAvg / uFogHeight);
  float fog = clamp(1.0 - exp(-pow(dist * dens, 2.0)), 0.0, 1.0);
  col = mix(col, skyColor(vd, 0.3), fog);

  fragColor = vec4(col, 1.0);
}`;

  /* ------------------------------------------------------------------ post */
  const QUAD_VS = SKY_VS;

  const BRIGHT_FS = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform float uThreshold;
uniform float uSoft;
void main(){
  vec3 c = texture(uTex, vUv).rgb;
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float knee = uThreshold * uSoft;
  float soft = clamp(l - uThreshold + knee, 0.0, 2.0 * knee);
  soft = soft * soft / (4.0 * knee + 1e-4);
  float w = max(soft, l - uThreshold) / max(l, 1e-4);
  fragColor = vec4(c * clamp(w, 0.0, 1.0), 1.0);
}`;

  const BLUR_FS = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uTex;
uniform vec2 uDir;     // texel-sized direction
void main(){
  vec3 c = texture(uTex, vUv).rgb * 0.227027;
  c += (texture(uTex, vUv + uDir * 1.3846).rgb + texture(uTex, vUv - uDir * 1.3846).rgb) * 0.316216;
  c += (texture(uTex, vUv + uDir * 3.2308).rgb + texture(uTex, vUv - uDir * 3.2308).rgb) * 0.070270;
  fragColor = vec4(c, 1.0);
}`;

  const COMPOSITE_FS = /* glsl */`
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform sampler2D uBloom2;
uniform sampler2D uStreak;
uniform float uBloomStrength;
uniform float uBloomWide;
uniform float uStreakStrength;
uniform float uExposure;
uniform float uVignette;
uniform float uGrain;
uniform float uChroma;
uniform float uTime;
uniform vec3 uLift;
uniform vec3 uGain;
uniform float uSaturation;
uniform float uBars;      // letterbox height (0 = off)
uniform float uSharpen;

vec3 aces(vec3 x){
  const float a = 2.51, b = 0.03, c = 2.43, d = 0.59, e = 0.14;
  return clamp((x * (a * x + b)) / (x * (c * x + d) + e), 0.0, 1.0);
}

float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

void main(){
  vec2 uv = vUv * 0.5 + 0.5;
  vec2 d = uv - 0.5;
  float r2 = dot(d, d);

  // chromatic aberration grows toward the edges
  vec3 col;
  if (uChroma > 0.0){
    vec2 off = d * r2 * uChroma;
    col.r = texture(uScene, uv + off).r;
    col.g = texture(uScene, uv).g;
    col.b = texture(uScene, uv - off).b;
  } else {
    col = texture(uScene, uv).rgb;
  }

  // light sharpen
  if (uSharpen > 0.0){
    vec2 t = vec2(1.0 / 1920.0, 1.0 / 1080.0);
    vec3 blur = texture(uScene, uv + vec2(t.x, 0.0)).rgb + texture(uScene, uv - vec2(t.x, 0.0)).rgb
              + texture(uScene, uv + vec2(0.0, t.y)).rgb + texture(uScene, uv - vec2(0.0, t.y)).rgb;
    col += (col - blur * 0.25) * uSharpen;
  }

  col += texture(uBloom, uv).rgb * uBloomStrength;
  col += texture(uBloom2, uv).rgb * uBloomWide;
  col += texture(uStreak, uv).rgb * uStreakStrength;

  col *= uExposure;
  col = aces(col);

  // grade
  col = clamp(col * uGain + uLift * (1.0 - col), 0.0, 1.0);
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  col = mix(vec3(l), col, uSaturation);

  // vignette
  col *= 1.0 - uVignette * smoothstep(0.16, 0.86, r2 * 1.9);

  // linear -> sRGB for display
  col = clamp(col, 0.0, 1.0);
  col = mix(col * 12.92, 1.055 * pow(col, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));

  // grain
  float g = hash(uv * 1024.0 + fract(uTime) * 91.7) - 0.5;
  col += g * uGrain * (1.0 - 0.7 * l);

  // letterbox
  if (uBars > 0.0001){
    float bar = step(uv.y, uBars) + step(1.0 - uBars, uv.y);
    col *= 1.0 - clamp(bar, 0.0, 1.0);
  }

  fragColor = vec4(col, 1.0);
}`;

  global.SHADERS = {
    SKY_FIX,
    solidVS,
    SOLID_FS,
    SHADOW_VS,
    SHADOW_FS,
    SKY_VS,
    SKY_FS,
    WATER_VS,
    WATER_FS,
    QUAD_VS,
    BRIGHT_FS,
    BLUR_FS,
    COMPOSITE_FS,
  };
})(window);
