# CLAUDE.md — ولا يهمّك (Wala Yhemmak) digital playtest

## What this project is
A digital playtest build of **ولا يهمّك**, an original Khaleeji social card game about favors, debts, and betrayal. The complete, canonical ruleset lives in `RULES.md` at the repo root — **it is the single source of truth for all game logic**. If code and RULES.md disagree, RULES.md wins. Do not invent, "improve," or fill gaps in the rules without flagging it; every number in RULES.md is deliberately committed for playtesting.

## Working agreement (do not skip)
1. **Pull latest before every edit. Push when done.** The repo is the sole source of truth.
2. **Preview before implementing.** For any UI or rules-visible change, show a mockup/description and get explicit approval before writing it into the codebase.
3. **Verify deploys.** After pushing, confirm the GitHub Pages build actually shipped by loading the page with a cache-buster (`?v=<timestamp>`) before declaring done.
4. **Numbers are config, not code.** Every tunable (rewards, penalties, thresholds, scoring values) lives in one `CONFIG` block. Logic never contains a magic number.

## Stack
- **Single-file HTML app** (`index.html`): vanilla JS + embedded CSS. No framework, no build step, no dependencies.
- **Hosting:** GitHub Pages.
- **No backend for v1.** Hot-seat means all state is in-memory client-side. Supabase is a later phase (online multiplayer / persistent playtest telemetry), not now.
- **Bilingual:** UI labels Arabic-first with English subtitles. Full RTL layout. Game terms stay in Arabic everywhere (ساند، اطلبها، بيعها، استرد، عزم، مقاصّة، الوجاهة، الصدارة، معروف، فزعة، نكران).
- **Fonts:** placeholder system Arabic stack for v1 (`"Segoe UI", Tahoma, "Noto Naskh Arabic", sans-serif`). Branded font embedding is a later polish step — do not block on it.

## Build order (strict — do not jump ahead)
**Phase 1 — Engine (no UI):** a pure-function game engine + a test harness that plays scripted games in the console. Every rule in RULES.md §4–§5 enforced. Deliverable: all invariant tests below pass.
**Phase 2 — Hot-seat UI:** 4–6 players on one device. Pass-the-device turn screen (hands are hidden information — show a "hand to <player>" curtain between turns). Deliverable: a full 5-season game is playable start to finish.
**Phase 3 — Playtest instrumentation:** an end-of-game summary logging the metrics in "Telemetry" below, copyable as JSON.
**Phase 4 (later, ask first):** Supabase multiplayer, art integration, branded fonts.

## File structure
```
/
├── index.html        # the entire app (Phase 2+)
├── RULES.md          # canonical ruleset — source of truth
├── CLAUDE.md         # this file
└── /engine-dev/      # Phase 1 scratch: engine.js + tests.js (folded into index.html at Phase 2)
```

## State schema (implement exactly)
TypeScript-style for clarity; implement as plain JS objects with JSDoc typedefs.

```ts
type Suit = 'hudur' | 'karam' | 'wasata' | 'kalima';   // حضور كرم وساطة كلمة
type TokenSide = 'maroof' | 'fazaa';                    // معروف فزعة

interface FavorCard { id: string; suit: Suit; value: 1 | 2 | 3; }

interface DebtToken {
  id: string;
  ownerId: string;         // whose token it is = who OWES when it's out
  holderId: string | null; // who currently holds it; null = in owner's supply
  side: TokenSide | null;  // set at creation (ساند), null while in supply
}

interface NakranMarker { id: string; debtorId: string; holderId: string; } // terminal, +2 at end

interface Occasion {
  id: string; nameAr: string;
  requirement: Partial<Record<Suit, number>> | { anyTotal: number }; // فزعة الديرة uses anyTotal
  reward: number; penalty: number;
}

interface Player {
  id: string; nameAr: string;
  face: number;                 // clamp [0, 25]
  hand: FavorCard[];
  dutyRow: FavorCard[];         // cleared every الطي
  tokens: DebtToken[];          // the 3 owned tokens (wherever they are)
  nakranHeld: NakranMarker[];
  azimaUsed: boolean;           // عزم once per game
}

interface GameState {
  players: Player[];
  deck: FavorCard[]; discard: FavorCard[];
  occasions: Occasion[];        // the 5 drawn, in order
  season: 1|2|3|4|5;
  upcomingVisible: boolean;     // next occasion is always public until season 5
  phase: 'iftitah' | 'dawratan' | 'hisab' | 'tayy';
  cycle: 1 | 2;
  sadaraId: string;             // first player الصدارة
  activePlayerId: string;
  log: GameEvent[];             // every action, for telemetry + audit
}
```

## Actions API (engine surface)
Pure functions: `(state, action) → newState | RuleError`. One action type per RULES.md §4a–§4f plus the free مقاصّة:
```
jahhiz(playerId, cardIds[≤2])
sanid(playerId, targetId, cardId)                 // needs target CONSENT + free token in target supply
itlubha(playerId, tokenId, demand)                // معروف demand: {namedSuit} | {anyTwo}
  → debtorResponse: comply(cardIds) | default()   // فزعة: debtor picks cards totaling ≥3
biha(playerId, tokenId, buyerId, price)           // price = {cardIds[], tokenIds[]} paid NOW; seller −1 face; public
istarid(playerId, tokenId, cardIds)               // creditor CANNOT refuse; معروف ≥2, فزعة ≥4 total value
azm(playerId, karamCardId)                        // once/game; each other player: 1 card into host row OR معروف token
muqassa(playerId, otherId)                        // free declaration, same-side mutual cancel, on your turn
pass(playerId)
```

## Enforcement checklist (the rules people get wrong)
- [ ] ساند: target must consent AND have a token in supply; card value 1–2 → معروف, value 3 → فزعة.
- [ ] اطلبها فزعة: debtor chooses which cards move, but total value ≥3, sourced from hand and/or duty row, into the CALLER's duty row.
- [ ] فزعة default: debtor −2 face NOW; token becomes a نكران marker on the caller's board; token permanently leaves the debtor's supply (their max concurrent debts drops).
- [ ] معروف default: debtor −1 face; token returns to debtor's supply.
- [ ] بيعها: price paid immediately, only cards/tokens enforceable; seller −1 face; event announced in the log/UI («طيبك صار عند فلان»); selling back to the debtor (ransom) is legal.
- [ ] استرد cannot be refused.
- [ ] عزم: exempt players are those with no cards AND no free tokens.
- [ ] Face clamps to [0,25]; a 0-face player is NEVER removed or restricted.
- [ ] الوجاهة: only among requirement-meeters; exact tie → nobody.
- [ ] الصدارة passes to الوجاهة winner → else highest total → else stays.
- [ ] End scoring order: foreign tokens (+1 holder / −1 owner each) → نكران (+2 each) → tiebreak: most foreign tokens → shared win.
- [ ] Deck exhaustion → reshuffle discard. Duty rows discard at الطي; hands persist across seasons; no hand limit.

## Invariant tests (Phase 1 must pass)
1. Token conservation: every player's 3 tokens are always in exactly one place (supply / held / نكران); tokens converted to نكران never return.
2. Card conservation: deck + discard + all hands + all duty rows == 40 at all times.
3. Face never leaves [0,25]; no action on a 0-face player is blocked by their face.
4. A season is exactly 2 cycles × N player turns; phases advance in order.
5. اطلبها on a token you don't hold, ساند without consent, استرد refusal, double عزم → all rejected with a named RuleError.
6. Full scripted 4-player game reaches game end with correct final scores (write one golden-path fixture by hand).

## Telemetry (Phase 3 — the design question this build must answer)
Per game, log and summarize: count of بيعها (target: ≥2/game — see RULES.md §11), count of defaults (معروف vs فزعة), count of اطلبها, مقاصّة uses, عزم uses, face spread at end, and which occasions were failed most. Politeness collapse (nobody sells, nobody calls) is the #1 design risk — this build exists to measure it.

## Out of scope for now
- AI opponents. Negotiation mechanics beyond a free-text note field. Card artwork (separate asset track, outside this repo for now). Animations beyond basic transitions. Sound.
