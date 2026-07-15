'use strict';
/* =============================================================================
   ولا يهمّك — Phase 1 test harness.   Run:  node engine-dev/tests.js
   Covers the six invariants in CLAUDE.md, plus focused tests for each of the
   six actions, plus a random-play fuzzer that re-checks every invariant after
   every single action of 200 complete games.
   ============================================================================= */

const E = require('./engine.js');
const { A, CONFIG } = E;

/* ------------------------------------------------------------- harness --- */

let passed = 0;
const failures = [];

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  \x1b[32m✓\x1b[0m ${name}`);
  } catch (err) {
    failures.push({ name, err });
    console.log(`  \x1b[31m✗ ${name}\x1b[0m`);
    console.log(`      ${err.name}${err.code ? ` [${err.code}]` : ''}: ${err.message}`);
    if (!(err instanceof E.RuleError) && err.stack) {
      console.log(err.stack.split('\n').slice(1, 4).map((l) => `      ${l.trim()}`).join('\n'));
    }
  }
}
function assert(cond, msg) { if (!cond) throw new Error(msg || 'assertion failed'); }
function eq(actual, expected, msg) {
  const a = JSON.stringify(actual); const b = JSON.stringify(expected);
  if (a !== b) throw new Error(`${msg || 'not equal'}\n      expected: ${b}\n      actual:   ${a}`);
}
/** Assert that `fn` throws a RuleError with exactly this code. */
function throwsRule(code, fn) {
  try { fn(); } catch (err) {
    if (!(err instanceof E.RuleError)) throw new Error(`expected RuleError[${code}], got ${err.name}: ${err.message}`);
    if (err.code !== code) throw new Error(`expected RuleError[${code}], got RuleError[${err.code}]: ${err.message}`);
    return err;
  }
  throw new Error(`expected RuleError[${code}], but nothing was thrown`);
}

/** reduce + re-check every invariant + record turns taken. */
function play(state, action, turns) {
  const before = {
    phase: state.phase, season: state.season,
    turnIndex: state.turnIndex, active: state.activePlayerId,
  };
  const s = E.reduce(state, action);
  E.assertInvariants(s, action.type);
  if (before.phase === 'dawratan') {
    const turnEnded = s.season !== before.season || s.phase !== 'dawratan' || s.turnIndex !== before.turnIndex;
    if (turnEnded && turns) turns.push({ season: before.season, turnIndex: before.turnIndex, playerId: before.active });
  }
  return s;
}
const run = (state, actions, turns) => actions.reduce((s, a) => play(s, a, turns), state);

const faces = (s) => s.players.map((p) => p.face);
const hand = (s, pid) => E.player(s, pid).hand.map((c) => c.id);
const duty = (s, pid) => E.player(s, pid).dutyRow.map((c) => c.id);

/* ------------------------------------------------- the golden-path deck ---
   Stacked so that every card each player sees in seasons 1–2 is known, and the
   whole game can be worked out by hand. Top of deck first.                   */

const GOLDEN_DECK = [
  // setup deal, 3 at a time in seating order
  'hudur-3-1', 'hudur-2-1', 'karam-3-1',       // p0 سالم
  'wasata-3-1', 'wasata-2-1', 'kalima-1-1',    // p1 نورة
  'karam-2-1', 'hudur-1-1', 'kalima-3-1',      // p2 فهد
  'wasata-1-1', 'karam-1-1', 'hudur-3-2',      // p3 مي
  // season 1 الافتتاح, drawn from الصدارة (p0) clockwise
  'hudur-2-2', 'karam-2-2', 'kalima-2-1',      // p0
  'karam-3-2', 'kalima-2-2', 'hudur-1-2',      // p1
  'wasata-3-2', 'hudur-2-3', 'wasata-1-2',     // p2
  'karam-3-3', 'wasata-2-2', 'kalima-1-2',     // p3
  // season 2 الافتتاح, drawn from الصدارة (p2, who won it on total) clockwise
  'wasata-3-3', 'wasata-2-3', 'hudur-1-3',     // p2
  'wasata-1-3', 'kalima-3-2', 'karam-1-2',     // p3
  'wasata-1-4', 'kalima-2-3', 'karam-2-3',     // p0
  'kalima-3-3', 'hudur-3-3', 'karam-1-3',      // p1
  // the last 4 — seasons 3–5 run on these plus a reshuffle of the discard
  'hudur-1-4', 'karam-1-4', 'kalima-1-3', 'kalima-1-4',
];

const NAMES = ['سالم', 'نورة', 'فهد', 'مي'];
const OCCASIONS = ['wedding', 'post', 'funeral', 'rally', 'tender'];

function goldenSetup() {
  const s0 = E.createGame({ playerNames: NAMES, occasionIds: OCCASIONS, deckOrder: GOLDEN_DECK, seed: 7 });
  E.assertInvariants(s0, 'createGame');
  // §3: everyone passes 1 card to their left
  return run(s0, [
    A.setupPass('p0', 'hudur-2-1'),
    A.setupPass('p1', 'kalima-1-1'),
    A.setupPass('p2', 'hudur-1-1'),
    A.setupPass('p3', 'wasata-1-1'),
  ]);
}

/* A generic short game used by the focused tests: same deck, but we only care
   about seasons 1–2, so the occasion stack and the deal are reused. */
const setup = goldenSetup;

/* ============================================================ INVARIANT 6 ===
   A full scripted 4-player game, hand-computed, reaching the end with the
   exact final scores worked out below.                                       */

test('#6 golden path — full 5-season 4-player game, hand-computed scores', () => {
  const turns = [];
  let s = goldenSetup();

  // ---- setup checks. createGame deals 3, the pass-left resolves, and الافتتاح
  // immediately draws 3 more — so سالم opens season 1 holding six known cards.
  eq(hand(s, 'p0'),
    ['hudur-3-1', 'karam-3-1', 'wasata-1-1', 'hudur-2-2', 'karam-2-2', 'kalima-2-1'],
    'p0 hand after the pass-left and the season-1 draw');
  eq(faces(s), [5, 5, 5, 5], 'everyone starts on 5 face');
  eq(s.sadaraId, 'p0', 'الصدارة starts with the eldest');
  eq(s.phase, 'dawratan');
  eq(s.season, 1);

  /* ================= SEASON 1 — العرس (حضور 4 + كرم 3, +3 / −2) ============ */
  s = run(s, [
    // cycle 1
    A.jahhiz('p0', ['hudur-3-1', 'hudur-2-2']),          // p0 duty: حضور 5
    A.sanid('p1', 'p0', 'karam-3-2'),                    // نورة offers سالم a كرم 3…
    A.respondSanid('p0', true),                          // …he accepts → فزعة token to نورة
    A.jahhiz('p2', ['hudur-2-3', 'karam-2-1']),
    A.jahhiz('p3', ['hudur-3-2', 'karam-3-3']),
    // cycle 2
    A.pass('p0'),
    A.jahhiz('p1', ['hudur-2-1', 'hudur-1-2']),
    A.jahhiz('p2', ['wasata-3-2', 'kalima-3-1']),        // big total, wrong suits
    A.jahhiz('p3', ['hudur-1-1', 'karam-1-1']),
  ], turns);

  // ساند created exactly one token: p0's, held by p1, فزعة side (card value 3)
  const tok = E.findToken(s, 'p0-t0');
  eq({ holder: tok.holderId, side: tok.side }, { holder: 'p1', side: 'fazaa' }, 'ساند with a 3 makes a فزعة token');

  //   p0 duty حضور5 كرم3 → MET,  total 8 → +3 → 8
  //   p1 duty حضور3       → fail, total 3 → −2 → 3
  //   p2 duty حضور2 كرم2  → fail, total 10 (highest, but he failed) → −2 → 3
  //   p3 duty حضور4 كرم4  → MET,  total 8 → +3 → 8
  //   الوجاهة: p0 and p3 both met on 8 → exact tie → NOBODY
  //   الصدارة: no وجاهة → season's highest total → p2 (10)
  eq(faces(s), [8, 3, 3, 8], 'season 1 faces');
  eq(s.sadaraId, 'p2', 'الصدارة passes to the highest total when الوجاهة ties');
  eq(s.season, 2);
  assert(s.players.every((p) => p.dutyRow.length === 0), 'الطي clears every duty row');
  eq(s.discard.length, 13, 'the 13 committed cards went to the discard');

  /* ================= SEASON 2 — المنصب (وساطة 5, +4 / −1) ================== */
  s = run(s, [
    // cycle 1 — order runs from فهد
    A.jahhiz('p2', ['wasata-3-3', 'wasata-2-3']),        // وساطة 5 → met
    A.sanid('p3', 'p1', 'wasata-1-3'),
    A.respondSanid('p1', true),                          // value 1 → معروف token to p3
    A.sanid('p0', 'p1', 'wasata-1-1'),
    A.respondSanid('p1', true),                          // value 1 → معروف token to p0
    // نورة sells سالم's فزعة debt to فهد — the betrayal, −1 face
    A.biha('p1', 'p0-t0', 'p2', { cardIds: ['wasata-1-2'], tokenIds: [] }),
    A.respondBiha('p2', true),
    // cycle 2
    A.pass('p2'),
    A.jahhiz('p3', ['wasata-2-2', 'kalima-3-2']),        // وساطة 2 → fail
    A.istarid('p0', 'p0-t0', ['kalima-2-1', 'kalima-2-3']), // فزعة → needs ≥4; pays 4
  ], turns);

  //   بيعها: p1 −1 face (3 → 2) and فهد now holds سالم's فزعة
  //   استرد: سالم buys it back off فهد for 4 — the creditor cannot refuse
  //   (checked here, before the last turn of the season rolls the game into
  //    الحساب → الطي → the season-3 draw, which would refill فهد's hand)
  eq(E.tokenLocation(s, E.findToken(s, 'p0-t0')), 'supply', 'استرد sends the token home to its supply');
  eq(hand(s, 'p2').sort(), ['hudur-1-3', 'kalima-1-1', 'kalima-2-1', 'kalima-2-3'], 'فهد was paid the استرد price');

  s = run(s, [
    A.jahhiz('p1', ['wasata-3-1', 'wasata-2-1']),        // وساطة 1+1+3+2 = 7 → met
  ], turns);

  //   p2 وساطة5 → MET, total 5 → +4 → 7
  //   p3 وساطة2 → fail       → −1 → 7
  //   p0 empty duty row → fail → −1 → 7
  //   p1 وساطة7 → MET, total 7 → +4 → 6, and highest of the meeters → الوجاهة +2 → 8
  eq(faces(s), [7, 8, 7, 7], 'season 2 faces');
  eq(s.sadaraId, 'p1', 'الصدارة passes to the الوجاهة winner');

  // two معروف tokens of نورة's are now out in the world; they stay out to the end
  eq(E.tokensHeldBy(s, 'p0').map((t) => t.id), ['p1-t1'], 'سالم holds one of نورة\'s tokens');
  eq(E.tokensHeldBy(s, 'p3').map((t) => t.id), ['p1-t0'], 'مي holds one of نورة\'s tokens');

  /* ========== SEASONS 3–5 — everybody passes, so everybody fails ========== */
  //   duty rows stay empty → nobody meets any requirement → straight penalties
  //   S3 العزاء   −3   → 4, 5, 4, 4     (no meeters, all totals 0 → الصدارة stays)
  //   S4 فزعة الديرة −3 → 1, 2, 1, 1
  //   S5 المناقصة −1   → 0, 1, 0, 0     (سالم/فهد/مي hit the floor)
  const order = { 3: ['p1', 'p2', 'p3', 'p0'], 4: ['p1', 'p2', 'p3', 'p0'], 5: ['p1', 'p2', 'p3', 'p0'] };
  for (const season of [3, 4, 5]) {
    eq(s.season, season, `season ${season} began`);
    eq(s.upcomingVisible, season < CONFIG.SEASONS, 'the next occasion is public until season 5');
    for (let cycle = 0; cycle < CONFIG.CYCLES_PER_SEASON; cycle++) {
      s = run(s, order[season].map((pid) => A.pass(pid)), turns);
    }
  }

  /* ======================= END OF GAME ==================================== */
  assert(s.gameOver, 'the game ended after season 5');
  eq(s.phase, 'ended');

  //   before end scoring: 0, 1, 0, 0
  //   foreign tokens: مي holds نورة's (+1 مي, −1 نورة) and سالم holds نورة's (+1 سالم, −1 نورة)
  //   نورة: 1 → 0 → 0 (floored, never below zero)
  //   نكران: none
  eq(faces(s), [1, 0, 0, 1], 'final faces after the ledger is read aloud');
  eq(s.finalScores.winnerIds.sort(), ['p0', 'p3'], 'سالم and مي tie on 1 face and 1 token each');
  assert(s.finalScores.shared, 'the tie survives the tiebreak → shared victory');

  /* ==================== INVARIANT 4, checked on this game ================= */
  const n = NAMES.length;
  const perSeason = CONFIG.CYCLES_PER_SEASON * n;
  eq(turns.length, CONFIG.SEASONS * perSeason, 'the game was exactly 5 × 2 cycles × 4 turns');
  for (let season = 1; season <= CONFIG.SEASONS; season++) {
    const t = turns.filter((x) => x.season === season);
    eq(t.length, perSeason, `season ${season} was exactly ${perSeason} turns`);
    eq(t.map((x) => x.turnIndex), [...Array(perSeason).keys()], `season ${season} turn pointer ran 0..${perSeason - 1}`);
    for (const p of s.players) {
      eq(t.filter((x) => x.playerId === p.id).length, CONFIG.CYCLES_PER_SEASON,
        `${p.nameAr} took exactly ${CONFIG.CYCLES_PER_SEASON} turns in season ${season}`);
    }
  }
  const shape = s.log
    .filter((e) => e.type === 'phase' || e.type === 'seasonStart')
    .map((e) => (e.type === 'seasonStart' ? 'iftitah' : e.phase));
  const expected = [];
  for (let i = 0; i < CONFIG.SEASONS; i++) expected.push('iftitah', 'dawratan', 'hisab', 'tayy');
  expected.push('ended');
  eq(shape, expected, 'phases advanced الافتتاح → الدورتان → الحساب → الطي, five times over');
});

/* ============================================================ INVARIANT 1 ===
   Token conservation: 3 per player, always in exactly one place, and a token
   burned into a نكران marker never comes back.                               */

test('#1 token conservation — supply / held / نكران, and نكران is terminal', () => {
  let s = setup();
  const seenNakran = new Set();
  const check = (st) => {
    for (const p of st.players) {
      eq(p.tokens.length, 3, `${p.nameAr} always owns exactly 3 tokens`);
      for (const t of p.tokens) {
        const loc = E.tokenLocation(st, t);
        assert(['supply', 'held', 'nakran'].includes(loc), 'a token is in exactly one of the three places');
        if (loc === 'nakran') seenNakran.add(t.id);
        if (seenNakran.has(t.id)) assert(loc === 'nakran', `token ${t.id} came back from نكران`);
      }
    }
  };

  // build a فزعة debt, call it in, and let the debtor default → نكران
  s = run(s, [
    A.jahhiz('p0', ['hudur-3-1']),
    A.sanid('p1', 'p2', 'karam-3-2'),   // كرم 3 → فزعة token from فهد to نورة
    A.respondSanid('p2', true),
  ]);
  check(s);
  eq(E.tokenLocation(s, E.findToken(s, 'p2-t0')), 'held');

  s = run(s, [A.pass('p2'), A.pass('p3'), A.pass('p0')]);
  s = play(s, A.itlubha('p1', 'p2-t0', null));         // نورة calls the فزعة in
  s = play(s, A.defaultDebt('p2'));                     // فهد refuses → نكران
  check(s);

  const burned = E.findToken(s, 'p2-t0');
  eq(E.tokenLocation(s, burned), 'nakran', 'a فزعة default burns the token into a نكران marker');
  eq(E.player(s, 'p1').nakranHeld.map((m) => m.id), ['p2-t0'], 'the marker sits on the caller\'s board');
  eq(E.freeTokens(s, E.player(s, 'p2')).length, 2, 'فهد permanently drops to 2 concurrent debts');
  eq(E.player(s, 'p2').face, 5 - CONFIG.DEFAULT_FAZAA_FACE_LOSS, 'a فزعة default costs the debtor 2 face');

  // and it never returns, right through to the end of the game
  let guard = 0;
  while (!s.gameOver && guard++ < 500) {
    s = s.pending ? play(s, respondSomehow(s)) : play(s, A.pass(s.activePlayerId));
    check(s);
  }
  eq(E.tokenLocation(s, E.findToken(s, 'p2-t0')), 'nakran', 'still نكران at the end of the game');
  eq(E.player(s, 'p1').nakranHeld.length, 1, 'نكران scored +2 for نورة');
});

/* ============================================================ INVARIANT 2 ===
   Card conservation: deck + discard + hands + duty rows == 40, always.       */

test('#2 card conservation — 40 cards, always, across reshuffles', () => {
  let s = setup();
  const count = (st) =>
    st.deck.length + st.discard.length +
    st.players.reduce((n, p) => n + p.hand.length + p.dutyRow.length, 0);

  eq(count(s), E.DECK_SIZE, 'the 40 cards are all accounted for at setup');

  // Everyone commits cards every turn, so duty rows keep filling and الطي keeps
  // feeding the discard — which is what forces the deck to run out and reshuffle.
  let reshuffles = 0;
  let guard = 0;
  while (!s.gameOver && guard++ < 500) {
    const before = s.log.length;
    if (s.pending) {
      s = play(s, respondSomehow(s));
    } else {
      const me = E.player(s, s.activePlayerId);
      s = play(s, me.hand.length ? A.jahhiz(me.id, [me.hand[0].id]) : A.pass(me.id));
    }
    reshuffles += s.log.slice(before).filter((e) => e.type === 'reshuffle').length;
    eq(count(s), E.DECK_SIZE, 'still 40 cards');
  }
  assert(reshuffles > 0, 'the deck ran out and the discard was reshuffled at least once');
  eq(count(s), E.DECK_SIZE, 'still 40 cards at the end of the game');

  // The degenerate case: if NOBODY ever commits a card, the discard stays empty,
  // so there is nothing to reshuffle and the draw simply comes up short. RULES.md
  // §4-الافتتاح only covers reshuffling a non-empty discard; drawing short is the
  // only thing left to do, and it must not break conservation.
  let idle = setup();
  let g2 = 0;
  while (!idle.gameOver && g2++ < 500) {
    idle = idle.pending ? play(idle, respondSomehow(idle)) : play(idle, A.pass(idle.activePlayerId));
    eq(count(idle), E.DECK_SIZE, 'still 40 cards in the all-pass game');
  }
  assert(idle.log.some((e) => e.type === 'deckEmpty'), 'the all-pass game does empty the deck');
  eq(idle.log.filter((e) => e.type === 'reshuffle').length, 0, 'and has nothing to reshuffle');
});

/* ============================================================ INVARIANT 3 ===
   Face clamps to [0,25], and a player on 0 face is never removed or blocked.  */

test('#3 face clamps to [0,25] and a 0-face player is never restricted', () => {
  let s = setup();

  // the clamp, at both ends
  const low = E.reduce(s, A.pass('p0'));
  low.players[1].face = 1;
  const s2 = E.reduce(low, A.pass('p1'));
  s2.players[1].face = 0;
  E.assertInvariants(s2, 'face floor');

  // drive نورة to exactly 0 through repeated معروف defaults, then verify she plays on
  let t = setup();
  t.players[1].face = 1;                       // one default away from the floor
  t = run(t, [
    A.jahhiz('p0', ['hudur-3-1']),
    A.sanid('p1', 'p2', 'karam-3-2'),
    A.respondSanid('p2', true),
    A.pass('p2'), A.pass('p3'),
    A.sanid('p0', 'p1', 'wasata-1-1'),         // value 1 → معروف token on نورة
    A.respondSanid('p1', true),
  ]);
  eq(E.player(t, 'p1').face, 1);
  t = play(t, A.itlubha('p1', 'p2-t0', null));  // نورة's own turn: she calls فهد's فزعة
  t = play(t, A.defaultDebt('p2'));
  t = play(t, A.pass('p2'));
  t = play(t, A.pass('p3'));                    // → back to سالم, cycle over? no: season 1 ends
  // سالم calls نورة's معروف on his next turn; she defaults from 1 face
  // (the season may have rolled over — replay until it is سالم's turn with the token out)
  let guard = 0;
  while (!(t.activePlayerId === 'p0' && !t.pending) && !t.gameOver && guard++ < 40) {
    t = t.pending ? play(t, respondSomehow(t)) : play(t, A.pass(t.activePlayerId));
  }
  t = play(t, A.itlubha('p0', 'p1-t0', { anyTwo: true }));
  t = play(t, A.defaultDebt('p1'));
  eq(E.player(t, 'p1').face, 0, 'نورة is on the floor: 1 − 1 = 0, not −1');

  // …and on 0 face she is still a full player: she acts, she can be helped,
  // she can be called, and nothing about her turn is restricted.
  while (t.activePlayerId !== 'p1' && !t.gameOver) {
    t = t.pending ? play(t, respondSomehow(t)) : play(t, A.pass(t.activePlayerId));
  }
  eq(E.player(t, 'p1').face, 0, 'still on 0');
  const card = E.player(t, 'p1').hand[0];
  const after = play(t, A.jahhiz('p1', [card.id]));   // must not throw
  eq(E.player(after, 'p1').face, 0, 'a 0-face player takes a normal turn');
  eq(duty(after, 'p1'), [card.id], 'and her card lands in her duty row');

  // the ceiling
  const hi = E.reduce(after, A.pass(after.activePlayerId));
  hi.players[0].face = CONFIG.FACE_MAX;
  E.assertInvariants(hi, 'face ceiling');
  eq(E.player(hi, 'p0').face, 25, 'face caps at 25');
});

/* ============================================================ INVARIANT 5 ===
   The rules people get wrong must be rejected with a NAMED error.            */

test('#5 illegal moves are rejected with named RuleErrors', () => {
  let s = setup();

  // اطلبها on a token you do not hold
  throwsRule('TOKEN_NOT_HELD', () => E.reduce(s, A.itlubha('p0', 'p1-t0', { anyTwo: true })));

  // ساند needs the target's consent: no other action may slip through while the
  // offer is open, and nobody may answer for the target
  s = play(s, A.jahhiz('p0', ['hudur-3-1']));
  s = play(s, A.sanid('p1', 'p2', 'karam-3-2'));
  throwsRule('PENDING_RESPONSE', () => E.reduce(s, A.jahhiz('p1', ['kalima-2-2'])));
  throwsRule('NOT_YOUR_RESPONSE', () => E.reduce(s, A.respondSanid('p1', true)));

  // …and a refusal really does leave the debt uncreated
  const refused = play(s, A.respondSanid('p2', false));
  eq(E.freeTokens(refused, E.player(refused, 'p2')).length, 3, 'a refused ساند creates no debt');
  eq(hand(refused, 'p1').includes('karam-3-2'), true, 'and the card stays in the offerer\'s hand');
  eq(refused.activePlayerId, 'p2', 'the refused offer still cost نورة her action');

  // ساند against a player with no free token (مديون غرقان)
  let g = setup();
  const drain = E.player(g, 'p2');
  drain.tokens.forEach((t) => { t.holderId = 'p3'; t.side = 'maroof'; });
  throwsRule('TARGET_HAS_NO_FREE_TOKEN', () => E.reduce(g, A.sanid('p0', 'p2', 'hudur-3-1')));

  // استرد cannot be refused
  throwsRule('CREDITOR_CANNOT_REFUSE', () => E.reduce(refused, A.refuseIstarid('p3')));

  // …and it is only ever legal against a debt of your own
  throwsRule('TOKEN_NOT_YOURS', () => E.reduce(g, A.istarid('p0', 'p2-t0', [])));

  // عزم, twice
  let z = setup();
  z = run(z, [
    A.azm('p0', 'karam-3-1'),                   // كرم 3 ≥ 2 ✓
    A.respondAzm('p1', { cardId: 'kalima-2-2' }),
    A.respondAzm('p2', { cardId: 'kalima-3-1' }),
    A.respondAzm('p3', { cardId: 'karam-1-1' }),
    A.pass('p1'), A.pass('p2'), A.pass('p3'),
  ]);
  eq(z.activePlayerId, 'p0', 'back round to سالم');
  throwsRule('AZIMA_ALREADY_USED', () => E.reduce(z, A.azm('p0', 'karam-2-2')));

  // a few more of the ones people get wrong
  throwsRule('NOT_YOUR_TURN', () => E.reduce(z, A.pass('p1')));
  throwsRule('BAD_CARD_COUNT', () => E.reduce(z, A.jahhiz('p0', ['karam-2-2', 'wasata-1-1', 'kalima-2-1'])));
  throwsRule('CARD_NOT_AVAILABLE', () => E.reduce(z, A.jahhiz('p0', ['kalima-1-4'])));
  throwsRule('UNKNOWN_ACTION', () => E.reduce(z, { type: 'nonsense', playerId: 'p0' }));
});

/* ================================================== the six actions, close up */

test('§4b ساند — value 1–2 makes معروف, value 3 makes فزعة, and consent is real', () => {
  let s = setup();
  s = run(s, [A.sanid('p0', 'p1', 'wasata-1-1'), A.respondSanid('p1', true)]);
  const t1 = E.findToken(s, 'p1-t0');
  eq({ holder: t1.holderId, side: t1.side }, { holder: 'p0', side: 'maroof' }, 'a 1 makes معروف');
  eq(duty(s, 'p1'), ['wasata-1-1'], 'the card lands in the TARGET\'s duty row');

  s = run(s, [A.sanid('p1', 'p2', 'karam-3-2'), A.respondSanid('p2', true)]);
  const t2 = E.findToken(s, 'p2-t0');
  eq({ holder: t2.holderId, side: t2.side }, { holder: 'p1', side: 'fazaa' }, 'a 3 makes فزعة');
});

test('§4c اطلبها معروف — named suit, any two, or default for −1', () => {
  const build = () => {
    let s = setup();
    return run(s, [A.sanid('p0', 'p1', 'wasata-1-1'), A.respondSanid('p1', true),
      A.pass('p1'), A.pass('p2'), A.pass('p3')]);   // → back to سالم, holding نورة's معروف
  };

  // a) name a suit
  let a = build();
  a = play(a, A.itlubha('p0', 'p1-t0', { namedSuit: 'kalima' }));
  throwsRule('WRONG_SUIT', () => E.reduce(a, A.comply('p1', ['wasata-3-1'])));
  a = play(a, A.comply('p1', ['kalima-2-2']));
  eq(hand(a, 'p0').includes('kalima-2-2'), true, 'the named card goes to the caller\'s HAND, not their duty row');
  eq(duty(a, 'p0'), [], 'a معروف call does not help the caller\'s own occasion');
  eq(E.tokenLocation(a, E.findToken(a, 'p1-t0')), 'supply', 'the token goes home when the debt is paid');

  // b) any two
  let b = build();
  b = play(b, A.itlubha('p0', 'p1-t0', { anyTwo: true }));
  throwsRule('BAD_CARD_COUNT', () => E.reduce(b, A.comply('p1', ['kalima-2-2'])));
  b = play(b, A.comply('p1', ['kalima-2-2', 'hudur-1-2']));
  eq(hand(b, 'p0').filter((c) => ['kalima-2-2', 'hudur-1-2'].includes(c)).length, 2, 'both cards moved');

  // c) default
  let c = build();
  c = play(c, A.itlubha('p0', 'p1-t0', { anyTwo: true }));
  c = play(c, A.defaultDebt('p1'));
  eq(E.player(c, 'p1').face, 5 - CONFIG.DEFAULT_MAROOF_FACE_LOSS, 'a معروف default costs 1 face');
  eq(E.tokenLocation(c, E.findToken(c, 'p1-t0')), 'supply', 'and the token simply goes home');
  eq(E.player(c, 'p0').nakranHeld.length, 0, 'a معروف default makes no نكران');

  // and the demand must be one thing or the other
  let d = build();
  throwsRule('INVALID_DEMAND', () => E.reduce(d, A.itlubha('p0', 'p1-t0', { namedSuit: 'kalima', anyTwo: true })));
  throwsRule('INVALID_DEMAND', () => E.reduce(d, A.itlubha('p0', 'p1-t0', {})));
});

test('§4c اطلبها فزعة — debtor picks the cards, total ≥3, into the CALLER\'s duty row', () => {
  const build = () => run(setup(), [
    A.pass('p0'),
    A.sanid('p1', 'p2', 'karam-3-2'),   // فهد owes نورة a فزعة
    A.respondSanid('p2', true),
    A.pass('p2'), A.pass('p3'), A.pass('p0'),
  ]);

  let s = play(build(), A.itlubha('p1', 'p2-t0', null));
  throwsRule('INSUFFICIENT_PAYMENT', () => E.reduce(s, A.comply('p2', ['kalima-1-1'])));  // value 1 < 3

  // the debtor may source them from hand AND duty row — فهد's كرم 2 is in his duty row
  const withDuty = run(build(), []);
  eq(duty(withDuty, 'p2'), ['karam-3-2'], 'the ساند card is sitting in فهد\'s duty row');
  let t = play(withDuty, A.itlubha('p1', 'p2-t0', null));
  t = play(t, A.comply('p2', ['karam-3-2']));   // he hands back the very card he was given
  eq(duty(t, 'p1'), ['karam-3-2'], 'فزعة payment lands in the CALLER\'s duty row');
  eq(duty(t, 'p2'), [], 'and leaves the debtor\'s');
  eq(E.tokenLocation(t, E.findToken(t, 'p2-t0')), 'supply');

  // default instead → −2 and a نكران marker
  let d = play(build(), A.itlubha('p1', 'p2-t0', null));
  d = play(d, A.defaultDebt('p2'));
  eq(E.player(d, 'p2').face, 3, 'فزعة default: 5 − 2');
  eq(E.player(d, 'p1').nakranHeld.map((m) => m.debtorId), ['p2'], 'the نكران marker names its debtor');
});

test('§4d بيعها — price paid now, −1 face, public, and ransom is legal', () => {
  const build = () => run(setup(), [
    A.pass('p0'),
    A.sanid('p1', 'p2', 'karam-3-2'),
    A.respondSanid('p2', true),
    A.pass('p2'), A.pass('p3'), A.pass('p0'),
  ]);   // نورة holds فهد's فزعة, and it is her turn

  // sell to a third party
  let s = play(build(), A.biha('p1', 'p2-t0', 'p3', { cardIds: ['karam-3-3'], tokenIds: [] }));
  s = play(s, A.respondBiha('p3', true));
  eq(E.findToken(s, 'p2-t0').holderId, 'p3', 'the token is now مي\'s');
  eq(hand(s, 'p1').includes('karam-3-3'), true, 'the price was paid immediately, into the seller\'s hand');
  eq(E.player(s, 'p1').face, 5 - CONFIG.BIHA_SELLER_FACE_COST, 'المنّة: the seller pays 1 face');
  const announced = s.log.filter((e) => e.type === 'biha')[0];
  eq(announced.textAr, 'طيبك صار عند مي', 'the sale is announced aloud to the debtor');

  // the buyer must be able to pay what was agreed
  throwsRule('PRICE_NOT_PAYABLE', () =>
    E.reduce(build(), A.biha('p1', 'p2-t0', 'p3', { cardIds: ['kalima-1-1'], tokenIds: [] })));

  // …and the buyer has to agree
  const offered = play(build(), A.biha('p1', 'p2-t0', 'p3', { cardIds: ['karam-3-3'], tokenIds: [] }));
  const walked = play(offered, A.respondBiha('p3', false));
  eq(E.findToken(walked, 'p2-t0').holderId, 'p1', 'a refused sale leaves the token where it was');
  eq(E.player(walked, 'p1').face, 5, 'and costs no face');
  eq(walked.activePlayerId, 'p1', 'a refused sale does NOT cost the seller her turn — she may still act');
  // contrast §4b: a refused ساند DOES cost the offerer her turn (it is a public act)
  const sanidWalk = run(setup(), [
    A.pass('p0'), A.sanid('p1', 'p2', 'karam-3-2'), A.respondSanid('p2', false),
  ]);
  eq(sanidWalk.activePlayerId, 'p2', 'a refused ساند still spends the offerer\'s action');

  // ransom: selling the debt back to the debtor himself
  let r = play(build(), A.biha('p1', 'p2-t0', 'p2', { cardIds: ['kalima-1-1'], tokenIds: [] }));
  r = play(r, A.respondBiha('p2', true));
  eq(E.tokenLocation(r, E.findToken(r, 'p2-t0')), 'supply', 'ransom buys the debt out of existence');
  eq(E.freeTokens(r, E.player(r, 'p2')).length, 3, 'فهد gets his token back');
});

test('§4e استرد — creditor cannot refuse; معروف needs ≥2, فزعة needs ≥4', () => {
  // فزعة on فهد, held by نورة; فهد redeems on his own turn
  let s = run(setup(), [
    A.pass('p0'),
    A.sanid('p1', 'p2', 'karam-3-2'),
    A.respondSanid('p2', true),
  ]);
  throwsRule('INSUFFICIENT_PAYMENT', () => E.reduce(s, A.istarid('p2', 'p2-t0', ['kalima-3-1'])));  // 3 < 4
  s = play(s, A.istarid('p2', 'p2-t0', ['kalima-3-1', 'kalima-1-1']));                              // 3+1 = 4 ✓
  eq(E.tokenLocation(s, E.findToken(s, 'p2-t0')), 'supply', 'the debt dissolves');
  eq(hand(s, 'p1').filter((c) => ['kalima-3-1', 'kalima-1-1'].includes(c)).length, 2, 'the creditor is paid');
  eq(E.player(s, 'p2').face, 5, 'استرد costs no face');

  // معروف threshold
  let m = run(setup(), [A.sanid('p0', 'p1', 'wasata-1-1'), A.respondSanid('p1', true)]);
  throwsRule('INSUFFICIENT_PAYMENT', () => E.reduce(m, A.istarid('p1', 'p1-t0', ['hudur-1-2'])));   // 1 < 2
  m = play(m, A.istarid('p1', 'p1-t0', ['kalima-2-2']));                                            // 2 ✓
  eq(E.tokenLocation(m, E.findToken(m, 'p1-t0')), 'supply');
});

test('§4f عزم — once per game, +2, and everyone pays a card or a token (معذور if empty)', () => {
  let s = setup();
  s = play(s, A.azm('p0', 'karam-3-1'));
  eq(E.player(s, 'p0').face, 5 + CONFIG.AZM_FACE_GAIN, 'the host gains 2 face');
  eq(E.player(s, 'p0').azimaUsed, true);
  eq(s.discard.map((c) => c.id), ['karam-3-1'], 'the كرم card is discarded');
  throwsRule('NOT_KARAM_CARD', () => E.reduce(setup(), A.azm('p0', 'hudur-3-1')));
  throwsRule('KARAM_VALUE_TOO_LOW', () => {
    const low = setup();
    E.player(low, 'p0').hand.push({ id: 'karam-1-4', suit: 'karam', value: 1 });
    low.deck = low.deck.filter((c) => c.id !== 'karam-1-4');
    E.reduce(low, A.azm('p0', 'karam-1-4'));
  });

  // the guests answer in turn order, and may pay with a token instead of a card
  eq(s.pending.queue, ['p1', 'p2', 'p3'], 'the guests answer clockwise from the host');
  throwsRule('NOT_YOUR_RESPONSE', () => E.reduce(s, A.respondAzm('p2', { cardId: 'kalima-3-1' })));
  s = play(s, A.respondAzm('p1', { cardId: 'kalima-2-2' }));
  s = play(s, A.respondAzm('p2', { tokenId: 'p2-t0' }));
  const t = E.findToken(s, 'p2-t0');
  eq({ holder: t.holderId, side: t.side }, { holder: 'p0', side: 'maroof' }, 'a token handed to the host is معروف side up');
  s = play(s, A.respondAzm('p3', { cardId: 'karam-1-1' }));
  eq(duty(s, 'p0').sort(), ['kalima-2-2', 'karam-1-1'], 'the guests\' cards go into the HOST\'s duty row');
  eq(s.pending, null, 'the عزيمة is over');
  eq(s.activePlayerId, 'p1', 'and only now does the turn pass');

  // معذور: a guest with no cards and no free tokens is exempt and is skipped
  let x = setup();
  const broke = E.player(x, 'p1');
  x.discard.push(...broke.hand); broke.hand = [];
  broke.tokens.forEach((tk) => { tk.holderId = 'p3'; tk.side = 'maroof'; });
  x = play(x, A.azm('p0', 'karam-3-1'));
  eq(x.pending.queue, ['p2', 'p3'], 'نورة is معذور and was skipped');
  assert(x.log.some((e) => e.type === 'azmExempt' && e.playerId === 'p1'), 'and it was announced');
});

test('مقاصّة — same-side mutual cancel, costs no action', () => {
  // سالم and نورة each hold a معروف token of the other's
  let s = run(setup(), [
    A.sanid('p0', 'p1', 'wasata-1-1'),   // نورة owes سالم (معروف)
    A.respondSanid('p1', true),
    A.sanid('p1', 'p0', 'wasata-2-1'),   // سالم owes نورة (معروف)
    A.respondSanid('p0', true),
    A.pass('p2'), A.pass('p3'),
  ]);
  eq(s.activePlayerId, 'p0');
  eq(E.tokensHeldBy(s, 'p0').map((t) => t.id), ['p1-t0']);
  eq(E.tokensHeldBy(s, 'p1').map((t) => t.id), ['p0-t0']);

  const before = s.turnIndex;
  s = play(s, A.muqassa('p0', 'p1'));
  eq(E.tokenLocation(s, E.findToken(s, 'p0-t0')), 'supply', 'both tokens went home');
  eq(E.tokenLocation(s, E.findToken(s, 'p1-t0')), 'supply');
  eq(s.turnIndex, before, 'مقاصّة is free — the turn did not pass');
  eq(s.activePlayerId, 'p0', 'سالم still owes the table an action');
  s = play(s, A.pass('p0'));   // …which he may now take

  // no pair → named error
  throwsRule('NO_MATCHING_PAIR', () => E.reduce(s, A.muqassa('p1', 'p2')));
});

test('opposite sides do not settle — مقاصّة needs the SAME side', () => {
  let s = run(setup(), [
    A.sanid('p0', 'p1', 'wasata-1-1'),   // معروف (value 1)
    A.respondSanid('p1', true),
    A.sanid('p1', 'p0', 'karam-3-2'),    // فزعة  (value 3)
    A.respondSanid('p0', true),
    A.pass('p2'), A.pass('p3'),
  ]);
  throwsRule('NO_MATCHING_PAIR', () => E.reduce(s, A.muqassa('p0', 'p1')));
});

/* ======================================================= Phase 3 telemetry ===
   summarizeGame() is a pure read over the log. Two scripted games with every
   count worked out by hand; the fuzzer below re-checks its internal
   consistency on 200 random games.                                           */

test('Phase 3 telemetry — summarizeGame counts, hand-computed on a scripted season', () => {
  // Season 1, all four §11 behaviors on stage: a معروف call that defaults, a
  // refused sale, and a completed sale that is also a ransom.
  const s = run(setup(), [
    // cycle 1
    A.sanid('p0', 'p1', 'wasata-1-1'), A.respondSanid('p1', true),   // p1-t0 معروف → p0
    A.sanid('p1', 'p2', 'karam-3-2'), A.respondSanid('p2', true),    // p2-t0 فزعة → p1
    A.pass('p2'), A.pass('p3'),
    // cycle 2
    A.itlubha('p0', 'p1-t0', { anyTwo: true }),
    A.defaultDebt('p1'),                                             // معروف default: p1 −1
    A.biha('p1', 'p2-t0', 'p3', { cardIds: ['karam-3-3'], tokenIds: [] }),
    A.respondBiha('p3', false),                                      // refused — p1 keeps her turn
    A.biha('p1', 'p2-t0', 'p2', { cardIds: ['kalima-1-1'], tokenIds: [] }),
    A.respondBiha('p2', true),                                       // ransom sale: p1 −1
    A.pass('p2'), A.pass('p3'),
    // → الحساب: العرس (حضور 4 + كرم 3, −2). Nobody has حضور — all four fail.
  ]);
  eq(s.season, 2, 'the scripted season closed');

  const t = E.summarizeGame(s);
  eq(t.biha, { completed: 1, ransoms: 1, refused: 1, target: CONFIG.TELEMETRY.BIHA_TARGET_PER_GAME },
    'one sale, and it was a ransom; one refused offer');
  eq(t.itlubha, { total: 1, maroof: 1, fazaa: 0 }, 'one معروف call');
  eq(t.defaults, { total: 1, maroof: 1, fazaa: 0 }, 'one معروف default');
  eq(t.muqassa, 0);
  eq(t.azm, { used: 0, players: 4 });
  // faces: everyone −2 for العرس; نورة also paid the default (−1) and المنّة (−1)
  eq(t.face, { min: 1, max: 3, spread: 2, final: { p0: 3, p1: 1, p2: 3, p3: 3 } }, 'season-1 faces');
  const o1 = t.occasions[0];
  eq([o1.season, o1.id, o1.reached, o1.met, o1.failed], [1, 'wedding', true, 0, 4], 'العرس: all four failed');
  assert(t.occasions.slice(1).every((o) => !o.reached && o.met === 0 && o.failed === 0),
    'unplayed seasons report reached: false');
  eq(t.perPlayer.map((p) => [p.biha, p.itlubha, p.defaults]),
    [[0, 1, 0], [1, 0, 1], [0, 0, 0], [0, 0, 0]], 'per-player counts');
  eq(t.politenessCollapse, true, '1 sale < the §11 target of 2 → flagged');
  eq({ players: t.players, season: t.season, gameOver: t.gameOver },
    { players: 4, season: 2, gameOver: false }, 'a mid-game summary tells the story so far');
});

test('Phase 3 telemetry — عزم and مقاصّة are counted', () => {
  const s = run(setup(), [
    A.sanid('p0', 'p1', 'wasata-1-1'), A.respondSanid('p1', true),
    A.sanid('p1', 'p0', 'wasata-2-1'), A.respondSanid('p0', true),
    A.azm('p2', 'karam-2-1'),                                        // p2 hosts
    A.respondAzm('p3', { cardId: 'karam-1-1' }),
    A.respondAzm('p0', { cardId: 'kalima-2-1' }),
    A.respondAzm('p1', { cardId: 'hudur-1-2' }),
    A.pass('p3'),
    A.muqassa('p0', 'p1'),                                           // free, same-side pair
  ]);
  const t = E.summarizeGame(s);
  eq(t.azm, { used: 1, players: 4 }, 'the عزم was counted');
  eq(t.muqassa, 1, 'the مقاصّة was counted');
  eq(t.biha, { completed: 0, ransoms: 0, refused: 0, target: CONFIG.TELEMETRY.BIHA_TARGET_PER_GAME });
  eq(t.politenessCollapse, true, 'no sales at all is the collapse case §11 fears');
});

/* ============================================================== the fuzzer ===
   200 random-but-legal games. Every invariant is re-asserted after every single
   action; every game must reach a real end state.                            */

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rnd, arr) => arr[Math.floor(rnd() * arr.length)];

/** Answer whatever the state is waiting for. Used by the fuzzer and by the
    "play it out" tails above; deterministic when no rnd is supplied. */
function respondSomehow(s, rnd = () => 0.5) {
  const pend = s.pending;
  if (pend.type === 'setupPass') {
    const p = s.players.find((x) => !pend.chosen[x.id]);
    return A.setupPass(p.id, pick(rnd, p.hand).id);
  }
  if (pend.type === 'sanidConsent') return A.respondSanid(pend.targetId, rnd() < 0.75);
  if (pend.type === 'bihaConsent') return A.respondBiha(pend.buyerId, rnd() < 0.8);
  if (pend.type === 'azmContribution') {
    const p = E.player(s, pend.queue[0]);
    const free = E.freeTokens(s, p);
    if (p.hand.length && (free.length === 0 || rnd() < 0.7)) return A.respondAzm(p.id, { cardId: pick(rnd, p.hand).id });
    return A.respondAzm(p.id, { tokenId: free[0].id });
  }
  if (pend.type === 'itlubhaResponse') {
    const d = E.player(s, pend.debtorId);
    if (rnd() < 0.3) return A.defaultDebt(d.id);
    if (pend.side === 'maroof') {
      if (pend.demand.anyTwo) {
        if (d.hand.length < CONFIG.ITLUBHA_MAROOF_ANY_CARDS) return A.defaultDebt(d.id);
        return A.comply(d.id, d.hand.slice(0, CONFIG.ITLUBHA_MAROOF_ANY_CARDS).map((c) => c.id));
      }
      const c = d.hand.find((x) => x.suit === pend.demand.namedSuit);
      return c ? A.comply(d.id, [c.id]) : A.defaultDebt(d.id);
    }
    const pool = [...d.hand, ...d.dutyRow].sort((x, y) => y.value - x.value);
    const chosen = []; let total = 0;
    for (const c of pool) {
      if (total >= CONFIG.ITLUBHA_FAZAA_MIN_VALUE) break;
      chosen.push(c); total += c.value;
    }
    return total >= CONFIG.ITLUBHA_FAZAA_MIN_VALUE
      ? A.comply(d.id, chosen.map((c) => c.id))
      : A.defaultDebt(d.id);
  }
  throw new Error(`no response written for pending: ${pend.type}`);
}

/** A random action that is legal for the player whose turn it is. */
function randomTurn(s, rnd) {
  const me = E.player(s, s.activePlayerId);
  const others = s.players.filter((p) => p.id !== me.id);
  const held = E.tokensHeldBy(s, me.id).filter((t) => t.ownerId !== me.id);
  const owedByMe = me.tokens.filter((t) => E.tokenLocation(s, t) === 'held' && t.holderId !== me.id);
  const options = [A.pass(me.id)];

  if (me.hand.length) {
    const n = Math.min(CONFIG.JAHHIZ_MAX_CARDS, me.hand.length);
    options.push(A.jahhiz(me.id, me.hand.slice(0, 1 + Math.floor(rnd() * n)).map((c) => c.id)));
  }
  const helpable = others.filter((p) => E.freeTokens(s, p).length > 0);
  if (me.hand.length && helpable.length) {
    options.push(A.sanid(me.id, pick(rnd, helpable).id, pick(rnd, me.hand).id));
  }
  for (const t of held) {
    options.push(t.side === 'maroof'
      ? A.itlubha(me.id, t.id, rnd() < 0.5 ? { anyTwo: true } : { namedSuit: pick(rnd, E.SUITS) })
      : A.itlubha(me.id, t.id, null));
    const buyer = pick(rnd, others);
    const price = buyer.hand.length ? { cardIds: [pick(rnd, buyer.hand).id], tokenIds: [] } : { cardIds: [], tokenIds: [] };
    options.push(A.biha(me.id, t.id, buyer.id, price));
  }
  for (const t of owedByMe) {
    const need = t.side === 'fazaa' ? CONFIG.ISTARID_FAZAA_MIN_VALUE : CONFIG.ISTARID_MAROOF_MIN_VALUE;
    const sorted = [...me.hand].sort((a, b) => b.value - a.value);
    const payment = []; let total = 0;
    for (const c of sorted) { if (total >= need) break; payment.push(c); total += c.value; }
    if (total >= need) options.push(A.istarid(me.id, t.id, payment.map((c) => c.id)));
  }
  const karam = me.hand.find((c) => c.suit === 'karam' && c.value >= CONFIG.AZM_KARAM_MIN_VALUE);
  if (!me.azimaUsed && karam) options.push(A.azm(me.id, karam.id));
  for (const o of others) {
    const mineOut = me.tokens.filter((t) => t.holderId === o.id && E.tokenLocation(s, t) === 'held');
    const theirsIn = o.tokens.filter((t) => t.holderId === me.id && E.tokenLocation(s, t) === 'held');
    if (mineOut.some((a) => theirsIn.some((b) => a.side === b.side))) options.push(A.muqassa(me.id, o.id));
  }
  return pick(rnd, options);
}

test('fuzzer — 200 random games, every invariant re-checked after every action', () => {
  const tally = { games: 0, actions: 0, biha: 0, nakran: 0, defaults: 0, reshuffles: 0, shared: 0 };

  for (let seed = 1; seed <= 200; seed++) {
    const rnd = mulberry32(seed * 2654435761);
    const nPlayers = CONFIG.PLAYERS_MIN + Math.floor(rnd() * (CONFIG.PLAYERS_MAX - CONFIG.PLAYERS_MIN + 1));
    let s = E.createGame({
      playerNames: Array.from({ length: nPlayers }, (_, i) => `لاعب${i + 1}`),
      seed,
    });
    E.assertInvariants(s, `seed ${seed} createGame`);

    let guard = 0;
    while (!s.gameOver) {
      if (guard++ > 5000) throw new Error(`seed ${seed}: game never ended`);
      const action = s.pending ? respondSomehow(s, rnd) : randomTurn(s, rnd);
      try {
        s = E.reduce(s, action);
      } catch (err) {
        throw new Error(`seed ${seed}, action ${action.type}: ${err.code || err.name} — ${err.message}`);
      }
      E.assertInvariants(s, `seed ${seed} after ${action.type}`);
      tally.actions++;
    }

    // the game really finished, and finished correctly
    assert(s.finalScores, `seed ${seed}: no final scores`);
    assert(s.finalScores.winnerIds.length >= 1, `seed ${seed}: nobody won`);
    eq(s.season, CONFIG.SEASONS, `seed ${seed}: ended on season 5`);
    assert(s.players.every((p) => p.dutyRow.length === 0), `seed ${seed}: duty rows not cleared`);

    // Phase 3: the summary must agree with the raw log and with itself
    const t = E.summarizeGame(s);
    eq(t.biha.completed, s.log.filter((e) => e.type === 'biha').length, `seed ${seed}: summary sales ≠ log`);
    eq(t.itlubha.maroof + t.itlubha.fazaa, t.itlubha.total, `seed ${seed}: اطلبها side split`);
    eq(t.defaults.maroof + t.defaults.fazaa, t.defaults.total, `seed ${seed}: default side split`);
    eq(t.perPlayer.reduce((a, p) => a + p.biha, 0), t.biha.completed, `seed ${seed}: per-player sales sum`);
    eq(t.perPlayer.reduce((a, p) => a + p.itlubha, 0), t.itlubha.total, `seed ${seed}: per-player calls sum`);
    eq(t.perPlayer.reduce((a, p) => a + p.defaults, 0), t.defaults.total, `seed ${seed}: per-player defaults sum`);
    eq(t.occasions.reduce((a, o) => a + o.met + o.failed, 0), nPlayers * CONFIG.SEASONS,
      `seed ${seed}: reckonings ≠ players × seasons`);
    eq(t.face.final, Object.fromEntries(s.players.map((p) => [p.id, p.face])), `seed ${seed}: summary faces`);
    eq(t.politenessCollapse, t.biha.completed < CONFIG.TELEMETRY.BIHA_TARGET_PER_GAME, `seed ${seed}: collapse flag`);

    tally.games++;
    tally.biha += s.log.filter((e) => e.type === 'biha').length;
    tally.nakran += s.log.filter((e) => e.type === 'nakran').length;
    tally.defaults += s.log.filter((e) => e.type === 'default').length;
    tally.reshuffles += s.log.filter((e) => e.type === 'reshuffle').length;
    if (s.finalScores.shared) tally.shared++;
  }

  assert(tally.biha > 0, 'the fuzzer never exercised بيعها');
  assert(tally.nakran > 0, 'the fuzzer never exercised a فزعة default → نكران');
  assert(tally.reshuffles > 0, 'the fuzzer never exhausted the deck');
  console.log(`      ${tally.games} games · ${tally.actions} actions · ` +
    `${tally.biha} بيعها · ${tally.defaults} defaults · ${tally.nakran} نكران · ` +
    `${tally.reshuffles} reshuffles · ${tally.shared} shared wins`);
});

/* -------------------------------------------------------------- results --- */

console.log('');
if (failures.length === 0) {
  console.log(`\x1b[32m${passed}/${passed} passed.\x1b[0m  الطي.`);
  process.exit(0);
} else {
  console.log(`\x1b[31m${failures.length} failed\x1b[0m, ${passed} passed.`);
  process.exit(1);
}
