// True perspective chase camera for the Reach. World x/y are horizontal
// (east/south), z is height; view x is right, y is up and z is depth.
const TAU = Math.PI * 2;
const DISTANCE = 275;
const ELEVATION = 140;
const NEAR = 12;
const FOCAL_RATIO = 0.93;
const HORIZON_RATIO = 0.32;
const limit = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

export function wrapYaw(angle) {
  return ((angle + Math.PI) % TAU + TAU) % TAU - Math.PI;
}

function initialHeading(hero, target) {
  if (target && Math.hypot(target.x - hero.x, target.y - hero.y) > 1) {
    return Math.atan2(target.y - hero.y, target.x - hero.x);
  }
  // East-northeast is the natural default at the original coast.
  return -Math.PI / 4;
}

export function makePerspective(hero, target, viewport, previous = null, dt = 0, yawDelta = 0) {
  const w = Math.max(1, viewport.w);
  const h = Math.max(1, viewport.h);
  const cx = w / 2;
  const cy = h / 2;
  const focal = h * FOCAL_RATIO;
  // Tilt down just enough to expose the foreground and silhouette a
  // destination against the upper third of the sky, not at the screen center.
  const pitch = Math.atan((cy - h * HORIZON_RATIO) / focal);
  const sinPitch = Math.sin(pitch);
  const cosPitch = Math.cos(pitch);
  const horizon = cy - focal * Math.tan(pitch);

  const targetDistance = target ? Math.hypot(target.x - hero.x, target.y - hero.y) : 0;
  const fresh = !previous || !Number.isFinite(previous.baseYaw);
  const warped = !fresh && Math.hypot(hero.x - previous.heroX, hero.y - previous.heroY) > 820;
  let baseYaw = fresh || warped ? initialHeading(hero, target) : previous.baseYaw;
  if (!fresh && !warped && targetDistance > 100) {
    const desired = Math.atan2(target.y - hero.y, target.x - hero.x);
    const error = wrapYaw(desired - baseYaw);
    const elapsed = limit(Number.isFinite(dt) ? dt : 0, 0, 100);
    const drift = error * (1 - Math.exp(-elapsed / 420));
    baseYaw = wrapYaw(baseYaw + limit(drift, -0.0036 * elapsed, 0.0036 * elapsed));
  }
  // Manual orbit is an incremental angle in radians. Keep it separate from
  // the objective-facing component, so releasing the rotation key doesn't
  // undo a player's chosen view. Close targets use a stable heading to avoid
  // spinning the camera when the courier crosses the target itself.
  const orbit = wrapYaw((previous?.orbit || 0) + (Number.isFinite(yawDelta) ? yawDelta : 0));
  const yaw = wrapYaw(baseYaw + orbit);
  const forwardX = Math.cos(yaw);
  const forwardY = Math.sin(yaw);
  const rightX = -forwardY;
  const rightY = forwardX;
  const x = hero.x - forwardX * DISTANCE;
  const y = hero.y - forwardY * DISTANCE;
  const z = ELEVATION;

  function cameraPoint(worldX, worldY, worldZ = 0) {
    const dx = worldX - x;
    const dy = worldY - y;
    const up = worldZ - z;
    const forward = dx * forwardX + dy * forwardY;
    return {
      x: dx * rightX + dy * rightY,
      y: forward * sinPitch + up * cosPitch,
      z: forward * cosPitch - up * sinPitch,
    };
  }

  function fromCamera(viewX, viewY, viewZ) {
    const forward = viewY * sinPitch + viewZ * cosPitch;
    const up = viewY * cosPitch - viewZ * sinPitch;
    return {
      x: x + viewX * rightX + forward * forwardX,
      y: y + viewX * rightY + forward * forwardY,
      z: z + up,
    };
  }

  function project(worldX, worldY, worldZ = 0) {
    const p = cameraPoint(worldX, worldY, worldZ);
    if (!(p.z >= NEAR) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return null;
    return { x: cx + focal * p.x / p.z, y: cy - focal * p.y / p.z, depth: p.z };
  }

  function unprojectGround(sx, sy) {
    if (!Number.isFinite(sx) || !Number.isFinite(sy)) return null;
    const rayX = (sx - cx) / focal;
    const rayY = (cy - sy) / focal;
    // The ray in view coordinates is (rayX, rayY, 1). Unrotate its
    // pitch and intersect the z=0 world plane analytically.
    const rayUp = rayY * cosPitch - sinPitch;
    if (rayUp >= -1e-8) return null; // horizon/sky: no ground intersection
    const depth = -z / rayUp;
    if (depth < NEAR) return null;
    const hit = fromCamera(rayX * depth, rayY * depth, depth);
    return { x: hit.x, y: hit.y };
  }

  return {
    x, y, z, yaw, baseYaw, orbit, forwardX, forwardY, rightX, rightY,
    w, h, near: NEAR, focal, cx, cy, horizon, pitch,
    heroX: hero.x, heroY: hero.y, project, cameraPoint, fromCamera, unprojectGround,
  };
}
