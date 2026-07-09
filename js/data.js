// Game data tables for The Oregon Trail (modeled on the 1990 MECC DOS version).
// All numbers live here so tuning never requires engine changes.
// Sources and open questions: docs/RESEARCH.md

export const START_YEAR = 1848;

export const OCCUPATIONS = [
  { id: 'banker',    label: 'Be a banker from Boston',     cash: 1600, multiplier: 1 },
  { id: 'carpenter', label: 'Be a carpenter from Ohio',    cash: 800,  multiplier: 2 },
  { id: 'farmer',    label: 'Be a farmer from Illinois',   cash: 400,  multiplier: 3 },
];

export const START_MONTHS = [
  { month: 3, label: 'March' },
  { month: 4, label: 'April' },
  { month: 5, label: 'May' },
  { month: 6, label: 'June' },
  { month: 7, label: 'July' },
];

// Base prices at Matt's General Store (Independence).
// Forts multiply these by their priceFactor.
export const PRICES = {
  oxenYoke: 40,      // one yoke = 2 oxen
  foodLb: 0.20,
  clothingSet: 10,
  bulletBox: 2,      // box of 20 bullets
  sparePart: 10,     // wheel, axle, or tongue
};
export const BULLETS_PER_BOX = 20;

// Landmark types: start, fort (store+trade), river, landmark (scenery/rest), branch, end
// Legs are miles from the previous landmark on that route.
export const LANDMARKS = {
  independence:     { name: 'Independence, Missouri',   type: 'start' },
  kansasRiver:      { name: 'Kansas River Crossing',    type: 'river', leg: 102,
                      river: { baseDepth: 4.0, baseSwift: 2, ferry: { cost: 5, days: 2 } } },
  bigBlueRiver:     { name: 'Big Blue River Crossing',  type: 'river', leg: 83,
                      river: { baseDepth: 3.2, baseSwift: 2 } },
  fortKearney:      { name: 'Fort Kearney',             type: 'fort', leg: 119, priceFactor: 1.25 },
  chimneyRock:      { name: 'Chimney Rock',             type: 'landmark', leg: 250 },
  fortLaramie:      { name: 'Fort Laramie',             type: 'fort', leg: 86, priceFactor: 1.5 },
  independenceRock: { name: 'Independence Rock',        type: 'landmark', leg: 190 },
  southPass:        { name: 'South Pass',               type: 'branch', leg: 102,
                      choices: [
                        { label: 'Head for Fort Bridger', route: ['fortBridger', 'sodaSpringsLong'] },
                        { label: 'Take the Green River shortcut', route: ['greenRiver', 'sodaSpringsShort'] },
                      ] },
  fortBridger:      { name: 'Fort Bridger',             type: 'fort', leg: 125, priceFactor: 1.75 },
  sodaSpringsLong:  { name: 'Soda Springs',             type: 'landmark', leg: 162, alias: 'sodaSprings' },
  greenRiver:       { name: 'Green River Crossing',     type: 'river', leg: 57,
                      river: { baseDepth: 5.5, baseSwift: 4, ferry: { cost: 8, days: 3 } } },
  sodaSpringsShort: { name: 'Soda Springs',             type: 'landmark', leg: 144, alias: 'sodaSprings' },
  fortHall:         { name: 'Fort Hall',                type: 'fort', leg: 57, priceFactor: 2.0 },
  snakeRiver:       { name: 'Snake River Crossing',     type: 'river', leg: 182,
                      river: { baseDepth: 5.0, baseSwift: 5, guide: { clothing: 3 } } },
  fortBoise:        { name: 'Fort Boise',               type: 'fort', leg: 114, priceFactor: 2.25 },
  blueMountains:    { name: 'Blue Mountains',           type: 'branch', leg: 160,
                      choices: [
                        { label: 'Head for Fort Walla Walla', route: ['fortWallaWalla', 'theDallesLong'] },
                        { label: 'Go directly to The Dalles', route: ['theDallesShort'] },
                      ] },
  fortWallaWalla:   { name: 'Fort Walla Walla',         type: 'fort', leg: 55, priceFactor: 2.5 },
  theDallesLong:    { name: 'The Dalles',               type: 'dalles', leg: 120, alias: 'theDalles' },
  theDallesShort:   { name: 'The Dalles',               type: 'dalles', leg: 125, alias: 'theDalles' },
  willametteValley: { name: 'Willamette Valley, Oregon', type: 'end', leg: 100 },
};

// Main route up to the first branch; branch choices splice in the rest.
export const INITIAL_ROUTE = [
  'independence', 'kansasRiver', 'bigBlueRiver', 'fortKearney', 'chimneyRock',
  'fortLaramie', 'independenceRock', 'southPass',
];
export const ROUTE_AFTER_SODA = ['fortHall', 'snakeRiver', 'fortBoise', 'blueMountains'];
export const ROUTE_END = ['willametteValley'];

export const PACES = [
  { id: 'steady',    label: 'steady',    speedFactor: 0.7,  misery: 0 },
  { id: 'strenuous', label: 'strenuous', speedFactor: 0.85, misery: 2 },
  { id: 'grueling',  label: 'grueling',  speedFactor: 1.0,  misery: 4 },
];

export const RATIONS = [
  { id: 'filling',   label: 'filling',    lbsPerPersonPerDay: 3, misery: 0 },
  { id: 'meager',    label: 'meager',     lbsPerPersonPerDay: 2, misery: 2 },
  { id: 'barebones', label: 'bare bones', lbsPerPersonPerDay: 1, misery: 4 },
];

// Health label thresholds on the hidden misery score.
export const HEALTH_LEVELS = [
  { max: 34,  label: 'good' },
  { max: 69,  label: 'fair' },
  { max: 104, label: 'poor' },
  { max: 139, label: 'very poor' },
];
export const MISERY_DEATH = 140;

// Weather zones by trail mile.
export const ZONES = [
  { max: 360,      id: 'plains' },
  { max: 950,      id: 'highPlains' },
  { max: 1500,     id: 'mountains' },
  { max: Infinity, id: 'northwest' },
];

// Average temperature (F) by zone and month (index 1-12), with random spread.
export const ZONE_TEMPS = {
  plains:     { 1: 30, 2: 35, 3: 45, 4: 57, 5: 66, 6: 76, 7: 81, 8: 79, 9: 71, 10: 59, 11: 45, 12: 33 },
  highPlains: { 1: 25, 2: 29, 3: 38, 4: 48, 5: 58, 6: 68, 7: 75, 8: 73, 9: 63, 10: 51, 11: 36, 12: 27 },
  mountains:  { 1: 18, 2: 22, 3: 30, 4: 40, 5: 49, 6: 58, 7: 66, 8: 64, 9: 55, 10: 43, 11: 29, 12: 20 },
  northwest:  { 1: 34, 2: 38, 3: 44, 4: 50, 5: 57, 6: 63, 7: 69, 8: 69, 9: 62, 10: 52, 11: 42, 12: 36 },
};

// Precipitation chance by zone (rain above 35F, snow at/below).
export const ZONE_PRECIP = { plains: 0.22, highPlains: 0.15, mountains: 0.18, northwest: 0.3 };

export const DISEASES = [
  { id: 'cholera',    label: 'cholera',    severity: 35, days: 7 },
  { id: 'dysentery',  label: 'dysentery',  severity: 30, days: 8 },
  { id: 'typhoid',    label: 'typhoid fever', severity: 30, days: 10 },
  { id: 'measles',    label: 'measles',    severity: 20, days: 8 },
  { id: 'exhaustion', label: 'exhaustion', severity: 15, days: 5 },
];

export const INJURIES = [
  { id: 'brokenArm', label: 'a broken arm', severity: 20, days: 12 },
  { id: 'brokenLeg', label: 'a broken leg', severity: 25, days: 15 },
  { id: 'snakebite', label: 'a snakebite',  severity: 25, days: 8 },
];

// Random daily events: weight-based selection when an event fires.
// Effects are interpreted by the engine.
export const EVENTS = [
  { id: 'thief',       weight: 5, text: 'A thief comes during the night and steals supplies.', effect: 'theft' },
  { id: 'fire',        weight: 4, text: 'A fire breaks out in your wagon!', effect: 'fire' },
  { id: 'oxWanders',   weight: 6, text: 'One of your oxen wanders off. You lose time looking for it.', effect: 'loseDays', days: [1, 3] },
  { id: 'oxDies',      weight: 3, text: 'One of your oxen has died.', effect: 'loseOx' },
  { id: 'lostTrail',   weight: 5, text: 'You lose the trail and waste time finding it again.', effect: 'loseDays', days: [1, 4] },
  { id: 'wrongTrail',  weight: 3, text: 'You take the wrong trail and must backtrack.', effect: 'loseMiles', miles: [10, 30] },
  { id: 'roughTrail',  weight: 7, text: 'The trail is rough on everyone.', effect: 'misery', amount: 10 },
  { id: 'badWater',    weight: 6, text: 'You find only bad water. The party feels ill.', effect: 'misery', amount: 8, zones: ['highPlains', 'mountains'] },
  { id: 'noGrass',     weight: 4, text: 'There is little grass for the oxen.', effect: 'oxenTired' },
  { id: 'blizzard',    weight: 4, text: 'A blizzard strikes! You shelter in the wagon.', effect: 'blizzard', coldOnly: true },
  { id: 'thunderstorm',weight: 6, text: 'A severe thunderstorm slows you down.', effect: 'loseDays', days: [1, 1], warmOnly: true },
  { id: 'heavyFog',    weight: 4, text: 'Heavy fog. You lose your way for a while.', effect: 'loseDays', days: [1, 1] },
  { id: 'brokenWheel', weight: 5, text: 'A wagon wheel breaks.', effect: 'breakPart', part: 'wheel' },
  { id: 'brokenAxle',  weight: 4, text: 'A wagon axle breaks.', effect: 'breakPart', part: 'axle' },
  { id: 'brokenTongue',weight: 3, text: 'The wagon tongue breaks.', effect: 'breakPart', part: 'tongue' },
  { id: 'wildFruit',   weight: 4, text: 'You find wild fruit! (+20 lbs food)', effect: 'gainFood', amount: 20 },
  { id: 'abandoned',   weight: 3, text: 'You find an abandoned wagon and salvage supplies.', effect: 'salvage' },
  { id: 'helpfulFolk', weight: 3, text: 'Friendly travelers share some of their food. (+30 lbs)', effect: 'gainFood', amount: 30 },
];

// Huntable animals: weights vary by zone; meat in lbs.
export const ANIMALS = [
  { id: 'squirrel', label: 'squirrel', meat: 2,   size: 9,  speed: 70,  color: '#8a8a8a' },
  { id: 'rabbit',   label: 'rabbit',   meat: 2,   size: 10, speed: 95,  color: '#c0c0c0' },
  { id: 'deer',     label: 'deer',     meat: 55,  size: 20, speed: 60,  color: '#a05a2c' },
  { id: 'elk',      label: 'elk',      meat: 250, size: 26, speed: 50,  color: '#7a4a1e' },
  { id: 'bear',     label: 'bear',     meat: 100, size: 26, speed: 35,  color: '#4a3020' },
  { id: 'buffalo',  label: 'buffalo',  meat: 350, size: 34, speed: 25,  color: '#3a2a1a', zones: ['plains', 'highPlains'] },
];
export const HUNT_CARRY_LIMIT = 100; // lbs you can carry back to the wagon
export const HUNT_DURATION_MS = 30000;

// Scoring on arrival (see docs/RESEARCH.md §3.9)
export const SCORE = {
  personByHealth: { good: 500, fair: 400, poor: 300, 'very poor': 200 },
  wagon: 50, ox: 4, sparePart: 2, clothingSet: 2,
  bulletsPer: 50, foodPer: 25, cashPer: 5,
};

export const DEFAULT_PARTY_SIZE = 5;

export const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'];
export const MONTH_DAYS = [0, 31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
