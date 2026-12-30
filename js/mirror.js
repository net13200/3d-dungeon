/* The world upside down in still water: before a picture is drawn, what the lake sees is
 * drawn small from a camera as far below the water (y = 0) as the real one is above it.
 * The water in js/outdoors.js then reads it at its own place on the screen. */
import * as THREE from "three";
import { outdoors } from "./outdoors.js";

const none = outdoors.uMirror.value;
const eye = new THREE.PerspectiveCamera();
const screen = new THREE.Vector2();
const look = new THREE.Vector3();
const plane = new THREE.Plane();
const near = new THREE.Vector4();
const q = new THREE.Vector4();
let target = null;

// hide: what the water does not show. part: how large the small picture is.
export function mirror(renderer, scene, camera, hide = [], part = 0.4) {
  renderer.getDrawingBufferSize(screen);
  outdoors.uScreen.value.copy(screen);
  const [w, h] = [Math.max(1, Math.round(screen.x * part)), Math.max(1, Math.round(screen.y * part))];
  if (!target) {
    target = new THREE.WebGLRenderTarget(w, h);
    // Holds colours as they are on the screen: the same shaders as for the screen, and nothing to convert.
    target.isXRRenderTarget = true;
    target.texture.colorSpace = THREE.SRGBColorSpace;
    target.texture.internalFormat = "RGBA8";
  } else if (target.width !== w || target.height !== h) target.setSize(w, h);

  camera.updateMatrixWorld();
  camera.getWorldDirection(look);
  eye.position.set(camera.position.x, -camera.position.y, camera.position.z);
  eye.lookAt(eye.position.x + look.x, eye.position.y - look.y, eye.position.z + look.z);
  eye.updateMatrixWorld();
  eye.projectionMatrix.copy(camera.projectionMatrix);
  // Cut off at the water: the near side of the view is laid along it (Lengyel's oblique near plane).
  plane.set(look.set(0, 1, 0), 0.02).applyMatrix4(eye.matrixWorldInverse);
  near.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
  const m = eye.projectionMatrix.elements;
  q.set((Math.sign(near.x) + m[8]) / m[0], (Math.sign(near.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]);
  near.multiplyScalar(2 / near.dot(q));
  [m[2], m[6], m[10], m[14]] = [near.x, near.y, near.z + 1, near.w];
  eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();

  const shown = hide.map((o) => o.visible);
  hide.forEach((o) => (o.visible = false));
  const shadows = renderer.shadowMap.autoUpdate;
  renderer.shadowMap.autoUpdate = false;
  outdoors.uMirror.value = none; // a picture cannot be read while it is drawn
  renderer.setRenderTarget(target);
  renderer.clear();
  renderer.render(scene, eye);
  renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = shadows;
  hide.forEach((o, i) => (o.visible = shown[i]));
  outdoors.uMirror.value = target.texture;
  outdoors.uMirrored.value = 1;
}
// Nothing was drawn: the water shows the colour of the sky.
export const noMirror = () => (outdoors.uMirrored.value = 0);
