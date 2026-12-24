// Optional shore economy. Cargo is plain save data; timers and open overlays are transient.
export const TRADE_STOPS = [
  {id:"net", name:"Bell Net", place:"Saltshore Harbor", x:528, y:2242, color:"#8de1e6", sigil:"N"},
  {id:"hearth", name:"Lanternwick Hearth", place:"Lanternwick Village", x:1398, y:1368, color:"#f3b974", sigil:"H"},
  {id:"lode", name:"Ochre Seam", place:"Crystal Hollow", x:3050, y:858, color:"#c5b2f6", sigil:"O"},
  {id:"stall", name:"Packet Exchange", place:"Dune Market", x:2808, y:1626, color:"#ffda87", sigil:"P"},
];
export const COMMISSIONS = [
  {name:"The ferry lunch", who:"Mara", meals:1, ore:0, coins:18},
  {name:"Lantern ballast", who:"Old Tobin", meals:1, ore:2, coins:32},
  {name:"The keeper’s winter parcel", who:"Captain Lio", meals:2, ore:2, coins:45},
];
const HOLD = 12, REACH = 108;
export function newManifest(){return {fish:0,ore:0,meals:0,delivered:0};}
export function newTradeSession(){return {clock:0,round:null,ledger:false,notice:"",until:0};}
function cargo(state){return state.provisions ??= newManifest();}
export function nearestTradeStop(p){
  if(p.inBoat || p.inVehicle) return null;
  return TRADE_STOPS.find(s=>Math.hypot(s.x-p.x,s.y-p.y)<=REACH) ?? null;
}
function tell(s,text){s.notice=text;s.until=s.clock+5600;}
const WINDOWS={net:[0.36,0.63],lode:[0.57,0.82]};
export function tradeDial(s){
  if(!s.round) return null;
  const span=s.round.id==="net"?1950:1500, elapsed=Math.max(0,s.clock-s.round.start);
  return {pos:elapsed%span/span, live:elapsed>=380 && elapsed<span*3, range:WINDOWS[s.round.id]};
}
export function advanceTrade(state,s,dt){
  s.clock+=Math.max(0,dt);
  if(s.round && (nearestTradeStop(state.player)?.id!==s.round.id || !tradeDial(s).live && s.clock-s.round.start>=380)){
    s.round=null; tell(s,"Try again when you are beside the work station.");
  }
}
function work(state,s){
  const stop=nearestTradeStop(state.player), bag=cargo(state);
  if(!stop){tell(s,"Stand beside a marked work station on foot. B opens the route card.");return;}
  if(stop.id==="net"||stop.id==="lode"){
    const item=stop.id==="net"?"fish":"ore";
    if(bag[item]>=HOLD){s.round=null;tell(s,"This pocket is full. Process or deliver its contents first.");return;}
    if(!s.round || s.round.id!==stop.id){s.round={id:stop.id,start:s.clock}; s.notice="";return;}
    const dial=tradeDial(s); s.round=null;
    if(!dial.live || dial.pos<dial.range[0] || dial.pos>dial.range[1]){
      tell(s,stop.id==="net"?"A silver tail escapes. Cast again with F.":"A dull knock. Try F again and strike inside the amber band.");return;
    }
    const qty=Math.min(HOLD-bag[item],bag.delivered>=2?2:1);
    bag[item]+=qty;tell(s,item==="fish"?("Caught "+qty+" silverfin. Smoke it at the village hearth."):("Packed "+qty+" ochre ore for the Packet Exchange."));return;
  }
  s.round=null;
  if(stop.id==="hearth"){
    if(bag.fish===0){tell(s,"The hearth needs a silverfin from the Bell Net, south of the harbor.");return;}
    if(bag.meals>=HOLD){tell(s,"Your ration pocket is full. Eat or trade a ration first.");return;}
    bag.fish--;bag.meals++;tell(s,"Silverfin smoked. R eats a ration; the market accepts it as cargo.");return;
  }
  const order=COMMISSIONS[bag.delivered];
  if(!order){
    if(!bag.meals){tell(s,"All commissions sealed. The exchange buys surplus rations for 8 coins each.");return;}
    bag.meals--;state.player.coins+=8;tell(s,"Surplus ration sold for 8 coins.");return;
  }
  if(bag.meals<order.meals||bag.ore<order.ore){
    tell(s,order.name+": bring "+recipe(order)+" here. No cargo spent.");return;
  }
  bag.meals-=order.meals;bag.ore-=order.ore;bag.delivered++;state.player.coins+=order.coins;
  tell(s,bag.delivered===2?"+32 coins. Fitted tools earned: each catch or strike now yields two.":order.name+" sealed. +"+order.coins+" coins.");
}
function recipe(o){return o.meals+" ration"+(o.meals===1?"":"s")+(o.ore?" + "+o.ore+" ore":"");}
export function tradeKey(state,s,key){
  if(!["b","f","r","escape"].includes(key)) return false;
  if(key==="escape"){if(!s.ledger) return false;s.ledger=false;return true;}
  if(state.showMap||state.showQuests)return false;
  if(key==="b"){s.ledger=!s.ledger;s.round=null;return true;}
  if(s.ledger)return true;
  if(key==="r"){
    const p=state.player, bag=cargo(state);
    if(!bag.meals)tell(s,"No smoked ration. Cook a silverfin at Lanternwick Hearth.");
    else if(p.hp>=p.maxHp && p.stamina>=100)tell(s,"Already rested. Your ration stays packed.");
    else{bag.meals--;p.hp=Math.min(p.maxHp,p.hp+32);p.stamina=Math.min(100,p.stamina+45);tell(s,"A warm smoked ration restores up to 32 health and 45 stamina.");}
  }else work(state,s);return true;
}
export function tradeInstruction(stop){
  return {net:"F cast / reel",hearth:"F smoke a fish",lode:"F prospect / strike",stall:"F fill order"}[stop.id];
}
export function currentTradeGoal(bag){
  const o=COMMISSIONS[bag.delivered];if(!o)return {id:"stall",line:"All consignments sealed. Trade spare rations."};
  if(bag.meals<o.meals && bag.fish)return {id:"hearth",line:"Smoke your silverfin at the village hearth."};
  if(bag.meals+bag.fish<o.meals)return {id:"net",line:"Catch a silverfin south of Saltshore Harbor."};
  if(bag.ore<o.ore)return {id:"lode",line:"Chip ochre ore below Crystal Hollow."};
  return {id:"stall",line:"Hand over the parcel at the Dune Market."};
}

// Pure adapters for a host checkpoint registry. Missing segment is an old save.
// Reject inconsistent shapes before mutating the live state; never resume a minigame.
export function decodeTradeCargo(_state, data){
  if(data===undefined)return newManifest();
  if(!data || typeof data!=="object" || Array.isArray(data))return null;
  const out={};
  for(const [key,limit] of [["fish",HOLD],["ore",HOLD],["meals",HOLD],["delivered",COMMISSIONS.length]]){
    const n=data[key];if(!Number.isInteger(n)||n<0||n>limit)return null;out[key]=n;
  }
  return out;
}
export function serializeTradeCargo(state){return decodeTradeCargo(state,state.provisions);}
