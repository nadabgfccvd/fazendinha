// Shared materials. Nearly everything uses one flat-shaded, vertex-coloured
// Lambert material; plants get a tiny vertex-shader patch so they sway in the wind.

import * as THREE from 'three';

export const windUniforms = { uTime: { value: 0 }, uWind: { value: 1 } };

/** Patch a material so vertices sway with height (object-space Y). */
function withWind(mat, amp, speed = 1.5) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = windUniforms.uTime;
    shader.uniforms.uWind = windUniforms.uWind;
    shader.vertexShader = 'uniform float uTime;\nuniform float uWind;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec4 wOrigin = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      #else
        vec4 wOrigin = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      #endif
      float wPhase = wOrigin.x * 0.33 + wOrigin.z * 0.27;
      float wSway = sin(uTime * ${speed.toFixed(2)} + wPhase) * 0.65 + sin(uTime * ${(speed * 2.7).toFixed(2)} + wPhase * 2.1) * 0.35;
      float wH = max(position.y, 0.0);
      transformed.x += wSway * ${amp.toFixed(4)} * wH * wH * uWind;
      transformed.z += cos(uTime * ${(speed * 0.8).toFixed(2)} + wPhase) * ${(amp * 0.5).toFixed(4)} * wH * wH * uWind;`
    );
  };
  mat.customProgramCacheKey = () => `wind-${amp}-${speed}`;
  return mat;
}

const lambert = (extra = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, ...extra });

export const M = {
  /** buildings, props, characters */
  solid: lambert(),
  /** crops */
  plant: withWind(lambert(), 0.05, 1.7),
  /** trees (tall → tiny amplitude) */
  tree: withWind(lambert(), 0.0042, 1.1),
  /** grass tufts & flowers (short → big amplitude) */
  grass: withWind(lambert({ side: THREE.DoubleSide }), 1.1, 2.0),
  flower: withWind(lambert(), 0.5, 2.0),
  /** windows & lanterns — emissive at night */
  glow: new THREE.MeshLambertMaterial({ color: 0x9cc9ee, emissive: 0xffc46b, emissiveIntensity: 0, flatShading: true }),
  /** unlit, for sparkles / UI-ish 3D bits */
  unlit: new THREE.MeshBasicMaterial({ vertexColors: false }),
  pondWater: new THREE.MeshLambertMaterial({ color: 0x4fb4e6, transparent: true, opacity: 0.82, flatShading: true }),
};
