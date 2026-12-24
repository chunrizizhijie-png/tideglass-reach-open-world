// The Shore Ledger: an optional shore economy layered over exploration.
//
// Four work stations form a small production chain. The Bell Net catches
// silverfin and the Ochre Seam yields ore, both through a timing dial.
// The village hearth smokes fish into rations. The Packet Exchange fills
// courier commissions that pay coins and eventually fitted tools.
//
// Cargo (fish, ore, meals, delivered) is plain save data that round-trips
// through the checkpoint system. The session object (clock, open dial,
// ledger overlay, notice) is transient and never saved.

export const TRADE_STOPS = [
  {
    id: "net",
    name: "Bell Net",
    place: "Saltshore Harbor",
    x: 528,
    y: 2242,
    color: "#8de1e6",
    sigil: "N",
  },
  {
    id: "hearth",
    name: "Lanternwick Hearth",
    place: "Lanternwick Village",
    x: 1398,
    y: 1368,
    color: "#f3b974",
    sigil: "H",
  },
  {
    id: "lode",
    name: "Ochre Seam",
    place: "Crystal Hollow",
    x: 3050,
    y: 858,
    color: "#c5b2f6",
    sigil: "O",
  },
  {
    id: "stall",
    name: "Packet Exchange",
    place: "Dune Market",
    x: 2808,
    y: 1626,
    color: "#ffda87",
    sigil: "P",
  },
];

export const COMMISSIONS = [
  { name: "The ferry lunch", who: "Mara", meals: 1, ore: 0, coins: 18 },
  { name: "Lantern ballast", who: "Old Tobin", meals: 1, ore: 2, coins: 32 },
  { name: "The keeper’s winter parcel", who: "Captain Lio", meals: 2, ore: 2, coins: 45 },
];

const POCKET_LIMIT = 12;
const STATION_REACH = 108;
const NOTICE_MS = 5600;
const DIAL_WARMUP_MS = 380;
const SURPLUS_RATION_COINS = 8;

// Timing-dial success windows, as fractions of one sweep.
const DIAL_WINDOWS = {
  net: [0.36, 0.63],
  lode: [0.57, 0.82],
};
const DIAL_SWEEP_MS = { net: 1950, lode: 1500 };

export function newManifest() {
  return { fish: 0, ore: 0, meals: 0, delivered: 0 };
}

export function newTradeSession() {
  return { clock: 0, round: null, ledger: false, notice: "", until: 0 };
}

function cargoOf(state) {
  state.provisions ??= newManifest();
  return state.provisions;
}

// Work stations are used on foot only; driving or sailing past one does
// not count as standing at it.
export function nearestTradeStop(player) {
  if (player.inBoat || player.inVehicle) return null;
  const found = TRADE_STOPS.find(
    (stop) => Math.hypot(stop.x - player.x, stop.y - player.y) <= STATION_REACH,
  );
  return found ?? null;
}

function notify(session, text) {
  session.notice = text;
  session.until = session.clock + NOTICE_MS;
}

// The dial sweeps repeatedly; it goes live after a short warmup and dies
// after three sweeps, so a started round cannot be banked forever.
export function tradeDial(session) {
  if (!session.round) return null;
  const sweep = DIAL_SWEEP_MS[session.round.id];
  const elapsed = Math.max(0, session.clock - session.round.start);
  return {
    pos: (elapsed % sweep) / sweep,
    live: elapsed >= DIAL_WARMUP_MS && elapsed < sweep * 3,
    range: DIAL_WINDOWS[session.round.id],
  };
}

export function advanceTrade(state, session, dt) {
  session.clock += Math.max(0, dt);
  if (!session.round) return;
  const stillHere = nearestTradeStop(state.player)?.id === session.round.id;
  const expired = !tradeDial(session).live
    && session.clock - session.round.start >= DIAL_WARMUP_MS;
  if (!stillHere || expired) {
    session.round = null;
    notify(session, "Try again when you are beside the work station.");
  }
}

function recipeText(order) {
  const rations = `${order.meals} ration${order.meals === 1 ? "" : "s"}`;
  return order.ore ? `${rations} + ${order.ore} ore` : rations;
}

// Fishing and prospecting share the dial: first F starts the sweep,
// second F strikes. Landing inside the amber band yields cargo, doubled
// once fitted tools are earned (two commissions delivered).
function gatherWithDial(state, session, stop) {
  const bag = cargoOf(state);
  const item = stop.id === "net" ? "fish" : "ore";

  if (bag[item] >= POCKET_LIMIT) {
    session.round = null;
    notify(session, "This pocket is full. Process or deliver its contents first.");
    return;
  }

  if (!session.round || session.round.id !== stop.id) {
    session.round = { id: stop.id, start: session.clock };
    session.notice = "";
    return;
  }

  const dial = tradeDial(session);
  session.round = null;
  const insideBand = dial.live
    && dial.pos >= dial.range[0]
    && dial.pos <= dial.range[1];
  if (!insideBand) {
    notify(
      session,
      stop.id === "net"
        ? "A silver tail escapes. Cast again with F."
        : "A dull knock. Try F again and strike inside the amber band.",
    );
    return;
  }

  const yieldPerStrike = bag.delivered >= 2 ? 2 : 1;
  const gained = Math.min(POCKET_LIMIT - bag[item], yieldPerStrike);
  bag[item] += gained;
  notify(
    session,
    item === "fish"
      ? `Caught ${gained} silverfin. Smoke it at the village hearth.`
      : `Packed ${gained} ochre ore for the Packet Exchange.`,
  );
}

function smokeAtHearth(state, session) {
  const bag = cargoOf(state);
  if (bag.fish === 0) {
    notify(session, "The hearth needs a silverfin from the Bell Net, south of the harbor.");
    return;
  }
  if (bag.meals >= POCKET_LIMIT) {
    notify(session, "Your ration pocket is full. Eat or trade a ration first.");
    return;
  }
  bag.fish -= 1;
  bag.meals += 1;
  notify(session, "Silverfin smoked. R eats a ration; the market accepts it as cargo.");
}

function tradeAtExchange(state, session) {
  const bag = cargoOf(state);
  const order = COMMISSIONS[bag.delivered];

  if (!order) {
    if (bag.meals === 0) {
      notify(session, "All commissions sealed. The exchange buys surplus rations for 8 coins each.");
      return;
    }
    bag.meals -= 1;
    state.player.coins += SURPLUS_RATION_COINS;
    notify(session, "Surplus ration sold for 8 coins.");
    return;
  }

  if (bag.meals < order.meals || bag.ore < order.ore) {
    notify(session, `${order.name}: bring ${recipeText(order)} here. No cargo spent.`);
    return;
  }

  bag.meals -= order.meals;
  bag.ore -= order.ore;
  bag.delivered += 1;
  state.player.coins += order.coins;
  if (bag.delivered === 2) {
    notify(session, "+32 coins. Fitted tools earned: each catch or strike now yields two.");
  } else {
    notify(session, `${order.name} sealed. +${order.coins} coins.`);
  }
}

function workAtStation(state, session) {
  const stop = nearestTradeStop(state.player);
  if (!stop) {
    notify(session, "Stand beside a marked work station on foot. B opens the route card.");
    return;
  }
  if (stop.id === "net" || stop.id === "lode") {
    gatherWithDial(state, session, stop);
    return;
  }
  session.round = null;
  if (stop.id === "hearth") smokeAtHearth(state, session);
  else tradeAtExchange(state, session);
}

function eatRation(state, session) {
  const player = state.player;
  const bag = cargoOf(state);
  if (bag.meals === 0) {
    notify(session, "No smoked ration. Cook a silverfin at Lanternwick Hearth.");
    return;
  }
  if (player.hp >= player.maxHp && player.stamina >= 100) {
    notify(session, "Already rested. Your ration stays packed.");
    return;
  }
  bag.meals -= 1;
  player.hp = Math.min(player.maxHp, player.hp + 32);
  player.stamina = Math.min(100, player.stamina + 45);
  notify(session, "A warm smoked ration restores up to 32 health and 45 stamina.");
}

// B toggles the ledger card, F works the nearest station, R eats a ration.
// Map and quest overlays take precedence; an open ledger swallows F and R.
export function tradeKey(state, session, key) {
  if (key !== "b" && key !== "f" && key !== "r" && key !== "escape") return false;

  if (key === "escape") {
    if (!session.ledger) return false;
    session.ledger = false;
    return true;
  }
  if (state.showMap || state.showQuests) return false;

  if (key === "b") {
    session.ledger = !session.ledger;
    session.round = null;
    return true;
  }
  if (session.ledger) return true;

  if (key === "r") eatRation(state, session);
  else workAtStation(state, session);
  return true;
}

export function tradeInstruction(stop) {
  const labels = {
    net: "F cast / reel",
    hearth: "F smoke a fish",
    lode: "F prospect / strike",
    stall: "F fill order",
  };
  return labels[stop.id];
}

// Where the route card should point next, given the current commission
// and what is already in the pockets.
export function currentTradeGoal(bag) {
  const order = COMMISSIONS[bag.delivered];
  if (!order) {
    return { id: "stall", line: "All consignments sealed. Trade spare rations." };
  }
  if (bag.meals < order.meals && bag.fish > 0) {
    return { id: "hearth", line: "Smoke your silverfin at the village hearth." };
  }
  if (bag.meals + bag.fish < order.meals) {
    return { id: "net", line: "Catch a silverfin south of Saltshore Harbor." };
  }
  if (bag.ore < order.ore) {
    return { id: "lode", line: "Chip ochre ore below Crystal Hollow." };
  }
  return { id: "stall", line: "Hand over the parcel at the Dune Market." };
}

// Checkpoint adapters. A missing segment means an old save and yields a
// fresh manifest; inconsistent shapes are rejected before any live state
// is touched, and a dial round is never resumed from a save.
export function decodeTradeCargo(_state, data) {
  if (data === undefined) return newManifest();
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;

  const limits = [
    ["fish", POCKET_LIMIT],
    ["ore", POCKET_LIMIT],
    ["meals", POCKET_LIMIT],
    ["delivered", COMMISSIONS.length],
  ];
  const decoded = {};
  for (const [field, limit] of limits) {
    const value = data[field];
    if (!Number.isInteger(value) || value < 0 || value > limit) return null;
    decoded[field] = value;
  }
  return decoded;
}

export function serializeTradeCargo(state) {
  return decodeTradeCargo(state, state.provisions);
}
