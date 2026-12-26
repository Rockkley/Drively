// Exposes Three.js and the post-processing addons as the global THREE used by the game modules.
import * as THREE_NS from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

window.THREE = { ...THREE_NS, EffectComposer, RenderPass, ShaderPass, UnrealBloomPass };
window.CityDrive = window.CityDrive || {};
