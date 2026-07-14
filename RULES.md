# ولا يهمّك — Canonical Ruleset
*Original Khaleeji social card game. Version 1.0 — playtest spec. Every number is committed.*

> One-line pitch: help is never free. Every favor you accept becomes a physical debt the helper holds over you — to call in, to sell to your enemy, or to forgive. Most face wins.

---

## 0 · At a glance

| Field | Value |
|---|---|
| Players | 4–6 |
| Length | ~45 min |
| Seasons (rounds) | 5 |
| Components | 78 |
| Teach time | 5 min |
| Elimination | None (a player at 0 face keeps playing) |
| Randomness | Card draws + occasion selection only — never decides a chosen confrontation |
| Win | Most **face** (points) after Season 5 |

---

## 1 · Components (78 total)

| Count | Component | Detail |
|---|---|---|
| 40 | **Favor cards** (بطاقات معروف) | 4 suits × 10 cards. Per suit: 4× value-1, 3× value-2, 3× value-3 |
| 8 | **Occasion cards** (بطاقات موسم) | 5 are used per game |
| 18 | **Debt tokens** (قطع دَين) | 3 per player, in player colors, double-sided: **معروف** side / **فزعة** side |
| 6 | **Player boards** (بطاقات مجلس) | Face track 0–25, action summary, one-time-use عزيمة corner |
| 6 | **Tracking cubes** | 1 per player, sits on the face track |

### The four suits
| Suit | Meaning | The card is… |
|---|---|---|
| **حضور** (Presence) | Showing up | Your body in the room |
| **كرم** (Generosity) | Hospitality | The coffee, the lamb, the open door |
| **وساطة** (Wasta) | Connections | The phone call that skips the queue |
| **كلمة** (The Word) | Vouching | Your name backing theirs |

### Debt token — two sides
- **معروف side** = a light favor. Created when help of value **1 or 2** is given.
- **فزعة side** = a heavy favor. Created when help of value **3** is given.

Which side faces up is set at the moment the debt is created (see §4b) and never changes until the token is repaid, defaulted, or scored.

---

## 2 · The 8 occasion cards

Each occasion has a **requirement** (suit totals you must lay down), a **reward** (face gained if met), and a **penalty** (face lost if not met).

| # | Occasion | Requirement | Reward | Penalty |
|---|---|---|---|---|
| 1 | **العرس** (Wedding) | حضور 4 + كرم 3 | +3 | −2 |
| 2 | **العزاء** (Funeral) | حضور 4 + كلمة 2 | +2 | −3 |
| 3 | **المناقصة** (Tender) | وساطة 4 + كلمة 2 | +4 | −1 |
| 4 | **وليمة العيد** (Eid feast) | كرم 5 + حضور 2 | +3 | −2 |
| 5 | **الجاهة** (The formal ask) | كلمة 4 + حضور 3 | +3 | −2 |
| 6 | **المنصب** (The post) | وساطة 5 | +4 | −1 |
| 7 | **فزعة الديرة** (Community rally) | any suits, total 8 | +2 | −3 |
| 8 | **مجلس الصلح** (Reconciliation) | كلمة 3 + وساطة 3 | +3 | −2 |

Design note: high-reward occasions (المناقصة, المنصب) have a *low* penalty — they're prizes to race for, not traps. High-penalty occasions (العزاء, فزعة الديرة) are ones you must not skip. This asymmetry drives who needs help each season.

---

## 3 · Setup

1. Give each player: 1 player board (cube on face **5**), and their 3 debt tokens beside it.
2. Shuffle the 8 occasions; make a face-down stack of **5**. Reveal the top card (this is Season 1) **and** the next card. → **The upcoming occasion is always public.**
3. Shuffle the 40 favor cards; deal **3** to each player.
4. Every player simultaneously passes **1** card to their left.
5. The eldest player takes **الصدارة** (the first-player marker) for Season 1.

---

## 4 · Season structure (repeat ×5)

Each season has four phases: **الافتتاح → الدورتان → الحساب → الطي**.

### Phase 1 — الافتتاح (Open)
- The current occasion is face-up. Every player draws **3** favor cards from the deck. (No hand limit.)
- If the deck runs out, shuffle the discard pile to reform it.

### Phase 2 — الدورتان (Two cycles)
- Play proceeds clockwise from **الصدارة** for **exactly two full cycles** (each player takes 2 turns total this season).
- On your turn you take **exactly one action** from §4a–§4f, or **pass**.
- **Table talk is always legal.** Any promise may be made. No promise is binding *except* the debt-token mechanics below. Lying is allowed and free; the cost of a lie is social, paid when it's revealed.

### Phase 3 — الحساب (Reckoning)
Each player totals the suit values in their **duty row** (cards they committed to *their own* occasion) and compares to the occasion requirement:
- **Requirement met** → gain the occasion's **reward**.
- **Requirement not met** → lose the occasion's **penalty**.
- **الوجاهة bonus:** among players who **met** the requirement, the single **highest duty-row total** gains an extra **+2**. Exact tie → nobody gets it.

### Phase 4 — الطي (Fold)
- All players discard their duty rows (cards go to the discard pile). Debt tokens and hand cards stay.
- **الصدارة** passes to the الوجاهة winner. If nobody earned الوجاهة, it passes to the season's highest total; if still tied, it stays where it is.
- Reveal the next upcoming occasion so two are always visible (until the stack is exhausted in Season 5).

---

## 4a–4f · The six actions

Exactly one per turn.

### a) جهّز (Prepare) — build your own occasion
Commit up to **2** cards from your hand into **your own duty row**.

### b) ساند (Support) — **form a debt**
Commit exactly **1** card from your hand into **another player's duty row**, *with their consent*.
- They immediately hand **you** one of their debt tokens.
- Card value **1 or 2** → token placed **معروف side up**.
- Card value **3** → token placed **فزعة side up**.
- If that player has **no tokens left** in their supply, they **cannot accept** — they are *مديون غرقان* (over-leveraged), and the whole table sees it.
- Refusing offered help is **free and public**: "ما أبي منّتك" ("I don't want your favor / your holding it over me"). Refusal is a legitimate move.

### c) اطلبها (Call it in) — **use a debt**
Return a debt token you hold to its owner and collect based on its side:
- **معروف:** the debtor gives you **1 card of a suit you name**, OR **any 2 cards**, OR **defaults**: they lose **1 face** and the token returns to their supply.
- **فزعة:** the debtor moves cards totaling **value ≥3** from their hand and/or duty row into **your** duty row (debtor chooses which cards), OR **defaults**: they lose **2 face** immediately, and the token is placed on **your** player board as a **نكران marker** (worth **+2** to you at game end, and permanently removed from their supply).

### d) بيعها (Sell it) — **the betrayal**
Hand a debt token you hold to **any** other player (including selling it back to the debtor as ransom) for any **immediately-paid** price you negotiate (cards, tokens, or both — promises of future payment are not binding).
- **Cost to the seller:** **−1 face** (this is المنّة — publicly trading in a favor you gave).
- The transfer is **mandatorily public and spoken**: place the token in the buyer's palm and say to the debtor, aloud, **«طيبك صار عند فلان»** ("your favor is now owed to [name]"). The −1 face is taken as the words are spoken.

### e) استرد (Redeem) — **dissolve a debt you owe**
Pay the creditor from your hand to cancel a token they hold on you. The creditor **cannot refuse**.
- **معروف token:** pay cards totaling **value ≥2**.
- **فزعة token:** pay cards totaling **value ≥4**.
- The token returns to your supply.

### f) عزم (Host) — one-time power (once per game)
Flip your عزيمة corner to mark it used, then:
1. Discard **1 كرم card of value ≥2** from your hand.
2. Gain **+2 face**.
3. Every other player, in turn order, must either commit **1 card (value ≥1)** into **your** duty row, OR hand you one of their tokens **معروف side up**. A player with no cards and no free tokens is معذور (exempt).

### Free declaration (costs no action): مقاصّة (Mutual cancel)
If two players hold each other's tokens on the **same side**, either player may, on their turn, cancel **both** tokens at once (both return to their owners). Debts between equals settle quietly.

---

## 5 · Game end & scoring

After Season 5's الحساب:
1. **Foreign tokens held:** for every debt token you still hold that belongs to another player: **+1 face to you, −1 face to its owner.** (The ledger is read aloud.)
2. **نكران markers:** each on your board = **+2 face**.
3. **Most face wins.**
   - Tie → most foreign tokens held wins.
   - Still tied → shared victory (يتقاسمون الوجاهة).

Face is floored at **0** and capped at **25**. A player at 0 is **not eliminated** — they keep cards, tokens, and a vote in every negotiation. A man with nothing to lose is the most dangerous at the table.

---

## 6 · Alliances — formed and broken, in rules terms

- **Form an alliance:** use **ساند** (§4b). You now hold a token over your ally. The alliance is the live credit line between you.
- **Maintain it:** trade help back and forth; use **مقاصّة** to keep the relationship balanced.
- **Leverage it:** use **اطلبها** (§4c) to drain your ally when they're weak.
- **Break it — three ways, each a different feeling:**
  - **استرد** (§4e): you pay off what you owe and walk free. Clean exit.
  - **بيعها** (§4d): you sell your ally's debt to their enemy. The betrayal.
  - **Default** (inside §4c): your ally calls, you refuse to pay, you eat the face loss. Public bankruptcy.

The partner→enemy→partner cycle is fully bidirectional: the player who sold your debt in Season 3 can be the one you're supporting in Season 5.

---

## 7 · Luck audit

| Random element | Purpose | Decides a chosen confrontation? |
|---|---|---|
| Favor deck draws | Hidden hands (bluffing is possible) + season scarcity variety | **No** — calls resolve by the debtor's *priced choice*; الوجاهة by committed totals; sales by negotiation |
| Occasion selection (5 of 8) + order | Replay variety | **No** — and the next occasion is always face-up, turning it into a planning horizon |
| Setup pass-one-left | Smooths the opening deal | **No** |

No dice. No blind flips. No hidden role cards. Every confrontation two players chose to have is settled by committed cards, held tokens, and priced choices.

---

## 8 · Digital-build notes (for Claude Code)

State to model:
- **Players:** id, face (0–25, clamp), token supply (list of 3 tokens with a side flag), نكران markers held, عزيمة used (bool).
- **Tokens:** owner (who it can be redeemed against), holder (who currently possesses it), side (معروف/فزعة). Distinct from نكران markers, which are terminal.
- **Occasion stack:** 5 drawn from 8, current index, "upcoming visible" pointer.
- **Zones per player:** hand (list), duty row (list, cleared each الطي).
- **Turn engine:** season (1–5) → phase → cycle (1–2) → clockwise pointer from الصدارة.

Rules that need explicit enforcement (easy to miss):
- ساند requires **target consent** and a **free token** in the target's supply.
- اطلبها فزعة: debtor picks *which* cards move, but total must be **≥3**.
- بيعها price is negotiated + paid **immediately**; only cards/tokens are enforceable, never future promises.
- استرد **cannot be refused** by the creditor.
- Face clamps to [0,25] but the player is never removed.
- End-game scoring order: foreign tokens (±1 each) → نكران (+2 each) → tiebreakers.

Suggested first-playable scope: hot-seat, 4 players, full rules, no AI opponents. The negotiation (بيعها price-setting) can be a free-text or simple offer/accept UI — the social layer is the point, so keep it lightweight and let humans talk.

---

## 9 · Three sample cards (canonical text)

**Occasion — «العزاء»**
Requirement: حضور 4 + كلمة 2 · Reward +2 · Penalty **−3** · الوجاهة +2
Flavor: «للعرس عذر… وما للعزا عذر.»

**Occasion — «المناقصة»**
Requirement: وساطة 4 + كلمة 2 · Reward **+4** · Penalty −1
Flavor: «النتيجة تطلع بالجريدة يوم الأحد، وانحسمت بالمجلس يوم الخميس.»

**Favor — «رقم الديوان» (وساطة 3)**
Flavor: «لا تدق على الوزارة. تعال اشرب قهوة.»
Note: the highest-leverage favor card — playing it as ساند always creates a فزعة token.

---

## 10 · Name candidates
1. **«ولا يهمّك»** — recommended. The phrase said while doing a favor ("don't give it a thought"), on a game that counts every one.
2. **«محسوبة»** — "it is counted." («الطيب محسوب.»)
3. **«فزعة»** — the rally-to-help, and the game's heaviest token.

---

## 11 · Known design risk (track in playtest)
**Politeness collapse:** real players may refuse to ever call, default, or sell, and the game decays into cooperative gifting. Forcing functions already in the design: الوجاهة is exclusive, end-game tokens are read aloud, and only 3 tokens per player forces credit to recycle. **Playtest metric: ≥2 sales (بيعها) per game.** If tables miss it, first fix = drop the بيعها cost to 0 face and raise نكران to +3 (make the knife cheaper before making it sharper).
