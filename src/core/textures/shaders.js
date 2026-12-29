import { THREE } from '../../engine/three.js';

// Shared atmospheric uniforms for Rayleigh/Mie Fresnel reflections on vehicles & glass
export const atmoUniforms = {
  uAtmoSunDir: { value: new THREE.Vector3(0.4, 0.55, -0.6).normalize() },
  uAtmoSunCol: { value: new THREE.Color(0xfff1d6) },
  uAtmoSkyCol: { value: new THREE.Color(0x60a5fa) },
  uAtmoStrength: { value: 1.0 },
  uRoadWetness: { value: 0.0 },
  uRoadOffsetZ: { value: 0.0 },
  uSnowAmt: { value: 0.0 },
  uInTunnel: { value: 0.0 },
  uLampOn: { value: 0.0 },
  uUseCubeRefl: { value: 0.0 }
};

export function attachAtmosphereRim(mat) {
  const au = atmoUniforms;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uAtmoSunDir = au.uAtmoSunDir;
    shader.uniforms.uAtmoSunCol = au.uAtmoSunCol;
    shader.uniforms.uAtmoSkyCol = au.uAtmoSkyCol;
    shader.uniforms.uAtmoStrength = au.uAtmoStrength;
    shader.uniforms.uAtmoStrength = au.uAtmoStrength;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vAtmoWorldPos;
varying vec3 vAtmoWorldNorm;`
    ).replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
vAtmoWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vAtmoWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vAtmoWorldNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vAtmoWorldNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform vec3 uAtmoSunDir;
uniform vec3 uAtmoSunCol;
uniform vec3 uAtmoSkyCol;
uniform float uAtmoStrength;
varying vec3 vAtmoWorldPos;
varying vec3 vAtmoWorldNorm;`
    ).replace(
      '#include <dithering_fragment>',
      `vec3 _atmoV = normalize(cameraPosition - vAtmoWorldPos);
      vec3 _atmoN = normalize(vAtmoWorldNorm);
      float _fresnel = pow(1.0 - max(dot(_atmoN, _atmoV), 0.0), 3.2);
      vec3 _refl = reflect(-_atmoV, _atmoN);
      float _rayleigh = clamp(_refl.y * 0.5 + 0.5, 0.0, 1.0);
      float _mie = pow(max(dot(_refl, uAtmoSunDir), 0.0), 10.0);
      vec3 _atmoCol = uAtmoSkyCol * _fresnel * (0.42 + 0.62 * _rayleigh) + uAtmoSunCol * _mie * (_fresnel * 1.15 + 0.18);
      gl_FragColor.rgb += _atmoCol * uAtmoStrength;
      #include <dithering_fragment>`
    );
  };
  mat.customProgramCacheKey = () => 'citydrive-atmo-rim-v1';
  return mat;
}

export function attachRoadShader(mat) {
  const au = atmoUniforms;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uAtmoSunDir = au.uAtmoSunDir;
    shader.uniforms.uAtmoSunCol = au.uAtmoSunCol;
    shader.uniforms.uAtmoSkyCol = au.uAtmoSkyCol;
    shader.uniforms.uRoadWetness = au.uRoadWetness;
    shader.uniforms.uSnowAmt = au.uSnowAmt;
    shader.uniforms.uRoadOffsetZ = au.uRoadOffsetZ;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vRdWPos;
varying vec3 vRdWNorm;`
    ).replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
vRdWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vRdWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vRdWNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vRdWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform vec3 uAtmoSunDir;
uniform vec3 uAtmoSunCol;
uniform vec3 uAtmoSkyCol;
uniform float uRoadWetness;
uniform float uRoadOffsetZ;
uniform float uSnowAmt;
varying vec3 vRdWPos;
varying vec3 vRdWNorm;
float _rdHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float _rdNoise(vec2 p) {
vec2 i = floor(p); vec2 f = fract(p);
f = f * f * (3.0 - 2.0 * f);
return mix(mix(_rdHash(i), _rdHash(i + vec2(1.0, 0.0)), f.x),
           mix(_rdHash(i + vec2(0.0, 1.0)), _rdHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`
    ).replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      if (uSnowAmt > 0.002) {
        float _swx = vRdWPos.x;
        float _swz = vRdWPos.z + uRoadOffsetZ;
        float _snN = _rdNoise(vec2(_swx * 0.28, _swz * 0.11)) * 0.6 + _rdNoise(vec2(_swx * 0.72, _swz * 0.34)) * 0.4;
        // Tires carve dark slushy tracks in the center lanes while shoulders & median build thick snow
        float _laneTr = exp(-pow(abs(abs(_swx) - 2.2) / 0.92, 2.0)) + exp(-pow(abs(abs(_swx) - 6.0) / 0.92, 2.0));
        float _edgeBias = smoothstep(5.5, 10.6, abs(_swx)) * 0.55 + smoothstep(0.95, 0.0, abs(_swx)) * 0.35;
        float _cov = clamp((_snN * 0.75 + _edgeBias - _laneTr * 0.42) * 1.45, 0.0, 1.0);
        float _snowMask = smoothstep(0.0, 1.0, uSnowAmt) * mix(0.28, 0.96, _cov);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.89, 0.95), _snowMask);
      }`
    ).replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      // Mudlock-63 asphalt micro-variation: polished tire tracks + damp FBM patches
      float _wx = vRdWPos.x;
      float _wz = vRdWPos.z + uRoadOffsetZ;
      float _patch = _rdNoise(vec2(_wx * 0.22, _wz * 0.06)) * 0.65 + _rdNoise(vec2(_wx * 0.55, _wz * 0.16)) * 0.35;
      float _track = exp(-pow(abs(abs(_wx) - 2.2) / 0.85, 2.0)) + exp(-pow(abs(abs(_wx) - 6.0) / 0.85, 2.0));
      float _dampMask = smoothstep(0.46, 0.78, _patch) * (0.28 + 0.72 * uRoadWetness);
      roughnessFactor = clamp(roughnessFactor - _track * 0.18 - _dampMask * 0.52 - uRoadWetness * 0.22 + uSnowAmt * 0.45, 0.07, 0.96);`
    ).replace(
      '#include <dithering_fragment>',
      `// Wet darkening + crisp grazing Fresnel sky/sun sheen along polished asphalt lanes
      vec3 _rdV = normalize(cameraPosition - vRdWPos);
      vec3 _rdN = normalize(vRdWNorm);
      float _rdFres = pow(1.0 - max(dot(_rdN, _rdV), 0.0), 3.6);
      vec3 _rdRefl = reflect(-_rdV, _rdN);
      float _rdSun = pow(max(dot(_rdRefl, normalize(uAtmoSunDir)), 0.0), 22.0);
      float _rdWx = vRdWPos.x;
      float _rdWz = vRdWPos.z + uRoadOffsetZ;
      float _rdP = smoothstep(0.48, 0.80, _rdNoise(vec2(_rdWx * 0.22, _rdWz * 0.06)));
      float _rdTr = clamp(exp(-pow(abs(abs(_rdWx) - 2.2) / 0.9, 2.0)) + exp(-pow(abs(abs(_rdWx) - 6.0) / 0.9, 2.0)), 0.0, 1.0);
      float _wetAmt = max(uRoadWetness * 0.92, _rdP * 0.22);
      gl_FragColor.rgb *= (1.0 - _wetAmt * 0.30);
      float _sheen = _rdFres * (0.14 + _rdTr * 0.18 + _wetAmt * 0.36);
      gl_FragColor.rgb += (uAtmoSkyCol * _sheen * 0.55 + uAtmoSunCol * _rdSun * (0.12 + _rdTr * 0.18 + _wetAmt * 0.45));
      #include <dithering_fragment>`
    );
  };
  mat.customProgramCacheKey = () => 'citydrive-mudlock-road-v2';
  return mat;
}

export function attachClearcoatHorizon(mat) {
  const au = atmoUniforms;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uAtmoSunDir = au.uAtmoSunDir;
    shader.uniforms.uAtmoSunCol = au.uAtmoSunCol;
    shader.uniforms.uAtmoSkyCol = au.uAtmoSkyCol;
    shader.uniforms.uAtmoStrength = au.uAtmoStrength;
    shader.uniforms.uRoadWetness = au.uRoadWetness;
    shader.uniforms.uRoadOffsetZ = au.uRoadOffsetZ;
    shader.uniforms.uInTunnel = au.uInTunnel;
    shader.uniforms.uLampOn = au.uLampOn;
    shader.uniforms.uUseCubeRefl = au.uUseCubeRefl;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vCcWPos;
varying vec3 vCcWNorm;`
    ).replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
vCcWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vCcWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vCcWNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vCcWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform vec3 uAtmoSunDir;
uniform vec3 uAtmoSunCol;
uniform vec3 uAtmoSkyCol;
uniform float uAtmoStrength;
uniform float uRoadWetness;
uniform float uRoadOffsetZ;
uniform float uInTunnel;
uniform float uLampOn;
uniform float uUseCubeRefl;
varying vec3 vCcWPos;
varying vec3 vCcWNorm;`
    ).replace(
      '#include <dithering_fragment>',
      `// Glossy dual-lobe automotive clearcoat + live scrolling overhead lamp/tunnel bar reflections!
      vec3 _ccV = normalize(cameraPosition - vCcWPos);
      vec3 _ccN = normalize(vCcWNorm);
      float _ccNdotV = max(dot(_ccN, _ccV), 0.0);
      float _ccF = 0.06 + 0.94 * pow(1.0 - _ccNdotV, 3.2);
      vec3 _ccR = reflect(-_ccV, _ccN);

      // 1) Daylight sky, sharp horizon band & crisp sun specular glint (gated by uAtmoStrength)
      float _ccHoriz = exp(-pow((_ccR.y - 0.05) / 0.10, 2.0));
      float _ccSky = smoothstep(-0.02, 0.48, _ccR.y);
      float _ccSunTight = pow(max(dot(_ccR, normalize(uAtmoSunDir)), 0.0), 110.0);
      float _ccSunWide  = pow(max(dot(_ccR, normalize(uAtmoSunDir)), 0.0), 18.0);
      vec3 _ccEnv = mix(vec3(0.03, 0.05, 0.09), uAtmoSkyCol * 1.45, _ccSky);
      _ccEnv += mix(uAtmoSkyCol, vec3(1.0, 0.97, 0.90), 0.65) * _ccHoriz * 0.95;
      vec3 _dayCoat = (_ccEnv * _ccF * 0.68 + uAtmoSunCol * (_ccSunTight * 1.8 + _ccSunWide * 0.32)) * clamp(uAtmoStrength, 0.0, 1.0);

      // 2) Live rolling overhead Tunnel ceiling lamp bars (14m pitch) stretching over the glossy hood & roof!
      float _upRefl = smoothstep(0.05, 0.75, _ccR.y);
      float _zPhaseTun = fract(vCcWPos.z / 14.0 + 0.5) - 0.5;
      float _tunBar = exp(-pow(_zPhaseTun * 4.8, 2.0));
      float _tunLane = smoothstep(0.75, 0.1, abs(fract((_ccR.x + 0.5) * 1.2) - 0.5));
      vec3 _tunCoat = vec3(1.0, 0.76, 0.42) * _tunBar * _upRefl * (0.55 + 0.85 * _ccF) * (0.65 + 0.55 * _tunLane) * uInTunnel;

      // 3) Night / Rain city streetlight ribbons gliding over curved paint
      float _zPhaseCity = fract(vCcWPos.z / 20.0 + 0.5) - 0.5;
      float _cityBar = exp(-pow(_zPhaseCity * 4.2, 2.0));
      vec3 _cityCoat = vec3(1.0, 0.82, 0.52) * _cityBar * _upRefl * (0.45 + 0.75 * _ccF) * uLampOn * (1.0 - uInTunnel) * 0.68;

      // 4) Extra crisp wet clearcoat sheen in rain
      float _wetSheen = uRoadWetness * _ccF * 0.28 * clamp(uAtmoStrength + uLampOn + uInTunnel, 0.0, 1.0);
      float _fakeScale = mix(1.0, 0.22, clamp(uUseCubeRefl, 0.0, 1.0));
      gl_FragColor.rgb += (_dayCoat * _fakeScale + _tunCoat * _fakeScale + _cityCoat * _fakeScale + vec3(0.78, 0.88, 1.0) * _wetSheen);
      #include <dithering_fragment>`
    );
  };
  mat.customProgramCacheKey = () => 'citydrive-mudlock-clearcoat-v4';
  return mat;
}

// Weather-reactive shader for concrete curbs & sidewalks (wet darkening/sheen in rain, snow cap on top!)
export function attachCurbWeatherShader(mat) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRoadWetness = atmoUniforms.uRoadWetness;
    shader.uniforms.uSnowAmt = atmoUniforms.uSnowAmt;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vCurbWN;
varying vec3 vCurbWP;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
vCurbWN = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vCurbWN = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif

vCurbWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vCurbWP = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif
`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uRoadWetness;
uniform float uSnowAmt;
varying vec3 vCurbWN;
varying vec3 vCurbWP;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        // Subtle world-space tonal break so curbs never look like flat repeating plastic
        float cwN = fract(sin(dot(floor(vCurbWP.xz * 0.45), vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= (0.93 + 0.14 * cwN);
        // Rain: darken porous stone & concrete realistically
        diffuseColor.rgb *= mix(1.0, 0.50, uRoadWetness);
        // Snow: blanket upward-facing curb tops & sidewalks with patchy snow
        float upFace = smoothstep(0.45, 0.85, vCurbWN.y);
        float sPatch = smoothstep(0.18, 0.78, fract(sin(dot(vCurbWP.xz * 0.35, vec2(41.1, 17.7))) * 14375.8));
        float snowMask = uSnowAmt * upFace * (0.68 + 0.32 * sPatch);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.88, 0.92, 0.97), snowMask);
        // Slight frost dust along vertical upper lip
        float frostEdge = uSnowAmt * smoothstep(0.0, 0.45, vCurbWN.y) * 0.25;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.84, 0.89, 0.95), frostEdge);
      `)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        float upR = smoothstep(0.45, 0.85, vCurbWN.y);
        // Wet stone gleams in rain (especially horizontal top)
        roughnessFactor = mix(roughnessFactor, mix(0.28, 0.12, upR), uRoadWetness);
        // Snow is matte powdery diffuse
        roughnessFactor = mix(roughnessFactor, 0.92, uSnowAmt * upR);
      `);
  };
  mat.customProgramCacheKey = () => 'curbWeatherV1';
  return mat;
}

export function attachMountainShader(mat, isSoil) {
  const au = atmoUniforms;
  mat.onBeforeCompile = shader => {
    shader.uniforms.uRoadWetness = au.uRoadWetness;
    shader.uniforms.uSnowAmt = au.uSnowAmt;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
varying vec3 vMtWPos;
varying vec3 vMtWNorm;
varying float vMtLocalY;`
    ).replace(
      '#include <worldpos_vertex>',
      `#include <worldpos_vertex>
vMtLocalY = transformed.y;
vMtWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
#ifdef USE_INSTANCING
vMtWPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;
#endif

vMtWNorm = normalize(mat3(modelMatrix) * objectNormal);
#ifdef USE_INSTANCING
vMtWNorm = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * (objectNormal / vec3(dot(instanceMatrix[0].xyz, instanceMatrix[0].xyz), dot(instanceMatrix[1].xyz, instanceMatrix[1].xyz), dot(instanceMatrix[2].xyz, instanceMatrix[2].xyz))));
#endif
`
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <common>',
      `#include <common>
uniform float uRoadWetness;
uniform float uSnowAmt;
varying vec3 vMtWPos;
varying vec3 vMtWNorm;
varying float vMtLocalY;
float _mtHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float _mtNoise(vec2 p) {
vec2 i = floor(p); vec2 f = fract(p);
f = f * f * (3.0 - 2.0 * f);
return mix(mix(_mtHash(i), _mtHash(i + vec2(1.0, 0.0)), f.x),
           mix(_mtHash(i + vec2(0.0, 1.0)), _mtHash(i + vec2(1.0, 1.0)), f.x), f.y);
}`
    ).replace(
      '#include <color_fragment>',
      isSoil ? `#include <color_fragment>
      vec3 _sN = normalize(vMtWNorm);
      float _sUp = clamp(_sN.y, 0.0, 1.0);
      float _sn1 = _mtNoise(vMtWPos.xz * 0.28);
      vec3 _soilBase = mix(vec3(0.26, 0.20, 0.14), vec3(0.36, 0.29, 0.21), _sn1);
      float _sWet = uRoadWetness * (1.0 - uSnowAmt * 0.8);
      _soilBase *= (1.0 - _sWet * 0.42); // dark rich wet mud/earth during rain!
      float _sSnow = clamp(uSnowAmt * smoothstep(0.15, 0.55, _sUp + (_sn1 - 0.5) * 0.2), 0.0, 1.0);
      diffuseColor.rgb = mix(_soilBase, vec3(0.88, 0.92, 0.97), _sSnow * 0.92);`
      : `#include <color_fragment>
      vec3 _mN = normalize(vMtWNorm);
      float _up = clamp(_mN.y, 0.0, 1.0);
      float _n1 = _mtNoise(vMtWPos.xz * 0.16);
      float _n2 = _mtNoise(vMtWPos.xz * 0.48 + vec2(4.1, 7.3));
      float _strata = 0.5 + 0.5 * sin(vMtWPos.y * 0.72 + _n1 * 4.0);
      vec3 _cliffDark = vec3(0.22, 0.26, 0.31);
      vec3 _cliffWarm = vec3(0.41, 0.38, 0.34);
      vec3 _rockCol = mix(_cliffDark, _cliffWarm, _strata * 0.5 + _n2 * 0.35);
      float _mossMask = smoothstep(0.50, 0.84, _up) * smoothstep(1.2, -0.2, vMtLocalY);
      vec3 _mossCol = mix(vec3(0.17, 0.27, 0.14), vec3(0.28, 0.36, 0.16), _n2);
      float _wxSnow = clamp(uSnowAmt * smoothstep(0.18, 0.65, _up + (_n2 - 0.5) * 0.22), 0.0, 1.0);
      vec3 _finalMt = mix(diffuseColor.rgb * 0.90, _rockCol, 0.60);
      _finalMt = mix(_finalMt, _mossCol, _mossMask * 0.55);
      _finalMt = mix(_finalMt, vec3(0.90, 0.94, 0.99), _wxSnow * 0.90);
      // Dark wet stone during rain!
      _finalMt *= (1.0 - uRoadWetness * (1.0 - _wxSnow * 0.85) * 0.36);
      diffuseColor.rgb = _finalMt;`
    ).replace(
      '#include <roughnessmap_fragment>',
      `#include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor - uRoadWetness * 0.40, 0.24, 0.95);`
    );
  };
  mat.customProgramCacheKey = () => isSoil ? 'citydrive-mudlock-soil-v1' : 'citydrive-mudlock-mountain-v2';
  return mat;
}
