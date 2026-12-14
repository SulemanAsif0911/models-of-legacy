# 14 — INVENTORY AND PROGRESSION SPECIFICATION
### THE AGE OF THE EAGLE

**Thesis:** progression is **what you have done**, not what you have spent. Karim becomes more capable because he has treated more wounds, ridden more miles and lost more fights, and the UI can always show the evidence.

---

## 1. Inventory model

- **Slots:** 2 weapon (main + off-hand), 1 head, 1 body, 1 legs, 1 cloak, 2 rings/amulets (no stat magic), 1 lantern, 1 horse tack, 8 quick-slots (consumables/tools).
- **Carry capacity:** 18 kg base + 4 kg per Horsemanship tier up to 30 kg; a horse saddlebag adds 25 kg **only while mounted/near horse**.
- **Encumbrance:** above 100% → jog only, no sprint, stamina regen −40%; above 130% → walk only. The UI shows a pack weight, not a bar with a hidden penalty.
- **Stacking:** consumables 12/stack, trade goods 40/stack, documents never stack (each is an object with a reader view).
- **Item data:** `DA_ItemDefinition` — id, display name (localised key), mass_kg, category, condition_max, value_coin, model_ref, icon, tags[], use_action, decay (for perishables), historical_note (codex link).

## 2. Item categories and real content

| Category | Examples | Count |
|---|---|---|
| Weapons | sayf, sabre, dagger, spear, mace, axe, bow, crossbow, lance | 11 classes, 31 variants |
| Armour | padded coat, mail shirt, hauberk, coat-of-plates, helm types (3), shield types (3) | 9 sets, 22 pieces |
| Clothing | thawb, sirwāl, jubbah, burnous, Frankish tunic, cloak, shoes/boots | 24 |
| Consumables | water skin (3 sizes), bread, dates, dried meat, bandage, splint, poppy tincture, wound salve, lantern oil, arrow bundle | 14 |
| Tools | lantern, flint, chisel, rope (10 m), whetstone, sewing kit, coin purse | 8 |
| Documents | deeds, ledgers, letters, maps, manifests, a Roman inscription rubbing | 60 |
| Trade goods | salt, grain, indigo, olive oil, wool, soap, copper | 9 |
| Quest objects | (each is unique, non-droppable, non-sellable) | ~18 |
| Horse gear | saddle, saddlebag, bridle, blanket | 6 |

**Deliberate omissions:** no gems with stats, no "legendary" anything, no item that raises a skill, no item that changes the ending.

## 3. Condition and repair

- Weapons: `Condition 0–100`, −0.4 per hit landed, −0.9 per block of a heavy. Below 30 → damage −20% and a visible notch. Repair at a workshop (Q11 or any fortress smith), cost scales with class, takes 1–4 in-game hours.
- Armour: `Integrity 0–100` as in doc 08 §4. Repair needs a specialist and coin; mail repair takes longer than padded.
- **No item is permanently destroyed** except in scripted story events; the game does not delete a player's gear as a punishment.
- Consumables decay: bread 3 days, dates 12, meat 2 (salted 8), water never. Decay is shown on the item card and never silently.

## 4. Economy

- Currency: **dirham** (silver) and **dīnār** (gold), 1 dīnār ≈ 12 dirham in this design's simplified economy (period exchange rates varied; the codex says so).
- Sources: quest rewards, sale of goods, wages for services (medical work pays poorly and reliably — thematically deliberate), loot from the dead (always a moral cost in Regard if witnessed).
- Sinks: repair, food/water, lodging, horse feed and stabling, bribes, information, ransom contributions (M14), clothing for disguise.
- **Prices are not level-scaled**; they are region- and posture-scaled. A water skin costs more in the desert caravanserai in a dry month. The player learns the map economically.

## 5. Progression: behavioural skills

Seven skills, each 0–10, each with an explicit, logged gain rule. **No XP pool, no points to spend.**

| Skill | Gains from | Each tier grants |
|---|---|---|
| **Swordsmanship** | landing hits in real fights, surviving a group fight | +2% attack speed, +1 parry window frame, new chain at 4/7/10 |
| **Defense** | successful blocks, parries, disengagements | block stamina cost −4%, parry riposte window +0.06 s |
| **Archery** | arrows that hit a living target at 15 m+ | draw time −3%, sway −5%, 2 arrow types at 6 |
| **Stealth** | undetected approaches, takedowns, evading a search | visibility −3%, noise −4%, faster crouch |
| **Horsemanship** | distance ridden, jumps, mounted fights | horse stamina −3% cost, calmer at 6, mounted attack at 4 |
| **Exploration** | discoveries, viewpoints, mapping | climb stamina −5%, a "route memory" (see below) |
| **Negotiation** | successful non-violent resolutions | one extra dialogue option per conversation at 3/6/9 |

**Anti-grind rules:** gains are **diminishing per day** (a cap of ~30 "gain events" per skill per in-game day) so that farming a training dummy is worthless. Combat skill gains only from *hostile* fights, and only when the player's life was at risk (enemy group threat > 0).

**Route memory** (Exploration 6+): previously travelled roads show a subtle worn-path highlight in the world map and the player automatically knows the next water source on that route — a quality-of-life reward that is *knowledge*, not power.

## 6. What the player cannot become

- No stat that increases max health beyond the base (health is fixed at 100 with wound states).
- No skill that makes armour weightless, no ability to parry arrows, no "assassin's" one-button kill from the front.
- No skill gates the main story. Skills gate *solutions* (a stealth route, a negotiation line), never progression.

## 7. UI contract for this system (detail in doc 15)

- Inventory is a **two-panel physical layout**: a pack on the left, the character's equipment silhouette on the right; weights in a "qīrāṭ"-styled hand-written column.
- The skill page is a **journal of evidence**: "Swordsmanship — 4 — *You have survived eleven fights. Three were in the dark.*" with a list of the last 5 gain events.
- Comparison on hover: only mass, condition, reach, and the weapon's one weakness. No DPS number ever.

## 8. Data and QA

- `DT_Items` (61 rows), `DT_Recipes` (none — no crafting system; repair only), `DT_Prices` (region × posture modifiers), `DT_SkillGainRules` (data-driven so tuning does not need code).
- **QA gates:** T-801 every item is obtainable and sellable where intended (automated reachability scan); T-802 no negative-weight or infinite-money exploit in the 12 scripted trade loops; T-803 skill gains fire from the intended actions only (event-driven test, no accidental gains from friendly NPCs); T-804 decay never deletes a quest item; T-805 encumbrance thresholds match the movement spec exactly.
