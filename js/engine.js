// Pure game engine: no DOM. The UI calls advanceDay() and reacts to the
// notices and pauses it produces.

import {
  START_YEAR, OCCUPATIONS, PRICES, BULLETS_PER_BOX, LANDMARKS, INITIAL_ROUTE,
  ROUTE_AFTER_SODA, ROUTE_END, PACES, RATIONS, HEALTH_LEVELS, MISERY_DEATH,
  ZONES, ZONE_TEMPS, ZONE_PRECIP, DISEASES, INJURIES, EVENTS, SCORE,
  MONTH_NAMES, MONTH_DAYS,
} from './data.js';

const rand = (lo, hi) => lo + Math.random() * (hi - lo);
const randInt = (lo, hi) => Math.floor(rand(lo, hi + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

export function newGame({ occupationId, names, startMonth }) {
  const occupation = OCCUPATIONS.find((o) => o.id === occupationId);
  return {
    occupation,
    party: names.map((name) => ({ name, alive: true, affliction: null, afflictionDays: 0 })),
    month: startMonth, day: 1, year: START_YEAR,
    miles: 0,
    route: [...INITIAL_ROUTE],
    routeIndex: 0,           // landmark we most recently reached
    milesIntoLeg: 0,
    cash: occupation.cash,
    oxen: 0, food: 0, clothing: 0, bullets: 0,
    parts: { wheel: 0, axle: 0, tongue: 0 },
    paceId: 'steady', rationsId: 'filling',
    misery: 0,
    weather: { temp: 60, condition: 'clear' },
    status: 'traveling',     // traveling | atLandmark | stuck | done
    pause: null,             // set when the UI must show a screen
    daysLost: 0,             // days consumed by delays (rest, repairs, etc.)
    brokenPart: null,
    log: [],
    dead: false, won: false,
  };
}

export function healthLabel(misery) {
  for (const level of HEALTH_LEVELS) if (misery <= level.max) return level.label;
  return 'very poor';
}

export function currentLandmark(state) {
  return LANDMARKS[state.route[state.routeIndex]];
}
export function nextLandmark(state) {
  const key = state.route[state.routeIndex + 1];
  return key ? LANDMARKS[key] : null;
}
export function milesToNextLandmark(state) {
  const next = nextLandmark(state);
  return next ? next.leg - state.milesIntoLeg : 0;
}
export function aliveMembers(state) {
  return state.party.filter((p) => p.alive);
}
export function zoneAt(miles) {
  for (const z of ZONES) if (miles <= z.max) return z.id;
  return 'northwest';
}
export function dateString(state) {
  return `${MONTH_NAMES[state.month]} ${state.day}, ${state.year}`;
}

export function priceFactorAt(state) {
  const lm = currentLandmark(state);
  return lm.priceFactor || 1;
}
export function storePrices(state) {
  const f = priceFactorAt(state);
  return {
    oxenYoke: PRICES.oxenYoke * f,
    foodLb: PRICES.foodLb * f,
    clothingSet: PRICES.clothingSet * f,
    bulletBox: PRICES.bulletBox * f,
    sparePart: PRICES.sparePart * f,
  };
}

export function buy(state, item, qty) {
  const prices = storePrices(state);
  const cost = prices[item] * qty;
  if (cost > state.cash + 1e-9) return { ok: false, reason: "You don't have enough money for that." };
  state.cash = Math.round((state.cash - cost) * 100) / 100;
  if (item === 'oxenYoke') state.oxen += qty * 2;
  else if (item === 'foodLb') state.food += qty;
  else if (item === 'clothingSet') state.clothing += qty;
  else if (item === 'bulletBox') state.bullets += qty * BULLETS_PER_BOX;
  else if (item === 'sparePart') { /* caller specifies part via buyPart */ }
  return { ok: true, cost };
}

export function buyPart(state, part) {
  const prices = storePrices(state);
  if (prices.sparePart > state.cash + 1e-9) return { ok: false, reason: "You don't have enough money for that." };
  state.cash = Math.round((state.cash - prices.sparePart) * 100) / 100;
  state.parts[part] += 1;
  return { ok: true, cost: prices.sparePart };
}

function advanceDate(state) {
  state.day += 1;
  let dim = MONTH_DAYS[state.month];
  if (state.month === 2 && state.year % 4 === 0) dim = 29;
  if (state.day > dim) {
    state.day = 1;
    state.month += 1;
    if (state.month > 12) { state.month = 1; state.year += 1; }
  }
}

function rollWeather(state) {
  const zone = zoneAt(state.miles);
  const avg = ZONE_TEMPS[zone][state.month];
  const temp = Math.round(avg + rand(-12, 12));
  let condition = 'clear';
  if (Math.random() < ZONE_PRECIP[zone]) condition = temp <= 35 ? 'snow' : 'rain';
  else if (Math.random() < 0.25) condition = 'cloudy';
  state.weather = { temp, condition };
}

function milesPerDay(state) {
  // Speed scales with yokes of healthy oxen; 3+ yoke gives full speed.
  const yokes = Math.floor(state.oxen / 2);
  if (yokes < 1) return 0;
  const oxFactor = Math.min(yokes, 3) / 3;           // 1-3 yokes matter most
  const bonus = Math.min(Math.max(yokes - 3, 0), 3); // small bonus up to 6 yokes
  let max = 24 * oxFactor + bonus;
  if (zoneAt(state.miles) === 'mountains') max *= 0.6;
  if (state.weather.condition === 'snow') max *= 0.5;
  else if (state.weather.condition === 'rain') max *= 0.8;
  const pace = PACES.find((p) => p.id === state.paceId);
  return Math.round(max * pace.speedFactor);
}

function consumeFood(state, notices) {
  const people = aliveMembers(state).length;
  const rations = RATIONS.find((r) => r.id === state.rationsId);
  const needed = people * rations.lbsPerPersonPerDay;
  if (state.food >= needed) {
    state.food -= needed;
    state.misery += rations.misery;
  } else {
    state.food = 0;
    state.misery += 8; // starving
    if (Math.random() < 0.08) notices.push({ type: 'warn', text: 'You are out of food! The party is starving.' });
  }
}

function weatherMisery(state) {
  const t = state.weather.temp;
  let m = 0;
  if (t <= 10) m = 6; else if (t <= 25) m = 4; else if (t <= 35) m = 2;
  else if (t >= 95) m = 3; else if (t >= 85) m = 1;
  // Warm clothing offsets cold: need one set per person.
  if (t <= 35 && state.clothing >= aliveMembers(state).length) m = Math.max(0, m - 3);
  if (state.weather.condition === 'snow') m += 2;
  else if (state.weather.condition === 'rain') m += 1;
  return m;
}

function updateHealth(state, notices) {
  const pace = PACES.find((p) => p.id === state.paceId);
  state.misery += weatherMisery(state);
  if (state.status === 'traveling') state.misery += pace.misery;
  for (const p of aliveMembers(state)) if (p.affliction) state.misery += 1;
  // Natural recovery.
  state.misery = Math.max(0, Math.floor(state.misery * 0.93) - (state.status === 'resting' ? 5 : 0));

  // Affliction progression and possible recovery/death.
  for (const p of aliveMembers(state)) {
    if (!p.affliction) continue;
    p.afflictionDays -= 1;
    const deathChance = state.misery >= 105 ? 0.06 : state.misery >= 70 ? 0.025 : 0.008;
    if (Math.random() < deathChance) { killMember(state, p, notices); continue; }
    if (p.afflictionDays <= 0) {
      notices.push({ type: 'info', text: `${p.name} has recovered from ${p.affliction.label}.` });
      p.affliction = null;
    }
  }

  // New illness/injury: likelier when misery is high.
  const sickChance = 0.01 + state.misery / 900;
  if (Math.random() < sickChance) {
    const victim = pick(aliveMembers(state).filter((p) => !p.affliction) || []);
    if (victim) {
      const pool = Math.random() < 0.75 ? DISEASES : INJURIES;
      const a = pick(pool);
      victim.affliction = a;
      victim.afflictionDays = a.days;
      state.misery += a.severity;
      notices.push({ type: 'bad', text: `${victim.name} has ${a.label.startsWith('a ') ? a.label : a.label}.` });
    }
  }

  // Catastrophic misery can kill outright.
  if (state.misery >= MISERY_DEATH && Math.random() < 0.12) {
    const victim = pick(aliveMembers(state));
    if (victim) killMember(state, victim, notices);
  }
}

function killMember(state, member, notices) {
  member.alive = false;
  const cause = member.affliction ? member.affliction.label : 'exhaustion';
  member.causeOfDeath = cause;
  member.affliction = null;
  state.misery += 20;
  notices.push({ type: 'death', text: `${member.name} has died of ${cause}.`, name: member.name, cause });
  if (aliveMembers(state).length === 0) {
    state.dead = true;
    state.status = 'done';
    state.pause = { type: 'gameover', cause };
  }
}

function fireEvent(state, notices) {
  if (Math.random() > 0.15) return; // ~15% of days have an event
  const zone = zoneAt(state.miles);
  const cold = state.weather.temp <= 35;
  const eligible = EVENTS.filter((e) =>
    (!e.zones || e.zones.includes(zone)) &&
    (!e.coldOnly || cold) && (!e.warmOnly || !cold) &&
    !(e.effect === 'breakPart' && state.brokenPart));
  const total = eligible.reduce((s, e) => s + e.weight, 0);
  let roll = Math.random() * total;
  let event = eligible[eligible.length - 1];
  for (const e of eligible) { roll -= e.weight; if (roll <= 0) { event = e; break; } }

  const notice = { type: 'event', text: event.text };
  switch (event.effect) {
    case 'theft': {
      const stolen = [];
      if (state.bullets > 0) { const n = Math.min(state.bullets, randInt(20, 80)); state.bullets -= n; stolen.push(`${n} bullets`); }
      if (state.clothing > 1 && Math.random() < 0.5) { state.clothing -= 1; stolen.push('1 set of clothing'); }
      if (state.food > 20 && Math.random() < 0.4) { const n = randInt(10, 40); state.food -= n; stolen.push(`${n} lbs of food`); }
      if (state.oxen > 2 && Math.random() < 0.2) { state.oxen -= 1; stolen.push('an ox'); }
      notice.text += stolen.length ? ` (Lost: ${stolen.join(', ')})` : ' Luckily he found nothing worth taking.';
      break;
    }
    case 'fire': {
      const foodLost = Math.min(state.food, randInt(20, 60));
      const bulletsLost = Math.min(state.bullets, randInt(0, 100));
      state.food -= foodLost; state.bullets -= bulletsLost;
      notice.text += ` (Lost: ${foodLost} lbs of food, ${bulletsLost} bullets)`;
      break;
    }
    case 'loseDays': { const d = randInt(event.days[0], event.days[1]); state.daysLost += d; notice.text += ` (Lose ${d} day${d > 1 ? 's' : ''})`; break; }
    case 'loseMiles': { const m = randInt(event.miles[0], event.miles[1]); state.milesIntoLeg = Math.max(0, state.milesIntoLeg - m); state.miles = Math.max(0, state.miles - m); break; }
    case 'misery': state.misery += event.amount; break;
    case 'loseOx': if (state.oxen > 0) state.oxen -= 1; break;
    case 'oxenTired': state.daysLost += 1; notice.text += ' (Lose 1 day)'; break;
    case 'blizzard': { state.daysLost += randInt(1, 3); state.misery += 12; if (state.food > 0) state.food = Math.max(0, state.food - 15); break; }
    case 'breakPart': {
      if (state.parts[event.part] > 0) {
        state.parts[event.part] -= 1;
        state.daysLost += 1;
        notice.text += ` You replace it with your spare. (Lose 1 day)`;
      } else {
        state.brokenPart = event.part;
        state.status = 'stuck';
        notice.type = 'bad';
        notice.text += ` You have no spare ${event.part}!`;
      }
      break;
    }
    case 'gainFood': state.food += event.amount; break;
    case 'salvage': {
      const gains = [];
      if (Math.random() < 0.6) { const n = randInt(10, 50); state.food += n; gains.push(`${n} lbs of food`); }
      if (Math.random() < 0.5) { const n = randInt(10, 60); state.bullets += n; gains.push(`${n} bullets`); }
      if (Math.random() < 0.3) { const part = pick(['wheel', 'axle', 'tongue']); state.parts[part] += 1; gains.push(`a spare ${part}`); }
      notice.text += gains.length ? ` (Found: ${gains.join(', ')})` : ' It had already been picked clean.';
      break;
    }
  }
  notices.push(notice);
}

// Attempt to fix a broken wagon while stuck (called daily by advanceDay).
function tryUnstick(state, notices) {
  if (Math.random() < 0.2) {
    notices.push({ type: 'info', text: `You manage to rig a repair for the broken ${state.brokenPart}. You can move on.` });
    state.brokenPart = null;
    state.status = 'traveling';
    state.misery += 5;
  }
}

export function repairWithSpare(state) {
  if (!state.brokenPart || state.parts[state.brokenPart] <= 0) return false;
  state.parts[state.brokenPart] -= 1;
  state.brokenPart = null;
  state.status = 'traveling';
  return true;
}

// ---- Main tick -------------------------------------------------------------

export function advanceDay(state) {
  const notices = [];
  if (state.status === 'done') return notices;

  advanceDate(state);
  rollWeather(state);
  consumeFood(state, notices);
  updateHealth(state, notices);
  if (state.status === 'done') return notices; // everyone died

  if (state.daysLost > 0) { state.daysLost -= 1; return notices; }
  if (state.status === 'stuck') { tryUnstick(state, notices); return notices; }
  if (state.status !== 'traveling') return notices; // resting / atLandmark

  fireEvent(state, notices);
  if (state.status !== 'traveling') return notices; // event got us stuck

  if (state.oxen < 2) {
    state.status = 'stuck';
    notices.push({ type: 'bad', text: 'You need at least one yoke of oxen (2 oxen) to move the wagon!' });
    return notices;
  }

  const speed = milesPerDay(state);
  const remaining = milesToNextLandmark(state);
  const travelled = Math.min(speed, remaining);
  state.milesIntoLeg += travelled;
  state.miles += travelled;

  if (state.milesIntoLeg >= nextLandmark(state).leg) {
    state.routeIndex += 1;
    state.milesIntoLeg = 0;
    arriveAtLandmark(state, notices);
  }
  return notices;
}

function arriveAtLandmark(state, notices) {
  const key = state.route[state.routeIndex];
  const lm = LANDMARKS[key];
  state.status = 'atLandmark';

  if (lm.type === 'end') {
    state.won = true;
    state.status = 'done';
    state.pause = { type: 'win' };
    return;
  }
  if (lm.type === 'branch') {
    state.pause = { type: 'branch', landmark: key };
    return;
  }
  if (lm.type === 'river') {
    state.pause = { type: 'river', landmark: key, conditions: rollRiver(lm, state) };
    return;
  }
  if (lm.type === 'dalles') {
    state.pause = { type: 'dalles', landmark: key };
    return;
  }
  state.pause = { type: 'landmark', landmark: key };
}

export function chooseBranch(state, choiceIndex) {
  const key = state.route[state.routeIndex];
  const lm = LANDMARKS[key];
  const choice = lm.choices[choiceIndex];
  let tail;
  if (key === 'southPass') tail = [...choice.route, ...ROUTE_AFTER_SODA];
  else tail = [...choice.route, ...ROUTE_END];
  state.route = [...state.route.slice(0, state.routeIndex + 1), ...tail];
  state.pause = null;
  state.status = 'traveling';
}

// ---- Rivers ----------------------------------------------------------------

export function rollRiver(lm, state) {
  const wet = state.weather.condition !== 'clear' ? 0.8 : 0;
  const depth = Math.round((lm.river.baseDepth + rand(-1.5, 1.5) + wet) * 10) / 10;
  const swift = Math.max(1, Math.min(10, Math.round(lm.river.baseSwift + rand(-1, 2) + wet)));
  return { depth: Math.max(1, depth), swift };
}

export function crossRiver(state, method) {
  const key = state.route[state.routeIndex];
  const lm = LANDMARKS[key];
  const { depth, swift } = state.pause.conditions;
  const notices = [];
  let result = { ok: true, notices };

  const swamp = () => {
    const foodLost = Math.min(state.food, randInt(30, 120));
    const bulletsLost = Math.min(state.bullets, randInt(0, 150));
    const clothingLost = Math.min(state.clothing, randInt(0, 2));
    state.food -= foodLost; state.bullets -= bulletsLost; state.clothing -= clothingLost;
    state.misery += 15;
    let text = `Your wagon overturns in the river! You lose ${foodLost} lbs of food, ${bulletsLost} bullets, ${clothingLost} sets of clothing.`;
    if (depth > 4 && Math.random() < 0.25) {
      const victim = pick(aliveMembers(state));
      if (victim) { victim.affliction = null; killMember(state, victim, notices); text += '';
      }
    }
    notices.push({ type: 'bad', text });
  };

  switch (method) {
    case 'ford': {
      if (depth <= 2.5) notices.push({ type: 'info', text: 'You ford the river safely.' });
      else if (depth <= 3.5) { if (Math.random() < 0.35) swamp(); else notices.push({ type: 'info', text: 'It was a struggle, but you ford the river safely.' }); }
      else { if (Math.random() < 0.8) swamp(); else notices.push({ type: 'info', text: 'Against the odds, you ford the deep river safely!' }); }
      break;
    }
    case 'caulk': {
      const failChance = Math.max(0.05, (depth - 3) * 0.08 + (swift - 2) * 0.05);
      if (Math.random() < failChance) swamp();
      else notices.push({ type: 'info', text: 'You caulk the wagon and float it across safely.' });
      break;
    }
    case 'ferry': {
      const ferry = lm.river.ferry;
      if (!ferry) return { ok: false, notices: [{ type: 'warn', text: 'There is no ferry at this crossing.' }] };
      if (state.cash < ferry.cost) return { ok: false, notices: [{ type: 'warn', text: `The ferry costs $${ferry.cost}. You don't have enough money.` }] };
      state.cash -= ferry.cost;
      state.daysLost += ferry.days;
      notices.push({ type: 'info', text: `You wait ${ferry.days} days and cross safely on the ferry ($${ferry.cost}).` });
      break;
    }
    case 'guide': {
      const guide = lm.river.guide;
      if (!guide) return { ok: false, notices: [{ type: 'warn', text: 'There is no guide at this crossing.' }] };
      if (state.clothing < guide.clothing) return { ok: false, notices: [{ type: 'warn', text: `The guide asks for ${guide.clothing} sets of clothing. You don't have enough.` }] };
      state.clothing -= guide.clothing;
      notices.push({ type: 'info', text: 'A Shoshone guide leads you across the river safely.' });
      break;
    }
    case 'wait': {
      state.daysLost += 1;
      state.pause.conditions = rollRiver(lm, state);
      notices.push({ type: 'info', text: 'You camp by the river for a day. Conditions may change.' });
      return { ok: false, waited: true, notices };
    }
  }
  if (!state.dead) { state.pause = null; state.status = 'traveling'; }
  return result;
}

// ---- The Dalles: final choice ----------------------------------------------

export function chooseDalles(state, method) {
  const notices = [];
  if (method === 'raft') {
    if (Math.random() < 0.35) {
      const foodLost = Math.min(state.food, randInt(40, 150));
      state.food -= foodLost;
      state.misery += 15;
      notices.push({ type: 'bad', text: `Your raft hits rocks in the Columbia rapids! You lose ${foodLost} lbs of food.` });
      if (Math.random() < 0.2) {
        const victim = pick(aliveMembers(state));
        if (victim) killMember(state, victim, notices);
      }
    } else {
      notices.push({ type: 'info', text: 'You raft down the mighty Columbia River without incident.' });
    }
  } else {
    const toll = 10;
    if (state.cash >= toll) {
      state.cash -= toll;
      state.daysLost += 4;
      notices.push({ type: 'info', text: `You take the Barlow Toll Road ($${toll}, slow but safe).` });
    } else {
      notices.push({ type: 'warn', text: "You can't afford the $10 toll — you must raft the river!" });
      return { forced: 'raft', notices };
    }
  }
  if (!state.dead) { state.pause = null; state.status = 'traveling'; }
  return { notices };
}

// ---- Rest / trade / hunt hooks ----------------------------------------------

export function rest(state, days) {
  state.status = 'resting';
  state.restDays = days;
}
export function restTick(state) {
  const notices = advanceDay(state);
  state.restDays -= 1;
  if (state.restDays <= 0 && state.status === 'resting') state.status = 'traveling';
  return notices;
}

export function tradeOffer(state) {
  const offers = [
    { give: { food: 50 }, get: { clothing: 1 }, text: '50 lbs of food for 1 set of clothing' },
    { give: { clothing: 1 }, get: { food: 40 }, text: '1 set of clothing for 40 lbs of food' },
    { give: { bullets: 60 }, get: { food: 50 }, text: '60 bullets for 50 lbs of food' },
    { give: { food: 100 }, get: { oxen: 1 }, text: '100 lbs of food for an ox' },
    { give: { oxen: 1 }, get: { food: 120 }, text: 'an ox for 120 lbs of food' },
    { give: { cash: 15 }, get: { partWheel: 1 }, text: '$15 for a spare wagon wheel' },
  ];
  if (Math.random() < 0.35) return null; // nobody wants to trade today
  const affordable = offers.filter((o) =>
    (!o.give.food || state.food >= o.give.food) &&
    (!o.give.clothing || state.clothing >= o.give.clothing) &&
    (!o.give.bullets || state.bullets >= o.give.bullets) &&
    (!o.give.oxen || state.oxen > 2) &&
    (!o.give.cash || state.cash >= o.give.cash));
  return affordable.length ? pick(affordable) : null;
}

export function acceptTrade(state, offer) {
  if (offer.give.food) state.food -= offer.give.food;
  if (offer.give.clothing) state.clothing -= offer.give.clothing;
  if (offer.give.bullets) state.bullets -= offer.give.bullets;
  if (offer.give.oxen) state.oxen -= offer.give.oxen;
  if (offer.give.cash) state.cash -= offer.give.cash;
  if (offer.get.food) state.food += offer.get.food;
  if (offer.get.clothing) state.clothing += offer.get.clothing;
  if (offer.get.oxen) state.oxen += offer.get.oxen;
  if (offer.get.partWheel) state.parts.wheel += 1;
}

// ---- Scoring ----------------------------------------------------------------

export function finalScore(state) {
  const label = healthLabel(state.misery);
  const perPerson = SCORE.personByHealth[label] ?? 200;
  const people = aliveMembers(state).length;
  const spares = state.parts.wheel + state.parts.axle + state.parts.tongue;
  const breakdown = [
    { item: `${people} people in ${label} health`, points: people * perPerson },
    { item: '1 wagon', points: SCORE.wagon },
    { item: `${state.oxen} oxen`, points: state.oxen * SCORE.ox },
    { item: `${spares} spare parts`, points: spares * SCORE.sparePart },
    { item: `${state.clothing} sets of clothing`, points: state.clothing * SCORE.clothingSet },
    { item: `${state.bullets} bullets`, points: Math.floor(state.bullets / SCORE.bulletsPer) },
    { item: `${Math.floor(state.food)} lbs of food`, points: Math.floor(state.food / SCORE.foodPer) },
    { item: `$${state.cash.toFixed(2)} cash`, points: Math.floor(state.cash / SCORE.cashPer) },
  ];
  const subtotal = breakdown.reduce((s, b) => s + b.points, 0);
  return {
    breakdown, subtotal,
    multiplier: state.occupation.multiplier,
    total: subtotal * state.occupation.multiplier,
  };
}
