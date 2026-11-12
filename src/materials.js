// Shared materials. Nearly everything uses one flat-shaded, vertex-coloured Lambert
// material. Two small shader patches bring the island to life:
//   · wind   — plants sway in the vertex shader
//   · season — foliage changes colour through the year and snow settles on whatever faces up
// Both are driven by a handful of shared uniforms, so a season change costs nothing per frame.

import * as THREE from 'three';

export const windUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };
/** Cloud shadows drifting over the ground: `uCloud` is how strong they are (0 in heavy rain, 0 at night). */
export const skyUniforms = { uCloud: { value: 0.22 } };

/** The look of the current season (the world eases these towards the season's targets). */
export const seasonUniforms = {
  uAutumn: { value: 0 },                              // 0…1 deciduous leaves and grass turn gold and red
  uSnow: { value: 0 },                                // 0…1 snow cover
  uLeafTint: { value: new THREE.Color(1, 1, 1) },     // multiplies every leaf and blade of grass
  uFlower: { value: 1 },                              // 0…1 size of the wild flowers
};

// Vertex colours may carry a tag in their alpha channel (see Builder: { tag: 'leaf' | 'ever' }).
export const TAG = { none: 1, leaf: 0, ever: 0.5 };

const glsl = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`; };
const SNOW = glsl(0xf6f9ff);

// What each kind of surface does with the season, injected right after the vertex colour is applied.
const SEASON_FRAG = {
  // trees and bushes: alpha tags pick out the foliage
  tree: `
    float sDecid = 1.0 - step(0.25, sTag), sLeafy = 1.0 - step(0.75, sTag);
    float sLum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uLeafTint, sLeafy);
    vec3 sFall = mix(mix(${glsl(0xf0c63a)}, ${glsl(0xe98a2b)}, smoothstep(0.0, 0.5, vHash)), ${glsl(0xc8472d)}, smoothstep(0.5, 1.0, vHash));
    diffuseColor.rgb = mix(diffuseColor.rgb, sFall * clamp(sLum / 0.27, 0.55, 1.4), sDecid * uAutumn);
    float sUp = smoothstep(0.1, 0.6, vUp);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW}, uSnow * mix(sUp * 0.9, 0.42 + 0.58 * sUp, sLeafy));`,
  // the terrain: alpha is 1 − "how grassy is this spot"
  ground: `
    float sG = 1.0 - sTag, sLum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * uLeafTint, sG);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(0xb9a659)} * clamp(sLum / 0.33, 0.7, 1.25), sG * uAutumn * 0.62);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW}, uSnow * mix(0.5, 1.0, sG) * smoothstep(0.3, 0.8, vUp) * smoothstep(-0.3, 0.05, vWy));`,
  // grass that is all grass (tufts, the pads that mark field tiles)
  grass: `
    float sLum = dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15));
    diffuseColor.rgb *= uLeafTint;
    diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(0xb9a659)} * clamp(sLum / 0.33, 0.7, 1.25), uAutumn * 0.62);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW}, uSnow * 0.96);`,
  flower: '',
  // buildings, rocks, fences: snow settles on top
  snow: `
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW}, uSnow * smoothstep(0.35, 0.75, vUp) * 0.96);`,
};
const SEASON_VERT = {
  tuft: 'transformed.y *= 1.0 - 0.9 * uSnow;',          // grass disappears under the snow
  flower: 'transformed *= uFlower;',
};

/**
 * Patch a material. opts.wind = { amp, speed } makes vertices sway with height;
 * opts.season = 'tree' | 'ground' | 'grass' | 'tuft' | 'flower' | 'snow'.
 */
function patch(mat, { wind = null, season = null } = {}) {
  const frag = season === 'tuft' ? SEASON_FRAG.grass : SEASON_FRAG[season];
  mat.onBeforeCompile = (shader) => {
    let vs = shader.vertexShader, fs = shader.fragmentShader, begin = '#include <begin_vertex>';
    if (wind) {
      const { amp, speed } = wind;
      shader.uniforms.uTime = windUniforms.uTime; shader.uniforms.uWind = windUniforms.uWind;
      vs = 'uniform float uTime;\nuniform float uWind;\n' + vs;
      begin += `
      #ifdef USE_INSTANCING
        vec4 wOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      #else
        vec4 wOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      #endif
      float wPhase = wOrigin.x * 0.33 + wOrigin.z * 0.27;
      float wSway = sin(uTime * ${speed.toFixed(2)} + wPhase) * 0.65 + sin(uTime * ${(speed * 2.7).toFixed(2)} + wPhase * 2.1) * 0.35;
      float wH = max(position.y, 0.0);
      transformed.x += wSway * ${amp.toFixed(4)} * wH * wH * uWind;
      transformed.z += cos(uTime * ${(speed * 0.8).toFixed(2)} + wPhase) * ${(amp * 0.5).toFixed(4)} * wH * wH * uWind;`;
    }
    if (season) {
      for (const k in seasonUniforms) shader.uniforms[k] = seasonUniforms[k];
      // cloud shadows: three slow soft bands of shade drifting across the island
      shader.uniforms.uCloud = skyUniforms.uCloud; shader.uniforms.uTime = windUniforms.uTime;
      if (!/uniform float uTime;/.test(vs)) vs = 'uniform float uTime;\n' + vs;   // (the wind patch may have added it already)
      vs = 'varying vec2 vWorldXZ;\n' + vs;
      begin += `
      #ifdef USE_INSTANCING
        vWorldXZ = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
      #else
        vWorldXZ = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xz;
      #endif`;
      fs = 'uniform float uCloud;\nuniform float uTime;\nvarying vec2 vWorldXZ;\n' + fs;
      // three slow soft bands of shade, drifting with the wind (vWorldXZ comes from the vertex stage)
      fs = fs.replace('#include <dithering_fragment>', `#include <dithering_fragment>
      {
        float cA = sin(vWorldXZ.x * 0.075 + uTime * 0.06) * sin(vWorldXZ.y * 0.062 - uTime * 0.045);
        float cB = sin((vWorldXZ.x + vWorldXZ.y) * 0.041 + uTime * 0.032);
        float cShade = clamp(0.55 + 0.45 * (cA * 0.6 + cB * 0.4), 0.0, 1.0);
        gl_FragColor.rgb *= mix(1.0, 0.82 + 0.18 * cShade, uCloud);
      }`);
      vs = 'uniform float uSnow;\nuniform float uFlower;\nvarying float vUp;\nvarying float vHash;\nvarying float vWy;\n' + vs;
      vs = vs.replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n      vUp = normalize(transformedNormal * mat3(viewMatrix)).y;');
      begin += `
      ${SEASON_VERT[season] || ''}
      #ifdef USE_INSTANCING
        mat4 sModel = modelMatrix * instanceMatrix;
      #else
        mat4 sModel = modelMatrix;
      #endif
      vWy = (sModel * vec4(transformed, 1.0)).y;
      vec4 sOrigin = sModel * vec4(0.0, 0.0, 0.0, 1.0);
      vHash = fract(sin(dot(sOrigin.xz, vec2(12.9898, 78.233))) * 43758.5453);`;
      fs = 'uniform float uAutumn;\nuniform float uSnow;\nuniform vec3 uLeafTint;\nvarying float vUp;\nvarying float vHash;\nvarying float vWy;\n' + fs;
      fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
      #ifdef USE_COLOR_ALPHA
        float sTag = vColor.a;
      #else
        float sTag = 1.0;
      #endif
      ${frag}
      diffuseColor.a = 1.0;`);
    }
    shader.vertexShader = vs.replace('#include <begin_vertex>', begin);
    shader.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => `mf-${wind ? `${wind.amp}-${wind.speed}` : 'still'}-${season || 'plain'}`;
  return mat;
}

const lambert = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...extra });

/** A fresh material for scenery that should gather snow (each highlightable building needs its own). */
export const sceneryMaterial = () => patch(lambert(), { season: 'snow' });

export const M = {
  /** buildings, props, rocks — snow settles on them in winter */
  solid: sceneryMaterial(),
  /** people, animals, tools — never snowed on */
  char: lambert(),
  /** tilled soil */
  soil: lambert(),
  /** the soft grass pads that mark field tiles — follow the season like the ground does */
  pad: patch(lambert(), { season: 'grass' }),
  /** the terrain */
  ground: patch(lambert(), { season: 'ground' }),
  /** crops */
  plant: patch(lambert(), { wind: { amp: 0.05, speed: 1.7 } }),
  /** trees (tall → tiny amplitude) */
  tree: patch(lambert(), { wind: { amp: 0.0042, speed: 1.1 }, season: 'tree' }),
  /** grass tufts & flowers (short → big amplitude) */
  grass: patch(lambert({ side: THREE.DoubleSide }), { wind: { amp: 1.1, speed: 2.0 }, season: 'tuft' }),
  flower: patch(lambert(), { wind: { amp: 0.5, speed: 2.0 }, season: 'flower' }),
  /** windows & lanterns — emissive at night */
  glow: new THREE.MeshLambertMaterial({ color: 0x9cc9ee, emissive: 0xffc46b, emissiveIntensity: 0, flatShading: true }),
  /** unlit, for sparkles / UI-ish 3D bits */
  unlit: new THREE.MeshBasicMaterial({ vertexColors: false }),
  pondWater: new THREE.MeshLambertMaterial({ color: 0x4fb4e6, transparent: true, opacity: 0.82, flatShading: true }),
};
