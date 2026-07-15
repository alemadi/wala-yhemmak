'use strict';
/* =============================================================================
   ولا يهمّك — Phase 1 game engine (no UI)
   Canonical rules: RULES.md. If this file and RULES.md disagree, RULES.md wins.

   Pure functions. `reduce(state, action) -> newState` never mutates its input
   and throws a named RuleError on an illegal action.

   Places where RULES.md is silent are marked  // GAP:  and every one of them is
   resolved by a switch in CONFIG.GAPS — never by a magic value in the logic.
   ============================================================================= */

/* ---------------------------------------------------------------- CONFIG ---
   Every tunable number in the game lives here. Logic below contains no
   game-numbers, only references into this block.                             */

const CONFIG = {
  PLAYERS_MIN: 4,
  PLAYERS_MAX: 6,

  SEASONS: 5,
  CYCLES_PER_SEASON: 2,
  OCCASIONS_IN_PLAY: 5,

  FACE_START: 5,
  FACE_MIN: 0,
  FACE_MAX: 25,

  TOKENS_PER_PLAYER: 3,

  DEAL_INITIAL: 3,
  SETUP_PASS_LEFT: 1,
  DRAW_PER_SEASON: 3,

  // per suit: value -> how many copies. 4+3+3 = 10 per suit, 40 total.
  SUIT_COMPOSITION: { 1: 4, 2: 3, 3: 3 },

  JAHHIZ_MAX_CARDS: 2,

  // ساند: card of this value or more creates a فزعة token; below it, معروف.
  SANID_FAZAA_MIN_VALUE: 3,

  ITLUBHA_MAROOF_ANY_CARDS: 2,   // the "any 2 cards" demand
  ITLUBHA_FAZAA_MIN_VALUE: 3,    // فزعة call: cards totalling ≥3
  DEFAULT_MAROOF_FACE_LOSS: 1,
  DEFAULT_FAZAA_FACE_LOSS: 2,

  BIHA_SELLER_FACE_COST: 1,      // المنّة

  ISTARID_MAROOF_MIN_VALUE: 2,
  ISTARID_FAZAA_MIN_VALUE: 4,

  AZM_KARAM_MIN_VALUE: 2,
  AZM_FACE_GAIN: 2,
  AZM_CONTRIB_MIN_VALUE: 1,

  WAJAHA_BONUS: 2,

  SCORE_FOREIGN_TOKEN_HOLDER: 1,
  SCORE_FOREIGN_TOKEN_OWNER: -1,
  SCORE_NAKRAN: 2,

  /* --- Phase 3 telemetry (RULES.md §11). Politeness collapse — nobody sells,
     nobody calls — is the #1 design risk; §11 commits ≥2 sales per game as the
     playtest metric. summarizeGame() reads these, logic elsewhere never does. --- */
  TELEMETRY: {
    SCHEMA: 'wala-yhemmak/telemetry@1',
    BIHA_TARGET_PER_GAME: 2,
  },

  /* --- GAPS: RULES.md does not settle these. Defaults chosen below, each one
     flagged in the build report. Flip a switch here to change the reading. --- */
  GAPS: {
    // §4c معروف says the debtor "gives you" the cards, while §4c فزعة says
    // explicitly "into your duty row". Reading the contrast as deliberate:
    // معروف payment lands in the caller's HAND (it does not help their occasion).
    MAROOF_PAYMENT_TO: 'hand',            // 'hand' | 'dutyRow'

    // §4c معروف: the debtor pays out of hand only (فزعة explicitly allows the
    // duty row as a source; معروف does not mention it).
    MAROOF_PAYMENT_FROM_DUTY_ROW: false,

    // §4d says selling a token back to its debtor as ransom is legal, but not
    // what the debtor then holds. Treating ransom as dissolving the debt: the
    // token goes home to the debtor's supply and is reusable.
    RANSOM_RETURNS_TOKEN_TO_SUPPLY: true,

    // §4b: refusing offered help is "free and public" for the refuser. Silent on
    // whether the offerer wasted their action. A refused ساند IS a public act —
    // §4b gives it spoken words ("ما أبي منّتك") and names it a legitimate move —
    // so the offerer's turn is spent making an overture that was publicly rebuffed.
    REFUSED_SANID_CONSUMES_TURN: true,

    // §4d is silent on a refused بيعها. Unlike ساند, a declined sale is a non-event:
    // the public announcement («طيبك صار عند فلان») fires only on a COMPLETED sale,
    // so nothing was announced and nothing changed — the seller keeps their turn.
    // This also matters for the playtest: بيعها is the mechanic RULES.md §11 exists
    // to measure (target ≥2 sales/game), and taxing a failed sales pitch a whole
    // turn suppresses the very behavior we're trying to observe.
    REFUSED_BIHA_CONSUMES_TURN: false,

    // §4d: the buyer pays the price, so the buyer must agree to the sale.
    BIHA_REQUIRES_BUYER_CONSENT: true,

    // §4d price: "cards, tokens, or both". A buyer may only spend tokens they
    // currently hold (spending a token from your own supply would mint a debt
    // outside ساند).
    BIHA_PRICE_TOKENS_MUST_BE_HELD: true,

    // مقاصّة "cancel both tokens at once" = one matching pair per declaration.
    // It costs no action, so a player may declare it repeatedly on their turn.
    MUQASSA_PAIRS_PER_DECLARATION: 1,

    // §3.4 "passes 1 card to their left" — left = the next seat in play order.
    PASS_DIRECTION: +1,
  },
};

const SUITS = ['hudur', 'karam', 'wasata', 'kalima'];

const SUIT_AR = {
  hudur: 'حضور', karam: 'كرم', wasata: 'وساطة', kalima: 'كلمة',
};

/* The 8 occasions (RULES.md §2). `penalty` is stored as a positive magnitude
   and subtracted. */
const OCCASION_POOL = [
  { id: 'wedding',   nameAr: 'العرس',        requirement: { hudur: 4, karam: 3 },  reward: 3, penalty: 2 },
  { id: 'funeral',   nameAr: 'العزاء',       requirement: { hudur: 4, kalima: 2 }, reward: 2, penalty: 3 },
  { id: 'tender',    nameAr: 'المناقصة',     requirement: { wasata: 4, kalima: 2 },reward: 4, penalty: 1 },
  { id: 'eid',       nameAr: 'وليمة العيد',  requirement: { karam: 5, hudur: 2 },  reward: 3, penalty: 2 },
  { id: 'jaha',      nameAr: 'الجاهة',       requirement: { kalima: 4, hudur: 3 }, reward: 3, penalty: 2 },
  { id: 'post',      nameAr: 'المنصب',       requirement: { wasata: 5 },           reward: 4, penalty: 1 },
  { id: 'rally',     nameAr: 'فزعة الديرة',  requirement: { anyTotal: 8 },         reward: 2, penalty: 3 },
  { id: 'sulh',      nameAr: 'مجلس الصلح',   requirement: { kalima: 3, wasata: 3 },reward: 3, penalty: 2 },
];

/* ------------------------------------------------------------ RuleError --- */

class RuleError extends Error {
  constructor(code, message, detail = {}) {
    super(message);
    this.name = 'RuleError';
    this.code = code;
    this.detail = detail;
  }
}
const fail = (code, message, detail) => { throw new RuleError(code, message, detail); };

/* ------------------------------------------------------------------ RNG ---
   Seeded so scripted games replay identically. The seed lives in the state, so
   reduce() stays pure.                                                       */

function nextRandom(s) {
  s.rngSeed = (s.rngSeed + 0x6D2B79F5) | 0;
  let t = s.rngSeed;
  t = Math.imul(t ^ (t >>> 15), 1 | t);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function shuffleInPlace(s, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(nextRandom(s) * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/* -------------------------------------------------------------- the deck --- */

function buildDeck() {
  const cards = [];
  for (const suit of SUITS) {
    for (const value of Object.keys(CONFIG.SUIT_COMPOSITION)) {
      const n = CONFIG.SUIT_COMPOSITION[value];
      for (let i = 1; i <= n; i++) {
        cards.push({ id: `${suit}-${value}-${i}`, suit, value: Number(value) });
      }
    }
  }
  return cards;
}
const DECK_SIZE = buildDeck().length; // 40

/* ------------------------------------------------------------- accessors --- */

const clone = (x) => JSON.parse(JSON.stringify(x));

function player(s, id) {
  const p = s.players.find((x) => x.id === id);
  if (!p) fail('NO_SUCH_PLAYER', `unknown player: ${id}`, { id });
  return p;
}
const seatOf = (s, id) => s.players.findIndex((x) => x.id === id);

function allTokens(s) {
  return s.players.flatMap((p) => p.tokens);
}
function findToken(s, tokenId) {
  const t = allTokens(s).find((x) => x.id === tokenId);
  if (!t) fail('NO_SUCH_TOKEN', `unknown token: ${tokenId}`, { tokenId });
  return t;
}
/* A token that was burned into a نكران marker keeps its id; the marker carries
   the same id. That is the third location required by invariant #1. */
function isNakran(s, token) {
  return s.players.some((p) => p.nakranHeld.some((m) => m.id === token.id));
}
function tokenLocation(s, token) {
  if (isNakran(s, token)) return 'nakran';
  return token.holderId === null ? 'supply' : 'held';
}
const freeTokens = (s, p) => p.tokens.filter((t) => tokenLocation(s, t) === 'supply');
const tokensHeldBy = (s, holderId) =>
  allTokens(s).filter((t) => t.holderId === holderId && !isNakran(s, t));

const totalValue = (cards) => cards.reduce((n, c) => n + c.value, 0);
function suitTotals(cards) {
  const t = { hudur: 0, karam: 0, wasata: 0, kalima: 0 };
  for (const c of cards) t[c.suit] += c.value;
  return t;
}
function meetsRequirement(occasion, cards) {
  const req = occasion.requirement;
  if ('anyTotal' in req) return totalValue(cards) >= req.anyTotal;
  const t = suitTotals(cards);
  return SUITS.every((suit) => !(suit in req) || t[suit] >= req[suit]);
}
const currentOccasion = (s) => s.occasions[s.season - 1];

/* Pull specific cards out of a zone, or throw. Returns the removed cards. */
function takeCards(p, zoneName, cardIds) {
  const zone = p[zoneName];
  const out = [];
  for (const id of cardIds) {
    const i = zone.findIndex((c) => c.id === id);
    if (i === -1) {
      fail('CARD_NOT_AVAILABLE', `${p.nameAr} has no card ${id} in ${zoneName}`,
        { playerId: p.id, zone: zoneName, cardId: id });
    }
    out.push(zone.splice(i, 1)[0]);
  }
  return out;
}
/* Same, but the cards may come from the hand and/or the duty row (فزعة). */
function takeCardsFromZones(p, cardIds, zones) {
  const out = [];
  for (const id of cardIds) {
    let got = null;
    for (const zoneName of zones) {
      const i = p[zoneName].findIndex((c) => c.id === id);
      if (i !== -1) { got = p[zoneName].splice(i, 1)[0]; break; }
    }
    if (!got) {
      fail('CARD_NOT_AVAILABLE', `${p.nameAr} has no card ${id} in ${zones.join('/')}`,
        { playerId: p.id, zones, cardId: id });
    }
    out.push(got);
  }
  return out;
}

function requireDistinct(cardIds) {
  if (new Set(cardIds).size !== cardIds.length) {
    fail('DUPLICATE_CARD', 'the same card was listed twice', { cardIds });
  }
}

/* ------------------------------------------------------------------- log --- */

function log(s, type, detail) {
  s.log.push({
    seq: s.log.length,
    season: s.season,
    phase: s.phase,
    type,
    ...detail,
  });
}

function adjustFace(s, playerId, delta, reason) {
  const p = player(s, playerId);
  const before = p.face;
  p.face = Math.max(CONFIG.FACE_MIN, Math.min(CONFIG.FACE_MAX, before + delta));
  log(s, 'face', { playerId, delta, applied: p.face - before, from: before, to: p.face, reason });
}

/* ------------------------------------------------------------------ draw --- */

function drawCards(s, playerId, n) {
  const p = player(s, playerId);
  const drawn = [];
  for (let i = 0; i < n; i++) {
    if (s.deck.length === 0) {
      if (s.discard.length === 0) {
        log(s, 'deckEmpty', { playerId, wanted: n, got: drawn.length });
        break; // nothing left anywhere; draw short
      }
      s.deck = shuffleInPlace(s, s.discard);
      s.discard = [];
      log(s, 'reshuffle', { deckSize: s.deck.length });
    }
    drawn.push(s.deck.shift());
  }
  p.hand.push(...drawn);
  log(s, 'draw', { playerId, cardIds: drawn.map((c) => c.id) });
  return drawn;
}

/* ------------------------------------------------------------ createGame --- */

/**
 * @param {object} opts
 * @param {string[]} opts.playerNames  seating order, clockwise
 * @param {number}  [opts.seed]
 * @param {string[]} [opts.deckOrder]  card ids, top of deck first (tests)
 * @param {string[]} [opts.occasionIds] exactly 5, in season order (tests)
 */
function createGame(opts = {}) {
  const names = opts.playerNames || [];
  if (names.length < CONFIG.PLAYERS_MIN || names.length > CONFIG.PLAYERS_MAX) {
    fail('BAD_PLAYER_COUNT',
      `${CONFIG.PLAYERS_MIN}–${CONFIG.PLAYERS_MAX} players; got ${names.length}`,
      { count: names.length });
  }

  const s = {
    players: names.map((nameAr, i) => ({
      id: `p${i}`,
      nameAr,
      face: CONFIG.FACE_START,
      hand: [],
      dutyRow: [],
      tokens: Array.from({ length: CONFIG.TOKENS_PER_PLAYER }, (_, k) => ({
        id: `p${i}-t${k}`, ownerId: `p${i}`, holderId: null, side: null,
      })),
      nakranHeld: [],
      azimaUsed: false,
    })),
    deck: [],
    discard: [],
    occasions: [],
    season: 1,
    upcomingVisible: true,
    phase: 'setup',           // extension of the CLAUDE.md union; see report
    cycle: 1,
    turnIndex: 0,
    sadaraId: 'p0',           // الصدارة: the eldest, seat 0 by convention
    activePlayerId: null,
    pending: null,
    gameOver: false,
    finalScores: null,
    rngSeed: (opts.seed ?? 1) | 0,
    log: [],
  };

  // occasions: 5 of the 8
  if (opts.occasionIds) {
    if (opts.occasionIds.length !== CONFIG.OCCASIONS_IN_PLAY) {
      fail('BAD_OCCASION_STACK', `need exactly ${CONFIG.OCCASIONS_IN_PLAY} occasions`);
    }
    s.occasions = opts.occasionIds.map((id) => {
      const o = OCCASION_POOL.find((x) => x.id === id);
      if (!o) fail('NO_SUCH_OCCASION', `unknown occasion: ${id}`, { id });
      return clone(o);
    });
  } else {
    s.occasions = shuffleInPlace(s, clone(OCCASION_POOL)).slice(0, CONFIG.OCCASIONS_IN_PLAY);
  }

  // deck
  if (opts.deckOrder) {
    const canonical = buildDeck();
    if (opts.deckOrder.length !== canonical.length) {
      fail('BAD_DECK', `deckOrder must list all ${canonical.length} cards`);
    }
    s.deck = opts.deckOrder.map((id) => {
      const c = canonical.find((x) => x.id === id);
      if (!c) fail('NO_SUCH_CARD', `unknown card: ${id}`, { id });
      return c;
    });
    if (new Set(opts.deckOrder).size !== canonical.length) fail('BAD_DECK', 'deckOrder has duplicates');
  } else {
    s.deck = shuffleInPlace(s, buildDeck());
  }

  log(s, 'gameStart', {
    playerIds: s.players.map((p) => p.id),
    occasionIds: s.occasions.map((o) => o.id),
    sadaraId: s.sadaraId,
  });

  // deal
  for (const p of s.players) drawCards(s, p.id, CONFIG.DEAL_INITIAL);

  // then everyone passes one card to their left — a choice, so we wait for it
  s.pending = { type: 'setupPass', chosen: {} };
  log(s, 'awaitSetupPass', { count: CONFIG.SETUP_PASS_LEFT });
  return s;
}

/* ------------------------------------------------------- phase machinery --- */

function beginSeason(s) {
  s.phase = 'iftitah';
  s.upcomingVisible = s.season < CONFIG.SEASONS;
  const occ = currentOccasion(s);
  log(s, 'seasonStart', { season: s.season, occasionId: occ.id, occasionAr: occ.nameAr });

  // draw in seating order, starting from الصدارة, so the deck is deterministic
  const n = s.players.length;
  const start = seatOf(s, s.sadaraId);
  for (let k = 0; k < n; k++) {
    drawCards(s, s.players[(start + k) % n].id, CONFIG.DRAW_PER_SEASON);
  }

  s.phase = 'dawratan';
  s.cycle = 1;
  s.turnIndex = 0;
  s.activePlayerId = s.sadaraId;
  log(s, 'phase', { phase: 'dawratan' });
}

function endTurn(s) {
  const n = s.players.length;
  s.turnIndex += 1;
  const totalTurns = n * CONFIG.CYCLES_PER_SEASON;
  if (s.turnIndex >= totalTurns) {
    runHisab(s);
    return;
  }
  s.cycle = Math.floor(s.turnIndex / n) + 1;
  const start = seatOf(s, s.sadaraId);
  s.activePlayerId = s.players[(start + (s.turnIndex % n)) % n].id;
}

function runHisab(s) {
  s.phase = 'hisab';
  s.activePlayerId = null;
  const occ = currentOccasion(s);
  log(s, 'phase', { phase: 'hisab' });

  const rows = s.players.map((p) => ({
    playerId: p.id,
    total: totalValue(p.dutyRow),
    met: meetsRequirement(occ, p.dutyRow),
  }));

  for (const r of rows) {
    log(s, 'reckoning', {
      playerId: r.playerId, total: r.total, met: r.met,
      occasionId: occ.id, requirement: occ.requirement,
    });
    adjustFace(s, r.playerId, r.met ? occ.reward : -occ.penalty,
      r.met ? 'occasionMet' : 'occasionFailed');
  }

  // الوجاهة: only among the players who MET the requirement; exact tie → nobody
  const meeters = rows.filter((r) => r.met);
  let wajahaId = null;
  if (meeters.length > 0) {
    const best = Math.max(...meeters.map((r) => r.total));
    const top = meeters.filter((r) => r.total === best);
    if (top.length === 1) {
      wajahaId = top[0].playerId;
      adjustFace(s, wajahaId, CONFIG.WAJAHA_BONUS, 'wajaha');
    }
  }
  log(s, 'wajaha', { playerId: wajahaId, tie: wajahaId === null });

  runTayy(s, rows, wajahaId);
}

function runTayy(s, rows, wajahaId) {
  s.phase = 'tayy';
  log(s, 'phase', { phase: 'tayy' });

  for (const p of s.players) {
    if (p.dutyRow.length) {
      log(s, 'discardDutyRow', { playerId: p.id, cardIds: p.dutyRow.map((c) => c.id) });
      s.discard.push(...p.dutyRow);
      p.dutyRow = [];
    }
  }

  // الصدارة → الوجاهة winner, else the season's highest total, else it stays
  let next = wajahaId;
  if (!next) {
    const best = Math.max(...rows.map((r) => r.total));
    const top = rows.filter((r) => r.total === best);
    next = top.length === 1 ? top[0].playerId : s.sadaraId;
  }
  if (next !== s.sadaraId) log(s, 'sadara', { from: s.sadaraId, to: next });
  s.sadaraId = next;

  if (s.season >= CONFIG.SEASONS) { endGame(s); return; }
  s.season += 1;
  beginSeason(s);
}

/* ------------------------------------------------------------- end scoring --- */

function endGame(s) {
  s.phase = 'ended';       // extension of the CLAUDE.md union; see report
  s.gameOver = true;
  s.activePlayerId = null;
  s.pending = null;
  log(s, 'phase', { phase: 'ended' });

  // 1. foreign tokens still held: +1 to the holder, −1 to the owner
  const foreignHeld = Object.fromEntries(s.players.map((p) => [p.id, 0]));
  for (const t of allTokens(s)) {
    if (isNakran(s, t)) continue;
    if (t.holderId === null || t.holderId === t.ownerId) continue;
    foreignHeld[t.holderId] += 1;
    log(s, 'scoreForeignToken', { tokenId: t.id, holderId: t.holderId, ownerId: t.ownerId, side: t.side });
    adjustFace(s, t.holderId, CONFIG.SCORE_FOREIGN_TOKEN_HOLDER, 'foreignTokenHeld');
    adjustFace(s, t.ownerId, CONFIG.SCORE_FOREIGN_TOKEN_OWNER, 'ownTokenOut');
  }

  // 2. نكران markers
  for (const p of s.players) {
    for (const m of p.nakranHeld) {
      log(s, 'scoreNakran', { markerId: m.id, holderId: p.id, debtorId: m.debtorId });
      adjustFace(s, p.id, CONFIG.SCORE_NAKRAN, 'nakran');
    }
  }

  // 3. rank: face → most foreign tokens → shared victory
  const table = s.players.map((p) => ({
    playerId: p.id,
    nameAr: p.nameAr,
    face: p.face,
    foreignTokensHeld: foreignHeld[p.id],
    nakranHeld: p.nakranHeld.length,
  }));
  const bestFace = Math.max(...table.map((r) => r.face));
  let contenders = table.filter((r) => r.face === bestFace);
  if (contenders.length > 1) {
    const bestTokens = Math.max(...contenders.map((r) => r.foreignTokensHeld));
    contenders = contenders.filter((r) => r.foreignTokensHeld === bestTokens);
  }
  s.finalScores = {
    table: table.sort((a, b) => b.face - a.face || b.foreignTokensHeld - a.foreignTokensHeld),
    winnerIds: contenders.map((r) => r.playerId),
    shared: contenders.length > 1,
  };
  log(s, 'gameEnd', { winnerIds: s.finalScores.winnerIds, shared: s.finalScores.shared });
}

/* ------------------------------------------------------------------ guards --- */

function requireTurn(s, playerId) {
  if (s.gameOver) fail('GAME_OVER', 'the game is over');
  if (s.pending) {
    fail('PENDING_RESPONSE',
      `a ${s.pending.type} is waiting to be answered`, { pending: s.pending.type });
  }
  if (s.phase !== 'dawratan') fail('WRONG_PHASE', `not the action phase (phase: ${s.phase})`, { phase: s.phase });
  if (playerId !== s.activePlayerId) {
    fail('NOT_YOUR_TURN', `it is not ${playerId}'s turn`, { activePlayerId: s.activePlayerId });
  }
}

function requirePending(s, type, playerId, responderId) {
  if (!s.pending || s.pending.type !== type) {
    fail('NO_PENDING', `no ${type} is waiting`, { pending: s.pending ? s.pending.type : null });
  }
  if (playerId !== responderId) {
    fail('NOT_YOUR_RESPONSE', `${playerId} may not answer for ${responderId}`,
      { expected: responderId, got: playerId });
  }
}

/* ----------------------------------------------------------------- actions --- */

/* §3 setup — everyone simultaneously passes 1 card to their left */
function setupPass(s, a) {
  if (!s.pending || s.pending.type !== 'setupPass') fail('NO_PENDING', 'not in the setup pass');
  const p = player(s, a.playerId);
  if (s.pending.chosen[p.id]) fail('ALREADY_CHOSEN', `${p.nameAr} already chose a card to pass`);
  if (!p.hand.some((c) => c.id === a.cardId)) {
    fail('CARD_NOT_AVAILABLE', `${p.nameAr} has no card ${a.cardId}`, { cardId: a.cardId });
  }
  s.pending.chosen[p.id] = a.cardId;

  if (Object.keys(s.pending.chosen).length < s.players.length) return s;

  // all chosen → resolve simultaneously
  const n = s.players.length;
  const lifted = s.players.map((p2) => takeCards(p2, 'hand', [s.pending.chosen[p2.id]])[0]);
  for (let i = 0; i < n; i++) {
    const to = s.players[(i + CONFIG.GAPS.PASS_DIRECTION + n) % n];
    to.hand.push(lifted[i]);
    log(s, 'setupPass', { from: s.players[i].id, to: to.id, cardId: lifted[i].id });
  }
  s.pending = null;
  beginSeason(s);
  return s;
}

/* §4a جهّز — commit up to 2 cards from hand into your OWN duty row */
function jahhiz(s, a) {
  requireTurn(s, a.playerId);
  const ids = a.cardIds || [];
  requireDistinct(ids);
  if (ids.length < 1 || ids.length > CONFIG.JAHHIZ_MAX_CARDS) {
    fail('BAD_CARD_COUNT', `جهّز commits 1–${CONFIG.JAHHIZ_MAX_CARDS} cards`, { count: ids.length });
  }
  const p = player(s, a.playerId);
  const cards = takeCards(p, 'hand', ids);
  p.dutyRow.push(...cards);
  log(s, 'jahhiz', { playerId: p.id, cardIds: ids });
  endTurn(s);
  return s;
}

/* §4b ساند — commit 1 card into ANOTHER player's duty row, with their consent */
function sanid(s, a) {
  requireTurn(s, a.playerId);
  const p = player(s, a.playerId);
  const target = player(s, a.targetId);
  if (p.id === target.id) fail('TARGET_IS_SELF', 'ساند is help given to someone else');
  if (!p.hand.some((c) => c.id === a.cardId)) {
    fail('CARD_NOT_AVAILABLE', `${p.nameAr} has no card ${a.cardId}`, { cardId: a.cardId });
  }
  if (freeTokens(s, target).length === 0) {
    fail('TARGET_HAS_NO_FREE_TOKEN',
      `${target.nameAr} is مديون غرقان — no token left to give`, { targetId: target.id });
  }
  s.pending = { type: 'sanidConsent', callerId: p.id, targetId: target.id, cardId: a.cardId };
  log(s, 'sanidOffer', { playerId: p.id, targetId: target.id, cardId: a.cardId });
  return s;
}

function respondSanid(s, a) {
  const pend = s.pending;
  requirePending(s, 'sanidConsent', a.playerId, pend ? pend.targetId : null);
  const caller = player(s, pend.callerId);
  const target = player(s, pend.targetId);

  if (!a.accept) {
    log(s, 'sanidRefused', { playerId: target.id, callerId: caller.id, textAr: 'ما أبي منّتك' });
    s.pending = null;
    if (CONFIG.GAPS.REFUSED_SANID_CONSUMES_TURN) endTurn(s);
    return s;
  }

  const [card] = takeCards(caller, 'hand', [pend.cardId]);
  target.dutyRow.push(card);

  const side = card.value >= CONFIG.SANID_FAZAA_MIN_VALUE ? 'fazaa' : 'maroof';
  const token = freeTokens(s, target)[0];
  token.holderId = caller.id;
  token.side = side;

  log(s, 'sanid', {
    playerId: caller.id, targetId: target.id, cardId: card.id,
    cardValue: card.value, tokenId: token.id, side,
  });
  s.pending = null;
  endTurn(s);
  return s;
}

/* §4c اطلبها — call in a debt you hold */
function itlubha(s, a) {
  requireTurn(s, a.playerId);
  const caller = player(s, a.playerId);
  const token = findToken(s, a.tokenId);
  if (tokenLocation(s, token) !== 'held' || token.holderId !== caller.id) {
    fail('TOKEN_NOT_HELD', `${caller.nameAr} does not hold token ${token.id}`,
      { tokenId: token.id, holderId: token.holderId });
  }
  if (token.ownerId === caller.id) fail('TOKEN_IS_YOUR_OWN', 'you cannot call in your own debt');

  if (token.side === 'maroof') {
    const d = a.demand || {};
    const named = typeof d.namedSuit === 'string';
    const anyTwo = d.anyTwo === true;
    if (named === anyTwo) {
      fail('INVALID_DEMAND',
        'a معروف call demands either {namedSuit} or {anyTwo}', { demand: d });
    }
    if (named && !SUITS.includes(d.namedSuit)) {
      fail('NO_SUCH_SUIT', `unknown suit: ${d.namedSuit}`, { suit: d.namedSuit });
    }
  }

  s.pending = {
    type: 'itlubhaResponse',
    callerId: caller.id,
    debtorId: token.ownerId,
    tokenId: token.id,
    side: token.side,
    demand: token.side === 'maroof' ? a.demand : null,
  };
  log(s, 'itlubha', {
    playerId: caller.id, debtorId: token.ownerId, tokenId: token.id,
    side: token.side, demand: s.pending.demand,
  });
  return s;
}

function respondItlubha(s, a) {
  const pend = s.pending;
  requirePending(s, 'itlubhaResponse', a.playerId, pend ? pend.debtorId : null);
  const caller = player(s, pend.callerId);
  const debtor = player(s, pend.debtorId);
  const token = findToken(s, pend.tokenId);

  const returnTokenToSupply = () => { token.holderId = null; token.side = null; };

  if (a.default === true) {
    if (pend.side === 'maroof') {
      adjustFace(s, debtor.id, -CONFIG.DEFAULT_MAROOF_FACE_LOSS, 'defaultMaroof');
      returnTokenToSupply();
      log(s, 'default', { playerId: debtor.id, callerId: caller.id, tokenId: token.id, side: 'maroof' });
    } else {
      adjustFace(s, debtor.id, -CONFIG.DEFAULT_FAZAA_FACE_LOSS, 'defaultFazaa');
      // the token burns: it leaves the debtor's supply for good and becomes a
      // نكران marker on the caller's board (same id — that is its new location)
      token.holderId = null;
      token.side = null;
      caller.nakranHeld.push({ id: token.id, debtorId: debtor.id, holderId: caller.id });
      log(s, 'default', { playerId: debtor.id, callerId: caller.id, tokenId: token.id, side: 'fazaa' });
      log(s, 'nakran', { markerId: token.id, holderId: caller.id, debtorId: debtor.id });
    }
    s.pending = null;
    endTurn(s);
    return s;
  }

  const ids = a.cardIds || [];
  requireDistinct(ids);

  if (pend.side === 'maroof') {
    const sources = CONFIG.GAPS.MAROOF_PAYMENT_FROM_DUTY_ROW ? ['hand', 'dutyRow'] : ['hand'];
    if (pend.demand.anyTwo) {
      if (ids.length !== CONFIG.ITLUBHA_MAROOF_ANY_CARDS) {
        fail('BAD_CARD_COUNT', `this demand takes exactly ${CONFIG.ITLUBHA_MAROOF_ANY_CARDS} cards`,
          { count: ids.length });
      }
    } else {
      if (ids.length !== 1) fail('BAD_CARD_COUNT', 'a named-suit demand takes exactly 1 card', { count: ids.length });
    }
    const cards = takeCardsFromZones(debtor, ids, sources);
    if (pend.demand.namedSuit && cards[0].suit !== pend.demand.namedSuit) {
      fail('WRONG_SUIT',
        `the demand was ${SUIT_AR[pend.demand.namedSuit]}`, { wanted: pend.demand.namedSuit, got: cards[0].suit });
    }
    caller[CONFIG.GAPS.MAROOF_PAYMENT_TO].push(...cards);
    returnTokenToSupply();
    log(s, 'itlubhaPaid', {
      playerId: debtor.id, callerId: caller.id, tokenId: token.id, side: 'maroof',
      cardIds: ids, into: CONFIG.GAPS.MAROOF_PAYMENT_TO,
    });
  } else {
    // فزعة: the debtor picks which cards move, from hand and/or duty row,
    // but they must total ≥3, and they land in the CALLER's duty row.
    const cards = takeCardsFromZones(debtor, ids, ['hand', 'dutyRow']);
    const total = totalValue(cards);
    if (total < CONFIG.ITLUBHA_FAZAA_MIN_VALUE) {
      // put them back: the action is rejected whole
      fail('INSUFFICIENT_PAYMENT',
        `a فزعة call takes cards totalling ≥${CONFIG.ITLUBHA_FAZAA_MIN_VALUE}; offered ${total}`,
        { total, required: CONFIG.ITLUBHA_FAZAA_MIN_VALUE });
    }
    caller.dutyRow.push(...cards);
    returnTokenToSupply();
    log(s, 'itlubhaPaid', {
      playerId: debtor.id, callerId: caller.id, tokenId: token.id, side: 'fazaa',
      cardIds: ids, total, into: 'dutyRow',
    });
  }

  s.pending = null;
  endTurn(s);
  return s;
}

/* §4d بيعها — sell a debt token you hold. Public. Seller pays −1 face. */
function biha(s, a) {
  requireTurn(s, a.playerId);
  const seller = player(s, a.playerId);
  const buyer = player(s, a.buyerId);
  const token = findToken(s, a.tokenId);

  if (seller.id === buyer.id) fail('TARGET_IS_SELF', 'you cannot sell a debt to yourself');
  if (tokenLocation(s, token) !== 'held' || token.holderId !== seller.id) {
    fail('TOKEN_NOT_HELD', `${seller.nameAr} does not hold token ${token.id}`, { tokenId: token.id });
  }

  const price = { cardIds: (a.price && a.price.cardIds) || [], tokenIds: (a.price && a.price.tokenIds) || [] };
  requireDistinct(price.cardIds);
  requireDistinct(price.tokenIds);

  // validate the price up front — the buyer must actually be able to pay it now
  for (const cid of price.cardIds) {
    if (!buyer.hand.some((c) => c.id === cid)) {
      fail('PRICE_NOT_PAYABLE', `${buyer.nameAr} has no card ${cid}`, { cardId: cid });
    }
  }
  for (const tid of price.tokenIds) {
    const t = findToken(s, tid);
    if (CONFIG.GAPS.BIHA_PRICE_TOKENS_MUST_BE_HELD &&
        (tokenLocation(s, t) !== 'held' || t.holderId !== buyer.id)) {
      fail('PRICE_NOT_PAYABLE', `${buyer.nameAr} does not hold token ${tid}`, { tokenId: tid });
    }
    if (t.id === token.id) fail('PRICE_NOT_PAYABLE', 'the token being sold cannot be its own price');
  }

  if (!CONFIG.GAPS.BIHA_REQUIRES_BUYER_CONSENT) {
    return settleBiha(s, seller.id, buyer.id, token.id, price);
  }
  s.pending = { type: 'bihaConsent', sellerId: seller.id, buyerId: buyer.id, tokenId: token.id, price };
  log(s, 'bihaOffer', { playerId: seller.id, buyerId: buyer.id, tokenId: token.id, price });
  return s;
}

function respondBiha(s, a) {
  const pend = s.pending;
  requirePending(s, 'bihaConsent', a.playerId, pend ? pend.buyerId : null);
  if (!a.accept) {
    log(s, 'bihaRefused', { playerId: pend.buyerId, sellerId: pend.sellerId, tokenId: pend.tokenId });
    s.pending = null;
    if (CONFIG.GAPS.REFUSED_BIHA_CONSUMES_TURN) endTurn(s);
    return s;
  }
  s.pending = null;
  return settleBiha(s, pend.sellerId, pend.buyerId, pend.tokenId, pend.price);
}

function settleBiha(s, sellerId, buyerId, tokenId, price) {
  const seller = player(s, sellerId);
  const buyer = player(s, buyerId);
  const token = findToken(s, tokenId);
  const debtor = player(s, token.ownerId);

  // the price is paid NOW
  const cards = takeCards(buyer, 'hand', price.cardIds);
  seller.hand.push(...cards);
  for (const tid of price.tokenIds) {
    findToken(s, tid).holderId = seller.id;
  }

  const ransom = buyer.id === token.ownerId;
  if (ransom && CONFIG.GAPS.RANSOM_RETURNS_TOKEN_TO_SUPPLY) {
    token.holderId = null;
    token.side = null;
  } else {
    token.holderId = buyer.id;
  }

  adjustFace(s, seller.id, -CONFIG.BIHA_SELLER_FACE_COST, 'bihaManna');

  log(s, 'biha', {
    playerId: seller.id, buyerId: buyer.id, debtorId: debtor.id, tokenId: token.id,
    side: token.side, ransom, price,
    textAr: `طيبك صار عند ${buyer.nameAr}`,   // spoken aloud to the debtor
  });
  endTurn(s);
  return s;
}

/* §4e استرد — pay off a debt held against you. The creditor CANNOT refuse. */
function istarid(s, a) {
  requireTurn(s, a.playerId);
  const debtor = player(s, a.playerId);
  const token = findToken(s, a.tokenId);

  if (token.ownerId !== debtor.id) {
    fail('TOKEN_NOT_YOURS', 'استرد pays off a debt of your own', { tokenId: token.id, ownerId: token.ownerId });
  }
  if (tokenLocation(s, token) !== 'held') {
    fail('TOKEN_NOT_HELD', 'that token is not out against you', { tokenId: token.id });
  }
  const creditor = player(s, token.holderId);
  if (creditor.id === debtor.id) fail('TOKEN_NOT_HELD', 'nobody holds that debt against you');

  const ids = a.cardIds || [];
  requireDistinct(ids);
  const required = token.side === 'fazaa'
    ? CONFIG.ISTARID_FAZAA_MIN_VALUE
    : CONFIG.ISTARID_MAROOF_MIN_VALUE;

  // check before moving anything
  const offered = ids.map((id) => {
    const c = debtor.hand.find((x) => x.id === id);
    if (!c) fail('CARD_NOT_AVAILABLE', `${debtor.nameAr} has no card ${id} in hand`, { cardId: id });
    return c;
  });
  const total = totalValue(offered);
  if (total < required) {
    fail('INSUFFICIENT_PAYMENT',
      `استرد of a ${token.side} token needs cards totalling ≥${required}; offered ${total}`,
      { total, required, side: token.side });
  }

  const cards = takeCards(debtor, 'hand', ids);
  creditor.hand.push(...cards);
  const side = token.side;
  token.holderId = null;
  token.side = null;

  log(s, 'istarid', {
    playerId: debtor.id, creditorId: creditor.id, tokenId: token.id,
    side, cardIds: ids, total,
  });
  endTurn(s);
  return s;
}

/* The creditor has no refusal. Attempting one is a named error, not a no-op. */
function refuseIstarid(s, a) {
  fail('CREDITOR_CANNOT_REFUSE', 'استرد cannot be refused', { playerId: a.playerId });
}

/* §4f عزم — once per game */
function azm(s, a) {
  requireTurn(s, a.playerId);
  const host = player(s, a.playerId);
  if (host.azimaUsed) fail('AZIMA_ALREADY_USED', `${host.nameAr} has already hosted عزيمة`, { playerId: host.id });

  const card = host.hand.find((c) => c.id === a.karamCardId);
  if (!card) fail('CARD_NOT_AVAILABLE', `${host.nameAr} has no card ${a.karamCardId}`, { cardId: a.karamCardId });
  if (card.suit !== 'karam') fail('NOT_KARAM_CARD', 'عزم discards a كرم card', { suit: card.suit });
  if (card.value < CONFIG.AZM_KARAM_MIN_VALUE) {
    fail('KARAM_VALUE_TOO_LOW',
      `عزم needs a كرم card of value ≥${CONFIG.AZM_KARAM_MIN_VALUE}`, { value: card.value });
  }

  host.azimaUsed = true;
  const [discarded] = takeCards(host, 'hand', [card.id]);
  s.discard.push(discarded);
  adjustFace(s, host.id, CONFIG.AZM_FACE_GAIN, 'azm');
  log(s, 'azm', { playerId: host.id, cardId: discarded.id });

  const n = s.players.length;
  const hostSeat = seatOf(s, host.id);
  const queue = [];
  for (let k = 1; k < n; k++) queue.push(s.players[(hostSeat + k) % n].id);

  s.pending = { type: 'azmContribution', hostId: host.id, queue };
  advanceAzmQueue(s);
  return s;
}

/* A player with no cards AND no free tokens is معذور (exempt) and is skipped. */
function advanceAzmQueue(s) {
  const pend = s.pending;
  while (pend.queue.length > 0) {
    const p = player(s, pend.queue[0]);
    if (p.hand.length === 0 && freeTokens(s, p).length === 0) {
      log(s, 'azmExempt', { playerId: p.id, hostId: pend.hostId, textAr: 'معذور' });
      pend.queue.shift();
      continue;
    }
    return s; // waiting on this player
  }
  s.pending = null;
  endTurn(s);
  return s;
}

function respondAzm(s, a) {
  const pend = s.pending;
  requirePending(s, 'azmContribution', a.playerId, pend ? pend.queue[0] : null);
  const host = player(s, pend.hostId);
  const p = player(s, a.playerId);

  const givingCard = typeof a.cardId === 'string';
  const givingToken = typeof a.tokenId === 'string';
  if (givingCard === givingToken) {
    fail('INVALID_CONTRIBUTION', 'contribute exactly one of {cardId} or {tokenId}', { got: a });
  }

  if (givingCard) {
    const card = p.hand.find((c) => c.id === a.cardId);
    if (!card) fail('CARD_NOT_AVAILABLE', `${p.nameAr} has no card ${a.cardId}`, { cardId: a.cardId });
    if (card.value < CONFIG.AZM_CONTRIB_MIN_VALUE) {
      fail('CARD_VALUE_TOO_LOW', `عزم takes a card of value ≥${CONFIG.AZM_CONTRIB_MIN_VALUE}`, { value: card.value });
    }
    const [c] = takeCards(p, 'hand', [card.id]);
    host.dutyRow.push(c);
    log(s, 'azmContribution', { playerId: p.id, hostId: host.id, cardId: c.id });
  } else {
    const token = findToken(s, a.tokenId);
    if (token.ownerId !== p.id) fail('TOKEN_NOT_YOURS', 'you may only hand over your own token', { tokenId: token.id });
    if (tokenLocation(s, token) !== 'supply') {
      fail('TOKEN_NOT_FREE', 'that token is not in your supply', { tokenId: token.id });
    }
    token.holderId = host.id;
    token.side = 'maroof';   // §4f: handed over معروف side up
    log(s, 'azmContribution', { playerId: p.id, hostId: host.id, tokenId: token.id, side: 'maroof' });
  }

  pend.queue.shift();
  return advanceAzmQueue(s);
}

/* مقاصّة — free declaration, costs no action */
function muqassa(s, a) {
  requireTurn(s, a.playerId);
  const me = player(s, a.playerId);
  const other = player(s, a.otherId);
  if (me.id === other.id) fail('TARGET_IS_SELF', 'مقاصّة settles a debt between two players');

  const mineHeldByThem = me.tokens.filter((t) => tokenLocation(s, t) === 'held' && t.holderId === other.id);
  const theirsHeldByMe = other.tokens.filter((t) => tokenLocation(s, t) === 'held' && t.holderId === me.id);

  let pair = null;
  for (const side of ['maroof', 'fazaa']) {
    const mine = mineHeldByThem.find((t) => t.side === side);
    const theirs = theirsHeldByMe.find((t) => t.side === side);
    if (mine && theirs && (!a.side || a.side === side)) { pair = { side, mine, theirs }; break; }
  }
  if (!pair) {
    fail('NO_MATCHING_PAIR',
      `${me.nameAr} and ${other.nameAr} do not hold each other's tokens on the same side`,
      { playerId: me.id, otherId: other.id });
  }

  for (const t of [pair.mine, pair.theirs]) { t.holderId = null; t.side = null; }
  log(s, 'muqassa', {
    playerId: me.id, otherId: other.id, side: pair.side,
    tokenIds: [pair.mine.id, pair.theirs.id],
  });
  return s;   // free — the turn does NOT end
}

function pass(s, a) {
  requireTurn(s, a.playerId);
  log(s, 'pass', { playerId: a.playerId });
  endTurn(s);
  return s;
}

/* ---------------------------------------------------------------- reduce --- */

const HANDLERS = {
  setupPass, jahhiz, sanid, respondSanid, itlubha, respondItlubha,
  biha, respondBiha, istarid, refuseIstarid, azm, respondAzm, muqassa, pass,
};

/** (state, action) → newState | throws RuleError. Never mutates `state`. */
function reduce(state, action) {
  const h = HANDLERS[action.type];
  if (!h) fail('UNKNOWN_ACTION', `unknown action: ${action.type}`, { type: action.type });
  return h(clone(state), action);
}

/* Action creators — the surface named in CLAUDE.md. */
const A = {
  setupPass: (playerId, cardId) => ({ type: 'setupPass', playerId, cardId }),
  jahhiz: (playerId, cardIds) => ({ type: 'jahhiz', playerId, cardIds }),
  sanid: (playerId, targetId, cardId) => ({ type: 'sanid', playerId, targetId, cardId }),
  respondSanid: (playerId, accept) => ({ type: 'respondSanid', playerId, accept }),
  itlubha: (playerId, tokenId, demand) => ({ type: 'itlubha', playerId, tokenId, demand }),
  comply: (playerId, cardIds) => ({ type: 'respondItlubha', playerId, cardIds }),
  defaultDebt: (playerId) => ({ type: 'respondItlubha', playerId, default: true }),
  biha: (playerId, tokenId, buyerId, price) => ({ type: 'biha', playerId, tokenId, buyerId, price }),
  respondBiha: (playerId, accept) => ({ type: 'respondBiha', playerId, accept }),
  istarid: (playerId, tokenId, cardIds) => ({ type: 'istarid', playerId, tokenId, cardIds }),
  refuseIstarid: (playerId) => ({ type: 'refuseIstarid', playerId }),
  azm: (playerId, karamCardId) => ({ type: 'azm', playerId, karamCardId }),
  respondAzm: (playerId, give) => ({ type: 'respondAzm', playerId, ...give }),
  muqassa: (playerId, otherId, side) => ({ type: 'muqassa', playerId, otherId, side }),
  pass: (playerId) => ({ type: 'pass', playerId }),
};

/* ------------------------------------------------------------ invariants --- */

function assertInvariants(s, where = '') {
  const at = where ? ` [${where}]` : '';
  const bad = (msg, detail) => fail('INVARIANT', `invariant violated${at}: ${msg}`, detail);

  // #2 card conservation: the 40 cards are always all somewhere, exactly once
  const seen = [];
  for (const c of s.deck) seen.push(c.id);
  for (const c of s.discard) seen.push(c.id);
  for (const p of s.players) {
    for (const c of p.hand) seen.push(c.id);
    for (const c of p.dutyRow) seen.push(c.id);
  }
  if (seen.length !== DECK_SIZE) bad(`${seen.length} cards in play, expected ${DECK_SIZE}`, { count: seen.length });
  if (new Set(seen).size !== DECK_SIZE) bad('a card exists in two places at once');
  const canonical = new Set(buildDeck().map((c) => c.id));
  for (const id of seen) if (!canonical.has(id)) bad(`card ${id} is not part of the 40`, { id });

  // #1 token conservation: 3 per player, each in exactly one of supply/held/نكران
  const markerIds = s.players.flatMap((p) => p.nakranHeld.map((m) => m.id));
  if (new Set(markerIds).size !== markerIds.length) bad('a نكران marker is held twice');
  for (const p of s.players) {
    if (p.tokens.length !== CONFIG.TOKENS_PER_PLAYER) {
      bad(`${p.nameAr} has ${p.tokens.length} tokens, expected ${CONFIG.TOKENS_PER_PLAYER}`, { playerId: p.id });
    }
    for (const t of p.tokens) {
      if (t.ownerId !== p.id) bad(`token ${t.id} sits in the wrong player's list`, { tokenId: t.id });
      const nak = markerIds.includes(t.id);
      const held = t.holderId !== null;
      if (nak && held) bad(`token ${t.id} is both نكران and held`, { tokenId: t.id });
      if (nak && t.side !== null) bad(`نكران token ${t.id} still shows a side`, { tokenId: t.id });
      if (!nak && held && t.side === null) bad(`held token ${t.id} has no side`, { tokenId: t.id });
      if (!nak && !held && t.side !== null) bad(`token ${t.id} is in supply but shows a side`, { tokenId: t.id });
      if (held && !s.players.some((x) => x.id === t.holderId)) bad(`token ${t.id} held by a ghost`, { tokenId: t.id });
    }
  }
  for (const id of markerIds) {
    if (!allTokens(s).some((t) => t.id === id)) bad(`نكران marker ${id} matches no token`, { id });
  }

  // #3 face stays inside [0,25]
  for (const p of s.players) {
    if (p.face < CONFIG.FACE_MIN || p.face > CONFIG.FACE_MAX) {
      bad(`${p.nameAr} has face ${p.face}, outside [${CONFIG.FACE_MIN},${CONFIG.FACE_MAX}]`, { playerId: p.id });
    }
  }

  // turn pointer sanity
  if (s.phase === 'dawratan') {
    const n = s.players.length;
    const expectedCycle = Math.floor(s.turnIndex / n) + 1;
    if (s.cycle !== expectedCycle) bad(`cycle ${s.cycle} does not match turnIndex ${s.turnIndex}`);
    if (s.turnIndex >= n * CONFIG.CYCLES_PER_SEASON) bad(`turnIndex ${s.turnIndex} overran the season`);
    const expectedActive = s.players[(seatOf(s, s.sadaraId) + (s.turnIndex % n)) % n].id;
    if (s.activePlayerId !== expectedActive) bad('the active player does not match the turn pointer');
  }
  return true;
}

/* --------------------------------------------------------------- telemetry ---
   Phase 3. A pure read over the game log — answers RULES.md §11's playtest
   questions, above all: did anyone actually sell? Every count is derived from
   s.log and s.players; nothing is mutated. Call it on a finished game for the
   end-of-game summary; called mid-game it summarizes the story so far.       */

function summarizeGame(s) {
  const of = (type) => s.log.filter((e) => e.type === type);
  const bySide = (events) => ({
    total: events.length,
    maroof: events.filter((e) => e.side === 'maroof').length,
    fazaa: events.filter((e) => e.side === 'fazaa').length,
  });

  const sales = of('biha');
  const calls = of('itlubha');
  const defaults = of('default');
  const reckonings = of('reckoning');

  const faces = s.players.map((p) => p.face);
  const faceMin = Math.min(...faces);
  const faceMax = Math.max(...faces);

  return {
    schema: CONFIG.TELEMETRY.SCHEMA,
    players: s.players.length,
    season: s.season,
    gameOver: !!s.gameOver,
    events: s.log.length,
    biha: {
      completed: sales.length,
      ransoms: sales.filter((e) => e.ransom).length,
      refused: of('bihaRefused').length,
      target: CONFIG.TELEMETRY.BIHA_TARGET_PER_GAME,
    },
    itlubha: bySide(calls),
    defaults: bySide(defaults),
    muqassa: of('muqassa').length,
    azm: { used: of('azm').length, players: s.players.length },
    face: {
      min: faceMin, max: faceMax, spread: faceMax - faceMin,
      final: Object.fromEntries(s.players.map((p) => [p.id, p.face])),
    },
    // in season order; a season the game never reached shows reached: false
    occasions: s.occasions.map((o, i) => {
      const rows = reckonings.filter((e) => e.occasionId === o.id);
      return {
        season: i + 1, id: o.id, nameAr: o.nameAr,
        reached: rows.length > 0,
        met: rows.filter((e) => e.met).length,
        failed: rows.filter((e) => !e.met).length,
      };
    }),
    perPlayer: s.players.map((p) => ({
      id: p.id, nameAr: p.nameAr,
      biha: sales.filter((e) => e.playerId === p.id).length,
      itlubha: calls.filter((e) => e.playerId === p.id).length,
      defaults: defaults.filter((e) => e.playerId === p.id).length,
      faceFinal: p.face,
    })),
    politenessCollapse: sales.length < CONFIG.TELEMETRY.BIHA_TARGET_PER_GAME,
  };
}

/* ------------------------------------------------------------------ export --- */

const ENGINE = {
  CONFIG, SUITS, SUIT_AR, OCCASION_POOL, DECK_SIZE,
  RuleError, createGame, reduce, A,
  assertInvariants, summarizeGame,
  // read-only helpers, useful to the UI and the tests
  buildDeck, player, findToken, tokenLocation, freeTokens, tokensHeldBy,
  totalValue, suitTotals, meetsRequirement, currentOccasion, isNakran,
};

if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
if (typeof window !== 'undefined') window.ENGINE = ENGINE;
