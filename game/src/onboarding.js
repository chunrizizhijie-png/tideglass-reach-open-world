// A short, optional opening route to an actual world collectible. This is
// session guidance, not a new quest or reward: the eight story quests and
// 24 shard IDs are unchanged, so existing checkpoints still restore exactly.
// Open sand east of the harbor cottages and north of the beach path.
export const HARBOR_START = { x: 600, y: 2140 };
const INTRO_RADIUS = 620;
export const FIRST_SHARD_ID = 21;

export function newOpening() {
  return { active: true };
}

export function dismissOpening(state) {
  if (state.opening) state.opening.active = false;
}

function starterShard(state) {
  return state.shards.find((shard) => shard.id === FIRST_SHARD_ID && !shard.taken);
}

export function advanceOpening(state) {
  if (!state.opening?.active) return;
  const hero = state.player;
  const leftHarbor = Math.hypot(hero.x - HARBOR_START.x, hero.y - HARBOR_START.y) > INTRO_RADIUS;
  if (state.questIndex !== 0 || state.collected > 0 || !starterShard(state)
    || leftHarbor || hero.inBoat || hero.inVehicle || state.travel?.flight) {
    dismissOpening(state);
  }
}

export function openingGuidance(state) {
  if (!state.opening?.active || state.questIndex !== 0 || state.collected > 0) return null;
  const shard = starterShard(state);
  if (!shard) return null;
  return {
    title: "Find your first shard",
    text: "Walk over the glowing tideglass to collect it. Then visit Lanternwick.",
    controls: "WASD / arrows or hold mouse to move",
    target: { ...shard, name: "First tideglass shard" },
    targetLabel: "First shard",
  };
}

// This target is purely for the route shown to the player. The story
// arrival code continues using state.objective (the canonical destination).
export function guidanceTarget(state, opening, relay) {
  if (relay) return relay.target;
  if (opening) return opening.target;
  if (state.questIndex === 4 && !state.player.inVehicle) {
    return { x: state.cart.x, y: state.cart.y, name: "Pip's sail-cart" };
  }
  return state.objective;
}
