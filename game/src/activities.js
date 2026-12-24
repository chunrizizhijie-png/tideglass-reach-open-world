// The Shore Ledger: a small shore economy layered over exploration.
//
// Four stations form one production chain. The Bell Net lands silverfin
// and the Ochre Seam yields ore, both through a timing dial. The village
// hearth smokes fish into rations, and the Packet Exchange fills courier
// commissions that pay coins and eventually fitted tools.
//
// Cargo (fish, ore, meals, delivered) is plain save data that round-trips
// through checkpoints. The session (clock, open dial, ledger card, notice)
// is transient and never written to a save.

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

const POCKET_CAP = 12;
const STATION_RANGE = 108;
const NOTICE_SPAN = 5600;
const DIAL_WARMUP = 380;
const SURPLUS_PRICE = 8;

// Amber success bands as fractions of one sweep, with each sweep's length.
const DIAL_BANDS = { net: [0.36, 0.63], lode: [0.57, 0.82] };
const DIAL_SWEEPS = { net: 1950, lode: 1500 };

export function newManifest() {
  return { fish: 0, ore: 0, meals: 0, delivered: 0 };
}

export function newTradeSession() {
  return { clock: 0, round: null, ledger: false, notice: "", until: 0 };
}

function pockets(state) {
  state.provisions ??= newManifest();
  return state.provisions;
}

// Stations count only on foot; sailing or driving past one is not standing
// at it.
export function nearestTradeStop(player) {
  if (player.inBoat || player.inVehicle) return null;
  return TRADE_STOPS.find(
    (stop) => Math.hypot(stop.x - player.x, stop.y - player.y) <= STATION_RANGE,
  ) ?? null;
}

function say(session, text) {
  session.notice = text;
  session.until = session.clock + NOTICE_SPAN;
}

// The dial sweeps in a loop, goes live after a short warmup, and dies after
// three sweeps so a started round cannot be banked forever.
export function tradeDial(session) {
  if (!session.round) return null;
  const sweep = DIAL_SWEEPS[session.round.id];
  const elapsed = Math.max(0, session.clock - session.round.start);
  return {
    pos: (elapsed % sweep) / sweep,
    live: elapsed >= DIAL_WARMUP && elapsed < sweep * 3,
    range: DIAL_BANDS[session.round.id],
  };
}

export function advanceTrade(state, session, dt) {
  session.clock += Math.max(0, dt);
  if (!session.round) return;
  const besideStation = nearestTradeStop(state.player)?.id === session.round.id;
  const ranOut = !tradeDial(session).live
    && session.clock - session.round.start >= DIAL_WARMUP;
  if (besideStation && !ranOut) return;
  session.round = null;
  say(session, "Try again when you are beside the work station.");
}

function recipeLine(order) {
  const rations = `${order.meals} ration${order.meals === 1 ? "" : "s"}`;
  return order.ore ? `${rations} + ${order.ore} ore` : rations;
}

// Net and seam share the dial: one F starts the sweep, the next strikes.
// Landing in the amber band yields cargo, doubled once fitted tools are
// earned by delivering two commissions.
function dialWork(state, session, stop) {
  const bag = pockets(state);
  const item = stop.id === "net" ? "fish" : "ore";

  if (bag[item] >= POCKET_CAP) {
    session.round = null;
    say(session, "This pocket is full. Process or deliver its contents first.");
    return;
  }

  if (session.round?.id !== stop.id) {
    session.round = { id: stop.id, start: session.clock };
    session.notice = "";
    return;
  }

  const dial = tradeDial(session);
  session.round = null;
  const landed = dial.live && dial.pos >= dial.range[0] && dial.pos <= dial.range[1];
  if (!landed) {
    say(
      session,
      stop.id === "net"
        ? "A silver tail escapes. Cast again with F."
        : "A dull knock. Try F again and strike inside the amber band.",
    );
    return;
  }

  const gained = Math.min(POCKET_CAP - bag[item], bag.delivered >= 2 ? 2 : 1);
  bag[item] += gained;
  say(
    session,
    item === "fish"
      ? `Caught ${gained} silverfin. Smoke it at the village hearth.`
      : `Packed ${gained} ochre ore for the Packet Exchange.`,
  );
}

function hearthWork(state, session) {
  const bag = pockets(state);
  if (bag.fish === 0) {
    say(session, "The hearth needs a silverfin from the Bell Net, south of the harbor.");
  } else if (bag.meals >= POCKET_CAP) {
    say(session, "Your ration pocket is full. Eat or trade a ration first.");
  } else {
    bag.fish -= 1;
    bag.meals += 1;
    say(session, "Silverfin smoked. R eats a ration; the market accepts it as cargo.");
  }
}

function exchangeWork(state, session) {
  const bag = pockets(state);
  const order = COMMISSIONS[bag.delivered];

  if (!order) {
    if (bag.meals === 0) {
      say(session, "All commissions sealed. The exchange buys surplus rations for 8 coins each.");
      return;
    }
    bag.meals -= 1;
    state.player.coins += SURPLUS_PRICE;
    say(session, "Surplus ration sold for 8 coins.");
    return;
  }

  if (bag.meals < order.meals || bag.ore < order.ore) {
    say(session, `${order.name}: bring ${recipeLine(order)} here. No cargo spent.`);
    return;
  }

  bag.meals -= order.meals;
  bag.ore -= order.ore;
  bag.delivered += 1;
  state.player.coins += order.coins;
  say(
    session,
    bag.delivered === 2
      ? "+32 coins. Fitted tools earned: each catch or strike now yields two."
      : `${order.name} sealed. +${order.coins} coins.`,
  );
}

function stationWork(state, session) {
  const stop = nearestTradeStop(state.player);
  if (!stop) {
    say(session, "Stand beside a marked work station on foot. B opens the route card.");
    return;
  }
  if (stop.id === "net" || stop.id === "lode") {
    dialWork(state, session, stop);
    return;
  }
  session.round = null;
  if (stop.id === "hearth") hearthWork(state, session);
  else exchangeWork(state, session);
}

function eatRation(state, session) {
  const { player } = state;
  const bag = pockets(state);
  if (bag.meals === 0) {
    say(session, "No smoked ration. Cook a silverfin at Lanternwick Hearth.");
    return;
  }
  if (player.hp >= player.maxHp && player.stamina >= 100) {
    say(session, "Already rested. Your ration stays packed.");
    return;
  }
  bag.meals -= 1;
  player.hp = Math.min(player.maxHp, player.hp + 32);
  player.stamina = Math.min(100, player.stamina + 45);
  say(session, "A warm smoked ration restores up to 32 health and 45 stamina.");
}

// B toggles the ledger card, F works the nearest station, R eats a ration.
// Map and quest overlays win first; an open ledger swallows F and R.
export function tradeKey(state, session, key) {
  if (!["b", "f", "r", "escape"].includes(key)) return false;

  if (key === "escape") {
    if (!session.ledger) return false;
    session.ledger = false;
    return true;
  }
  if (state.showMap || state.showQuests) return false;

  switch (key) {
    case "b":
      session.ledger = !session.ledger;
      session.round = null;
      return true;
    case "r":
      if (!session.ledger) eatRation(state, session);
      return true;
    default:
      if (!session.ledger) stationWork(state, session);
      return true;
  }
}

const PROMPTS = {
  net: "F cast / reel",
  hearth: "F smoke a fish",
  lode: "F prospect / strike",
  stall: "F fill order",
};

export function tradeInstruction(stop) {
  return PROMPTS[stop.id];
}

// Where the route card points next, given the open commission and what the
// pockets already hold.
export function currentTradeGoal(bag) {
  const order = COMMISSIONS[bag.delivered];
  if (!order) return { id: "stall", line: "All consignments sealed. Trade spare rations." };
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
// fresh manifest; malformed shapes are rejected before live state is
// touched, and a dial round never resumes from a save.
export function decodeTradeCargo(_state, data) {
  if (data === undefined) return newManifest();
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;

  const caps = { fish: POCKET_CAP, ore: POCKET_CAP, meals: POCKET_CAP, delivered: COMMISSIONS.length };
  const decoded = {};
  for (const [field, cap] of Object.entries(caps)) {
    const value = data[field];
    if (!Number.isInteger(value) || value < 0 || value > cap) return null;
    decoded[field] = value;
  }
  return decoded;
}

export function serializeTradeCargo(state) {
  return decodeTradeCargo(state, state.provisions);
}
