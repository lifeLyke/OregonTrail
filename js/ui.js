// UI controller: screens, travel loop ticker, message queue, canvas scenes.

import * as data from './data.js';
import * as engine from './engine.js';
import { startHunt } from './hunting.js';

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];

let state = null;
let ticker = null;
let messageQueue = [];
let sceneAnim = null;
let hunt = null;

// ---- Screen management -------------------------------------------------------

function show(id) {
  $$('.screen').forEach((s) => s.classList.add('hidden'));
  $(`#screen-${id}`).classList.remove('hidden');
  if (id !== 'travel') stopTicker();
}

$$('[data-goto]').forEach((b) => b.addEventListener('click', () => show(b.dataset.goto)));

// ---- Title ---------------------------------------------------------------------

$('#btn-new-game').addEventListener('click', beginSetup);
$('#btn-learn').addEventListener('click', () => show('learn'));
$('#btn-scores').addEventListener('click', () => { renderScores(); show('scores'); });

function renderScores() {
  const scores = JSON.parse(localStorage.getItem('oregon-top-ten') || '[]');
  const list = $('#score-list');
  list.innerHTML = '';
  if (!scores.length) list.innerHTML = '<li>No one has made it to Oregon yet...</li>';
  for (const s of scores) {
    const li = document.createElement('li');
    li.innerHTML = `${escapeHtml(s.name)} the ${s.occupation} — <b>${s.score}</b>`;
    list.appendChild(li);
  }
}

function saveScore(entry) {
  const scores = JSON.parse(localStorage.getItem('oregon-top-ten') || '[]');
  scores.push(entry);
  scores.sort((a, b) => b.score - a.score);
  localStorage.setItem('oregon-top-ten', JSON.stringify(scores.slice(0, 10)));
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---- Setup ----------------------------------------------------------------------

let setupChoice = {};

function beginSetup() {
  setupChoice = {};
  const list = $('#occupation-list');
  list.innerHTML = '';
  for (const occ of data.OCCUPATIONS) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = `${occ.label} ($${occ.cash})`;
    b.addEventListener('click', () => { setupChoice.occupationId = occ.id; askNames(); });
    list.appendChild(b);
  }
  show('setup');
}

function askNames() {
  const wrap = $('#name-inputs');
  wrap.innerHTML = '';
  const labels = ['Wagon leader', 'Member 2', 'Member 3', 'Member 4', 'Member 5'];
  const defaults = ['You', 'Anna', 'Silas', 'Mary', 'Gus'];
  labels.forEach((label, i) => {
    const l = document.createElement('label');
    l.textContent = label;
    const input = document.createElement('input');
    input.maxLength = 16;
    input.value = defaults[i];
    input.autocomplete = 'off';
    wrap.appendChild(l);
    wrap.appendChild(input);
  });
  show('names');
}

$('#btn-names-done').addEventListener('click', () => {
  setupChoice.names = $$('#name-inputs input').map((i, n) => i.value.trim() || `Pioneer ${n + 1}`);
  const list = $('#month-list');
  list.innerHTML = '';
  for (const m of data.START_MONTHS) {
    const b = document.createElement('button');
    b.className = 'btn';
    b.textContent = m.label;
    b.addEventListener('click', () => {
      setupChoice.startMonth = m.month;
      state = engine.newGame(setupChoice);
      openStore(true);
    });
    list.appendChild(b);
  }
  show('month');
});

// ---- Store ------------------------------------------------------------------------

const STORE_GOODS = [
  { key: 'oxenYoke', name: 'Oxen (yoke of 2)', unit: 'yoke' },
  { key: 'foodLb50', name: 'Food (50 lb sack)', unit: 'sack' },
  { key: 'clothingSet', name: 'Clothing', unit: 'set' },
  { key: 'bulletBox', name: `Ammunition (box of ${data.BULLETS_PER_BOX})`, unit: 'box' },
  { key: 'partWheel', name: 'Spare wagon wheel', unit: '' },
  { key: 'partAxle', name: 'Spare wagon axle', unit: '' },
  { key: 'partTongue', name: 'Spare wagon tongue', unit: '' },
];

let cart = {};

function unitPrice(key) {
  const p = engine.storePrices(state);
  if (key === 'foodLb50') return p.foodLb * 50;
  if (key.startsWith('part')) return p.sparePart;
  return p[key];
}

function openStore(isMatts) {
  cart = {};
  $('#store-title').textContent = isMatts ? "Matt's General Store, Independence" : `${engine.currentLandmark(state).name} — Trading Post`;
  $('#store-hint').textContent = isMatts
    ? 'Matt says: "You\'ll need at least 3 yoke of oxen, 200 lbs of food per person, and clothes for the cold."'
    : `Prices are higher out here (×${engine.priceFactorAt(state)}).`;
  renderStore();
  show('store');
}

function renderStore() {
  const wrap = $('#store-items');
  wrap.innerHTML = '';
  for (const g of STORE_GOODS) {
    const row = document.createElement('div');
    row.className = 'store-item';
    const qty = cart[g.key] || 0;
    row.innerHTML = `
      <div><div class="name">${g.name}</div><div class="price">$${unitPrice(g.key).toFixed(2)} ${g.unit && 'per ' + g.unit}</div></div>
      <button data-dec="${g.key}">−</button>
      <span class="qty">${qty}</span>
      <button data-inc="${g.key}">+</button>`;
    wrap.appendChild(row);
  }
  const bill = STORE_GOODS.reduce((s, g) => s + unitPrice(g.key) * (cart[g.key] || 0), 0);
  $('#store-bill').textContent = `$${bill.toFixed(2)}`;
  $('#store-cash').textContent = `$${state.cash.toFixed(2)}`;
  $$('#store-items [data-inc]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.inc;
    const newBill = bill + unitPrice(key);
    if (newBill <= state.cash + 1e-9) { cart[key] = (cart[key] || 0) + 1; renderStore(); }
  }));
  $$('#store-items [data-dec]').forEach((b) => b.addEventListener('click', () => {
    const key = b.dataset.dec;
    if (cart[key] > 0) { cart[key] -= 1; renderStore(); }
  }));
}

$('#btn-store-done').addEventListener('click', () => {
  const atStart = state.miles === 0;
  const yokes = (cart.oxenYoke || 0) + Math.floor(state.oxen / 2);
  if (atStart && yokes < 1) {
    alert('Matt says: "You\'ll never make it without at least one yoke of oxen!"');
    return;
  }
  for (const g of STORE_GOODS) {
    const qty = cart[g.key] || 0;
    if (!qty) continue;
    if (g.key === 'foodLb50') engine.buy(state, 'foodLb', qty * 50);
    else if (g.key.startsWith('part')) for (let i = 0; i < qty; i++) engine.buyPart(state, g.key.slice(4).toLowerCase());
    else engine.buy(state, g.key, qty);
  }
  if (atStart) {
    queueMessage(`You set out from Independence on ${engine.dateString(state)}. Good luck!`);
  }
  enterTravel();
});

// ---- Travel loop --------------------------------------------------------------------

function enterTravel() {
  show('travel');
  $('#btn-buy').disabled = engine.currentLandmark(state).type !== 'fort';
  closeSubmenu();
  renderStatus();
  drawScene(false);
  pumpMessages();
}

function startTicker() {
  if (ticker || state.status === 'done') return;
  if (state.status === 'atLandmark') { state.status = 'traveling'; state.pause = null; }
  $('#btn-continue').textContent = 'Camp (stop)';
  ticker = setInterval(tick, 550);
  animateScene();
}

function stopTicker() {
  clearInterval(ticker);
  ticker = null;
  if ($('#btn-continue')) $('#btn-continue').textContent = 'Continue on trail';
  cancelAnimationFrame(sceneAnim);
  sceneAnim = null;
}

function tick() {
  const notices = engine.advanceDay(state);
  renderStatus();
  const important = notices.filter((n) => n.type !== 'info');
  for (const n of notices) queueMessage(n.text, n.type);
  if (state.pause || state.status === 'stuck' || important.length) {
    stopTicker();
    pumpMessages();
  }
}

$('#btn-continue').addEventListener('click', () => {
  if (messageQueue.length) return;
  if (ticker) { stopTicker(); drawScene(false); return; }
  if (state.pause) { handlePause(); return; }
  if (state.status === 'stuck' && state.brokenPart) { handleStuck(); return; }
  startTicker();
});

// ---- Messages -------------------------------------------------------------------------

function queueMessage(text, type = 'info') {
  messageQueue.push({ text, type });
}

function pumpMessages() {
  const box = $('#message-box');
  if (!messageQueue.length) {
    box.classList.add('hidden');
    if (state && state.pause) handlePause();
    else if (state && state.status === 'stuck' && state.brokenPart) handleStuck();
    return;
  }
  const m = messageQueue[0];
  $('#message-text').innerHTML = `<span class="${m.type === 'death' ? 'death' : ''}">${escapeHtml(m.text)}</span>`;
  box.classList.remove('hidden');
}

$('#btn-message-ok').addEventListener('click', () => {
  messageQueue.shift();
  pumpMessages();
});

// ---- Pauses (landmarks, rivers, branches, endings) ---------------------------------------

function handlePause() {
  const p = state.pause;
  if (!p) return;
  switch (p.type) {
    case 'landmark': {
      const lm = data.LANDMARKS[p.landmark];
      state.pause = null;
      $('#btn-buy').disabled = lm.type !== 'fort';
      queueMessage(`You are now at ${lm.name}. (${Math.round(state.miles)} miles from Independence)`);
      if (lm.type === 'fort') queueMessage('There is a fort here. You may buy supplies or rest before moving on.');
      pumpMessages();
      break;
    }
    case 'branch': showBranch(p); break;
    case 'river': showRiver(p); break;
    case 'dalles': showDalles(p); break;
    case 'win': showWin(); break;
    case 'gameover': showGameOver(p); break;
  }
  renderStatus();
}

function handleStuck() {
  const part = state.brokenPart;
  const menu = openSubmenu(`Your wagon has a broken ${part}.`);
  if (state.parts[part] > 0) {
    addBtn(menu, `Use your spare ${part}`, () => {
      engine.repairWithSpare(state);
      closeSubmenu();
      queueMessage(`You replace the broken ${part}. You can move on.`);
      pumpMessages();
    });
  }
  addBtn(menu, 'Try to repair it (camp for the day)', () => { closeSubmenu(); startTicker(); });
}

function showBranch(p) {
  const lm = data.LANDMARKS[p.landmark];
  const menu = openSubmenu(`You are at ${lm.name}. The trail divides here. Which way?`);
  lm.choices.forEach((c, i) => addBtn(menu, c.label, () => {
    engine.chooseBranch(state, i);
    closeSubmenu();
    $('#btn-buy').disabled = true;
    renderStatus();
  }));
}

function showRiver(p) {
  const lm = data.LANDMARKS[p.landmark];
  const { depth, swift } = p.conditions;
  const swiftLabel = swift <= 3 ? 'slow-moving' : swift <= 6 ? 'swift' : 'very swift';
  const menu = openSubmenu(
    `You are at the ${lm.name}. The river is ${depth.toFixed(1)} feet deep and ${swiftLabel}.`);
  const act = (method) => () => {
    const result = engine.crossRiver(state, method);
    closeSubmenu();
    for (const n of result.notices) queueMessage(n.text, n.type);
    renderStatus();
    pumpMessages();
    if (result.waited) { /* pause persists; pumpMessages will re-open river menu */ }
  };
  addBtn(menu, 'Ford the river', act('ford'));
  addBtn(menu, 'Caulk the wagon and float across', act('caulk'));
  if (lm.river.ferry) addBtn(menu, `Take the ferry ($${lm.river.ferry.cost}, ${lm.river.ferry.days} days)`, act('ferry'));
  if (lm.river.guide) addBtn(menu, `Hire a Shoshone guide (${lm.river.guide.clothing} sets of clothing)`, act('guide'));
  addBtn(menu, 'Wait a day and see', act('wait'));
}

function showDalles(p) {
  const menu = openSubmenu(
    'You are at The Dalles. The Columbia River gorge blocks the way. You can raft the rapids, or take the Barlow Toll Road around Mount Hood.');
  const act = (method) => () => {
    const result = engine.chooseDalles(state, method);
    closeSubmenu();
    for (const n of result.notices) queueMessage(n.text, n.type);
    if (result.forced === 'raft') {
      const r2 = engine.chooseDalles(state, 'raft');
      for (const n of r2.notices) queueMessage(n.text, n.type);
    }
    renderStatus();
    pumpMessages();
  };
  addBtn(menu, 'Raft down the Columbia River', act('raft'));
  addBtn(menu, 'Take the Barlow Toll Road ($10)', act('barlow'));
}

function showGameOver(p) {
  stopTicker();
  const deadNames = state.party.filter((m) => !m.alive).map((m) => `${m.name}`).join('\n');
  $('#tombstone-text').textContent = `Here lies\n${deadNames}`;
  $('#gameover-text').textContent = `The last of your party has died of ${p.cause}. The trail claims another wagon.`;
  show('gameover');
}

$('#btn-gameover-done').addEventListener('click', () => show('title'));

function showWin() {
  stopTicker();
  const score = engine.finalScore(state);
  const table = $('#win-score');
  table.innerHTML = '';
  for (const b of score.breakdown) {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(b.item)}</td><td>${b.points}</td>`;
    table.appendChild(tr);
  }
  const tr = document.createElement('tr');
  tr.className = 'total';
  tr.innerHTML = `<td>Subtotal ${score.subtotal} × ${score.multiplier} (${state.occupation.id})</td><td>${score.total}</td>`;
  table.appendChild(tr);
  $('#btn-win-done').onclick = () => {
    saveScore({ name: state.party[0].name, occupation: state.occupation.id, score: score.total });
    renderScores();
    show('scores');
  };
  show('win');
}

// ---- Travel actions -----------------------------------------------------------------------

$$('#travel-actions [data-action]').forEach((b) => b.addEventListener('click', () => {
  if (messageQueue.length || state.pause) return;
  stopTicker();
  drawScene(false);
  actions[b.dataset.action]();
}));

const actions = {
  supplies() {
    const menu = openSubmenu('Your supplies');
    const spares = state.parts;
    menu.insertAdjacentHTML('beforeend', `<table>
      <tr><td>Oxen</td><td>${state.oxen} (${Math.floor(state.oxen / 2)} yoke)</td></tr>
      <tr><td>Food</td><td>${Math.floor(state.food)} lbs</td></tr>
      <tr><td>Clothing</td><td>${state.clothing} sets</td></tr>
      <tr><td>Bullets</td><td>${state.bullets}</td></tr>
      <tr><td>Spare wheels / axles / tongues</td><td>${spares.wheel} / ${spares.axle} / ${spares.tongue}</td></tr>
      <tr><td>Cash</td><td>$${state.cash.toFixed(2)}</td></tr>
      ${state.party.map((m) => `<tr><td>${escapeHtml(m.name)}</td><td>${m.alive ? (m.affliction ? m.affliction.label : 'well') : 'dead'}</td></tr>`).join('')}
    </table>`);
    addBtn(menu, 'Close', closeSubmenu);
  },
  map() {
    const menu = openSubmenu('The trail ahead');
    let total = 0;
    state.route.forEach((key, i) => {
      const lm = data.LANDMARKS[key];
      total += lm.leg || 0;
      const cls = i < state.routeIndex ? 'past' : i === state.routeIndex ? 'here' : '';
      menu.insertAdjacentHTML('beforeend',
        `<div class="map-row ${cls}"><span>${i === state.routeIndex ? '➤ ' : ''}${lm.name}</span><span>${total} mi</span></div>`);
    });
    menu.insertAdjacentHTML('beforeend', `<div class="map-row"><span>(route continues at the next fork)</span><span></span></div>`);
    addBtn(menu, 'Close', closeSubmenu);
  },
  pace() {
    const menu = openSubmenu('Set the pace');
    for (const p of data.PACES) {
      addBtn(menu, `${p.label}${state.paceId === p.id ? '  ◄ current' : ''}`, () => {
        state.paceId = p.id; closeSubmenu(); renderStatus();
      });
    }
  },
  rations() {
    const menu = openSubmenu('Set food rations');
    for (const r of data.RATIONS) {
      addBtn(menu, `${r.label} (${r.lbsPerPersonPerDay} lbs/person/day)${state.rationsId === r.id ? '  ◄ current' : ''}`, () => {
        state.rationsId = r.id; closeSubmenu(); renderStatus();
      });
    }
  },
  rest() {
    const menu = openSubmenu('How many days do you want to rest?');
    for (const days of [1, 3, 5, 9]) {
      addBtn(menu, `${days} day${days > 1 ? 's' : ''}`, () => { closeSubmenu(); doRest(days); });
    }
    addBtn(menu, 'Cancel', closeSubmenu);
  },
  trade() {
    const offer = engine.tradeOffer(state);
    const menu = openSubmenu(offer
      ? `A passing emigrant offers: ${offer.text}. Trade?`
      : 'You look around, but no one wants to trade today.');
    if (offer) {
      addBtn(menu, 'Yes, trade', () => { engine.acceptTrade(state, offer); closeSubmenu(); renderStatus(); });
      addBtn(menu, 'No, thanks', closeSubmenu);
    } else {
      addBtn(menu, 'Close', closeSubmenu);
    }
  },
  hunt() {
    if (state.bullets <= 0) {
      const menu = openSubmenu('You have no bullets! You cannot hunt.');
      addBtn(menu, 'Close', closeSubmenu);
      return;
    }
    beginHunt();
  },
  buy() {
    if (engine.currentLandmark(state).type === 'fort') openStore(false);
  },
};

function doRest(days) {
  engine.rest(state, days);
  const restTicker = setInterval(() => {
    const notices = engine.restTick(state);
    renderStatus();
    for (const n of notices) queueMessage(n.text, n.type);
    if (state.restDays <= 0 || state.status === 'done' || notices.length) {
      clearInterval(restTicker);
      if (state.status === 'resting') state.status = 'traveling';
      queueMessage('You break camp, feeling better rested.');
      pumpMessages();
    }
  }, 300);
}

// ---- Submenu helpers ---------------------------------------------------------------------

function openSubmenu(title) {
  const menu = $('#submenu');
  menu.innerHTML = `<h3>${escapeHtml(title)}</h3>`;
  menu.classList.remove('hidden');
  $('#travel-actions').classList.add('hidden');
  return menu;
}
function closeSubmenu() {
  $('#submenu').classList.add('hidden');
  $('#travel-actions').classList.remove('hidden');
}
function addBtn(parent, label, fn) {
  const b = document.createElement('button');
  b.className = 'btn';
  b.textContent = label;
  b.addEventListener('click', fn);
  parent.appendChild(b);
  return b;
}

// ---- Hunting ------------------------------------------------------------------------------

function beginHunt() {
  show('hunt');
  const canvas = $('#hunt-canvas');
  hunt = startHunt({
    canvas,
    zone: engine.zoneAt(state.miles),
    bullets: state.bullets,
    onUpdate({ meat, bulletsLeft, secondsLeft }) {
      $('#hunt-hud').innerHTML =
        `<span>Meat: ${meat} lbs</span><span>Bullets: ${bulletsLeft}</span><span>0:${String(secondsLeft).padStart(2, '0')}</span>`;
    },
    onDone({ meat, meatShot, bulletsUsed }) {
      hunt = null;
      state.bullets -= bulletsUsed;
      state.food += meat;
      const wasted = meatShot - meat;
      queueMessage(meatShot === 0
        ? 'You return to the wagon empty-handed.'
        : `You shot ${meatShot} lbs of meat${wasted > 0 ? `, but can only carry ${meat} lbs back to the wagon` : ''}.`);
      enterTravel();
    },
  });
}

$('#btn-hunt-done').addEventListener('click', () => { if (hunt) hunt.finish(); });

// ---- Status panel -------------------------------------------------------------------------

function renderStatus() {
  if (!state) return;
  const next = engine.nextLandmark(state);
  const rows = [
    ['Date', engine.dateString(state)],
    ['Weather', `${state.weather.condition}, ${state.weather.temp}°F`],
    ['Health', engine.healthLabel(state.misery)],
    ['Food', `${Math.floor(state.food)} lbs`],
    ['Next landmark', next ? `${next.name.split(',')[0]} — ${Math.ceil(engine.milesToNextLandmark(state))} mi` : '—'],
    ['Miles traveled', `${Math.round(state.miles)} mi`],
  ];
  $('#status-panel').innerHTML = rows.map(([k, v]) => `<span class="k">${k}</span><span class="v">${escapeHtml(String(v))}</span>`).join('');
}

// ---- Travel scene canvas --------------------------------------------------------------------

let sceneOffset = 0;

function drawScene(moving) {
  const canvas = $('#travel-canvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  const zone = state ? engine.zoneAt(state.miles) : 'plains';
  const snow = state && state.weather.condition === 'snow';
  const rain = state && state.weather.condition === 'rain';

  ctx.fillStyle = snow ? '#aaaaaa' : rain ? '#555577' : '#55aaff';
  ctx.fillRect(0, 0, W, H * 0.62);

  // Distant terrain by zone.
  ctx.fillStyle = zone === 'mountains' ? '#aaaaaa' : zone === 'northwest' ? '#005500' : '#00aa00';
  if (zone === 'mountains' || zone === 'highPlains') {
    for (let i = 0; i < 5; i++) {
      const bx = ((i * 90 - sceneOffset * 0.3) % (W + 120)) - 60;
      const h = zone === 'mountains' ? 42 : 18;
      ctx.beginPath();
      ctx.moveTo(bx, H * 0.62); ctx.lineTo(bx + 45, H * 0.62 - h); ctx.lineTo(bx + 90, H * 0.62);
      ctx.fill();
    }
  }

  // Ground and trail.
  ctx.fillStyle = snow ? '#dddddd' : '#00aa00';
  ctx.fillRect(0, H * 0.62, W, H);
  ctx.fillStyle = snow ? '#aaaaaa' : '#aa5500';
  ctx.fillRect(0, H * 0.78, W, 16);
  ctx.fillStyle = snow ? '#888888' : '#804000';
  for (let i = 0; i < 8; i++) {
    const rx = ((i * 60 - sceneOffset) % (W + 60)) - 30;
    ctx.fillRect(rx, H * 0.83, 18, 3);
  }

  drawWagon(ctx, W * 0.42, H * 0.72, moving ? sceneOffset : 0);

  if (rain || snow) {
    ctx.fillStyle = snow ? '#ffffff' : '#5555ff';
    for (let i = 0; i < 40; i++) {
      const px = (i * 53 + sceneOffset * 4) % W;
      const py = (i * 37 + sceneOffset * 7) % (H * 0.7);
      if (snow) ctx.fillRect(px, py, 2, 2);
      else ctx.fillRect(px, py, 1, 5);
    }
  }
}

function drawWagon(ctx, x, y, t) {
  const bob = Math.sin(t * 0.4) * 1.5;
  // Oxen (two, ahead of the wagon).
  ctx.fillStyle = '#804000';
  ctx.fillRect(x + 44, y - 8 + bob * 0.4, 26, 13);           // body
  ctx.fillRect(x + 66, y - 14 + bob * 0.4, 10, 10);          // head
  ctx.fillRect(x + 47, y + 5, 4, 11); ctx.fillRect(x + 62, y + 5, 4, 11); // legs
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(x + 68, y - 17 + bob * 0.4, 3, 4);            // horn
  // Tongue.
  ctx.fillStyle = '#553300';
  ctx.fillRect(x + 26, y - 2, 20, 3);
  // Canvas cover sits directly on the wagon box.
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x, y - 8 + bob, 26, 16, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#aa5500';
  ctx.fillRect(x - 28, y - 8 + bob, 56, 14);
  // Wheels with rotating spokes.
  for (const wx of [x - 16, x + 14]) {
    ctx.strokeStyle = '#553300';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(wx, y + 8, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    for (let s = 0; s < 2; s++) {
      const a = t * 0.5 + s * Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(wx - Math.cos(a) * 7, y + 8 - Math.sin(a) * 7);
      ctx.lineTo(wx + Math.cos(a) * 7, y + 8 + Math.sin(a) * 7);
      ctx.stroke();
    }
  }
}

function animateScene() {
  if (!ticker) return;
  sceneOffset += 1.2;
  drawScene(true);
  sceneAnim = requestAnimationFrame(animateScene);
}

// ---- Title art -------------------------------------------------------------------------------

(function drawTitle() {
  const canvas = $('#title-canvas');
  const ctx = canvas.getContext('2d');
  const W = canvas.width, H = canvas.height;
  // Sunset over the plains.
  const grad = ['#0000aa', '#5555ff', '#ff5555', '#ffff55'];
  grad.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(0, i * H * 0.14, W, H * 0.16); });
  ctx.fillStyle = '#ffff55';
  ctx.beginPath(); ctx.arc(W * 0.72, H * 0.5, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, H * 0.58, W, H);
  // Silhouette wagon.
  ctx.fillRect(W * 0.32, H * 0.52, 60, 14);
  ctx.beginPath(); ctx.ellipse(W * 0.32 + 30, H * 0.52, 31, 15, 0, Math.PI, 0); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.32 + 12, H * 0.68, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(W * 0.32 + 48, H * 0.68, 9, 0, Math.PI * 2); ctx.fill();
})();

// Keyboard support (desktop): Enter = primary action.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const box = $('#message-box');
  if (!box.classList.contains('hidden')) { $('#btn-message-ok').click(); return; }
  if (!$('#screen-travel').classList.contains('hidden')) $('#btn-continue').click();
});

show('title');
