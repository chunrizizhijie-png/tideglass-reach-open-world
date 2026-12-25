// Composition for the live courier camera. World drawings use virtual scene
// pixels; HUD/controls retain native canvas pixels. A fixed scale per viewport
// avoids zoom pumping while moving, and the objective changes only the framing.
const limit = (v, min, max) => Math.max(min, Math.min(max, v));

export function sceneScale(screen) {
  // Keep text readable on compact windows; a wide desktop can show more of
  // the coast and landmarks. Never exceed the renderer's 1600x1000 extent.
  if (screen.w < 1000 || screen.h < 640) return 1;
  return Math.min(1, Math.max(0.86, screen.w / 1580, screen.h / 990));
}

export function composeCamera(hero, objective, screen, world, previous = null, dt = 0) {
  const scale = sceneScale(screen);
  const w = screen.w / scale;
  const h = screen.h / scale;
  const dx = (objective?.x ?? hero.x) - hero.x;
  const dy = (objective?.y ?? hero.y) - hero.y;
  const distance = Math.hypot(dx, dy);
  // A nearby target doesn't throw the camera abruptly from side to side.
  const strength = limit(distance / 220, 0, 1);
  const dirX = distance ? dx / distance * strength : 0;
  const dirY = distance ? dy / distance * strength : 0;
  const desiredX = 0.5 - 0.10 * dirX;
  // Place the courier in the lower middle: buildings have tall silhouettes,
  // and a northward route benefits from extra space in front of the player.
  const desiredY = 0.60 - 0.055 * dirY;
  const same = previous && previous.scale === scale
    && previous.w === w && previous.h === h;
  const blend = same ? 1 - Math.exp(-Math.max(0, dt) / 190) : 1;
  const anchorX = same ? previous.anchorX + (desiredX - previous.anchorX) * blend : desiredX;
  const anchorY = same ? previous.anchorY + (desiredY - previous.anchorY) * blend : desiredY;
  return {
    x: limit(hero.x - anchorX * w, 0, Math.max(0, world.w - w)),
    y: limit(hero.y - anchorY * h, 0, Math.max(0, world.h - h)),
    w, h, scale, anchorX, anchorY,
  };
}

export function canvasPoint(clientX, clientY, rect, screen) {
  return {
    x: (clientX - rect.left) * screen.w / (rect.width || screen.w || 1),
    y: (clientY - rect.top) * screen.h / (rect.height || screen.h || 1),
  };
}

export function worldFromCanvas(point, camera) {
  return { x: camera.x + point.x / camera.scale, y: camera.y + point.y / camera.scale };
}

export function canvasFromWorld(point, camera) {
  return { x: (point.x - camera.x) * camera.scale, y: (point.y - camera.y) * camera.scale };
}
