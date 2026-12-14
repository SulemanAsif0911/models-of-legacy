# 04 — FACTIONS AND REPUTATION
### THE AGE OF THE EAGLE

No faction is good or evil. Every faction has an interest, a way of applying pressure, and a reason a reasonable person would join it. The reputation model rewards **consistency** and **legibility**, not virtue.

---

## 1. The six factions

### F1 — Ayyubid Field Command ✦ *(represented in-fiction by Emir Sharaf al-Dīn ✦)*
- **Identity:** the mobilising military apparatus of Ṣalāḥ al-Dīn's coalition — Kurdish, Turkish, Arab, and Bedouin contingents under a single field command. In-game it is a *staff*, not a nation.
- **Interest:** readiness. Water, fodder, pay, and above all *information about the frontier*.
- **Resources:** cavalry patrols, a supply depot network, the field *ṭabīb* service, safe passage on military roads.
- **Territory:** the desert edge, the frontier passes, the mustering camps.
- **Hates:** desertion of posts, sabotage of cisterns, and *rumours* — they treat unverified information as a weapon.
- **Player attitude vector:** *Reliability*. Gains from delivering true reports, keeping appointments, treating their wounded. Loses from disappearing mid-task and from being seen with Frankish officials.

### F2 — The City (Jerusalem's civic administration ✦, under Frankish royal authority)
- **Identity:** the *qāḍī*'s court, the customs house, the market guilds, the *shurṭa*, the mixed population that must live together. Not "the Crusader faction" — that is F3.
- **Interest:** continuity. The city wants to be governed, fed, and not burned.
- **Resources:** legal authority, market access, gate policy, permits, the watch.
- **Tolerance:** this faction's attitude is expressed as **how much friction** the player meets inside the walls — permits granted, watch attention, prices, whether the gate opens at dusk.
- **Player attitude vector:** *Standing*. Gains from resolving disputes without violence and from keeping the peace. Loses from brawls in the market, from being associated with any massacre plot, and from publicly humiliating the court.

### F3 — The Latin Military Orders and Households ✦
- **Identity:** the armed Latin presence — household knights, sergeants, and the religious military orders, represented in-game by fictional officers and by unnamed members to avoid misrepresenting the real orders' internal affairs.
- **Interest:** security of the coastal corridor and of their own estates.
- **Resources:** fortifications, horses, crossbows, letters of safe conduct.
- **Player attitude vector:** *Trust*. Starts at zero and is hard to gain; a Frankish-speaking, calmly behaved Karim gains it while an armed one does not. Loses on any assault on their property, gains on returning their wounded.

### F4 — Merchant Consortium (**Ibn Ḥabīb ✦**)
- **Identity:** the long-distance trade network — spices, salt, grain, textiles, credit. Cannot fight; can make anyone unable to buy anything.
- **Interest:** predictability of prices and the ability to move goods.
- **Resources:** credit, caravans, warehouse access, *rumour* (the best in the game), fast travel.
- **Player attitude vector:** *Credit*. Gains from honoured bargains, recovered cargos, and discretion. Loses from unpaid debts, broken contracts, and from public scandals.
- **Design intent:** the faction that makes the player wealthy enough to solve problems without violence, and the one that makes violence expensive.

### F5 — Local Communities (villages, quarters, Bedouin groups) ✦ + historical-adjacent
- **Identity:** the people who actually live where the war happens: farmers, dyers, masons, water carriers, Bedouin herders, the inhabitants of Karim's own lane. Represented by many small local groups, **not one faction** — each village/quarter has its own standing.
- **Interest:** water, harvest, safety of their young men, and not being conscripted.
- **Resources:** local knowledge, hiding places, food, guides, the truth about who did what.
- **Player attitude vector:** *Regard*, tracked per locality, aggregated loosely for stats.
- **Rule:** these are never a faceless mob and never a quest dispenser. Disrespecting them closes the game's best information channels.

### F6 — Independent Travellers & Outlaws
- **Identity:** caravan guards, pilgrims, deserters, bandits, refugees, and men like Dāwūd.
- **Interest:** survival and passage.
- **Resources:** shortcuts, contraband, deniable violence.
- **Player attitude vector:** *Fear / Regard* (two values). A player who is feared gets robbery attempts and silence; one who is regarded gets warnings. Both are viable playstyles.

---

## 2. Reputation model

**Not a single number.** Five axes, each −100…+100, plus per-locality regard values:

| Axis | Owned by | Read by |
|---|---|---|
| Reliability | F1 | mission availability, patrol behaviour |
| Standing | F2 | gate policy, prices, watch attention, permits |
| Trust | F3 | safe conduct, access to their towns |
| Credit | F4 | prices, credit limits, fast travel, caravans |
| Regard (per locality) | F5 | rumour quality, hiding, guides, witnesses |

**Rules**
1. **Every change emits a reason string.** `+6 Standing — "settled the dyer's dispute without the watch"`. The UI can always show a *why* list (max 12 recent), never just a bar.
2. **Actions decay to neutral very slowly** (0.25 points/day) — grudges are not forgotten in a week.
3. **Cross-faction spill:** helping F1 in a way that harms F2 costs F2 twice as much as it gains F1. The game tells the player *before* the action via a pre-commit hint when the cost is severe (an accessibility affordance, not a morality label).
4. **Thresholds are qualitative:** Hostile / Cold / Neutral / Warm / Allied, with the *threshold effects* listed per faction. No percentage displayed.
5. **No "reputation reset" items.** Recovery is by consistent behaviour.
6. **Reputation cannot buy the endings.** It gates *access* and *tone*, never the final choice.

## 3. Faction posture (world-level state, not player-level)

Each faction has a global **posture** that changes on a story/mission cadence: `Mobilising / Watchful / Settled / Fracturing`. Posture changes:
- which NPC archetypes spawn on roads (patrols vs. deserters),
- market stock and prices,
- gate hours and search intensity,
- which side quests are offered (posture-time-locked content).

Posture is driven by the main-story clock plus a small number of player actions with *faction-level* weight (e.g. exposing the grain fraud raises F2 posture to *Watchful* and F1 to *Mobilising*).

## 4. Faction interaction surfaces

| Surface | F1 | F2 | F3 | F4 | F5 | F6 |
|---|---|---|---|---|---|---|
| Gives missions | yes | yes | yes | yes | yes | yes |
| Sells goods | limited | yes | limited | yes | yes | contraband |
| Grants safe passage | military roads | city gates | coastal towns | caravan routes | villages | shortcuts |
| Reacts to stealth | patrols | watch | guards | hired men | witnesses | ambush |
| Provides intel | reports | court gossip | letters | rumour network | local truth | warnings |
| Can be betrayed | yes (desertion) | yes (crime) | yes (assault) | yes (fraud) | yes (harm) | yes (murder) |

## 5. Consequences table (examples that must be true in implementation)

| Player action | F1 | F2 | F3 | F4 | F5 |
|---|---|---|---|---|---|
| Tell the truth at court (M4) | 0 | +8 | −4 | 0 | +6 (eastern lane) |
| Help the widow off-record | 0 | −2 | 0 | 0 | +10 |
| Expose Rāshid (M10) | +6 | +4 | 0 | −8 | −12 (his village) |
| Protect Rāshid (M10) | −6 | −4 | 0 | +4 | +12 (his village) |
| Use the evidence (M10) | +2 | +2 | 0 | +6 | −4 |
| Return F3 wounded (M12) | 0 | 0 | +10 | 0 | +4 |
| Kill surrendered men | −14 | −8 | −10 | 0 | −10 |

*(These are design targets; doc 19's QA plan includes a table-driven test that the numbers actually fire from the intended actions.)*

## 6. Presentation rules

- Faction markers are **not** floating icons over heads. Identity is read from dress, dialect of the spoken line (future audio), posture, and the *place*. A HUD tag appears only after the player has been introduced to a faction, and only on direct interaction.
- The reputation screen is a **journal page**, handwritten register style: "What they say about you" with the last twelve reasons. It is deliberately not a dashboard.
- Civilian communities have no faction banner at all. Their regard shows only in behaviour (a woman warns you about a patrol; a boy spits).
