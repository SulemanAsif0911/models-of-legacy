# 05 — MISSION DESIGN DOCUMENT
### THE AGE OF THE EAGLE

16 main missions (fully packetised below for the six most complex; beat-level for the rest) and 32 side quests, each a story with a turn.

---

## 1. Mission packet template

Every mission is specified with these fields in the project's `DT_Missions` data table:

```
Id, Act, Title, LocationAnchors[], TimeOfDayWindow, GateWindow,
Objective_Primary{text, fail conditions, soft-fail?},
Objectives_Secondary[3],
Characters[], DialogueBeats[],
SystemsIntroduced[], SystemsUsed[],
ExplorationHooks[], Documents[],
EnemyGroups[{archetype, count, behaviour, avoidable?}],
Consequences[{axis, delta, reason}],
FactionPostureDelta{},
Replay/Post-mission world changes[],
DesignerNotes, RiskFlags[], AcceptanceTests[]
```

**Hard mission rules**
1. Every mission has at least one **avoidable** enemy group and at least one **non-combat** solution to its primary objective, unless the mission is explicitly a battle field (M12 only).
2. No mission fails the player for *time* without an in-fiction warning (bell, gate, fatigue line).
3. Soft-fail is preferred: the world absorbs the failure (a contact dies, a gate is shut, a price rises) instead of a reload screen.
4. Each mission teaches or exercises **exactly one** new system, and reuses at least two already-taught ones.
5. Missions must be completable with the *minimum* kit: one blade, one cloth layer, no horse.

---

## 2. Main mission index

| # | Title | Act | New system taught | Signature space |
|---|---|---|---|---|
| M1 | A Small Ledger | I | Interaction, documents, time pressure | Market → customs → gate |
| M2 | The Physician's Round | I | Triage, medical inventory, regard | Hospice + rooftops |
| M3 | What the Wall Remembers | I | Crouch/squeeze, lantern, underground | Cistern + tunnels |
| M4 | The Man Who Would Not Be Heard | I | Dialogue stances, faction access | Court + archive |
| M5 | The Road to Bayt Samīn | I | Horse travel, weather under pressure | Terraced village |
| M6 | The Second Column | II | Desert traversal, water, escort | Caravanserai → post → ruin |
| M7 | A Debt in Salt | II | Negotiation, non-lethal, night camp | Salt route |
| M8 | The Watchtower | II | Climbing, exposure, signal fire | Mountain pass |
| M9 | The Interpreter | II | Disguise, language gating | Coastal town |
| M10 | The Grain and the Grave | II | Evidence inventory, confrontation | Desert fort |
| M11 | The Mustering | III | Mass triage, camp navigation | Camp |
| M12 | The Horns | III | Battle-as-environment | Ḥaṭṭīn slopes |
| M13 | The Road to the Walls | III | Escort under weather, crowd panic | Coastal road |
| M14 | Terms | III | Timed moral allocation | Jerusalem |
| M15 | The Gate That Was Not Watched | III | Full-toolkit convergence | Walls/tunnels/rooftops |
| M16 | The Age of the Eagle | III | — (walk) | Dawn gate |

---

## 3. Full packets — the six most complex missions

### M3 — "What the Wall Remembers"
- **Objective:** Find Samīr ✦ inside the Old Pool cistern complex before the night watch seals the grate (in-game deadline: 21:00, warned at 19:00 by a bell and an NPC).
- **Secondary:** (a) retrieve the Roman inscription fragment, (b) map the tunnel junction, (c) leave the cistern without being seen by the watch (optional — being seen costs Standing, not the mission).
- **Characters:** Umm Ilyās ✦ (quest giver, at the workshop mouth), Samīr ✦ (found injured at the junction, needs a splint — teaches the medical animation set), a watch sergeant (patrol, not an enemy until the player is seen twice).
- **Dialogue beats:** Umm Ilyās's contract grievance; Samīr's terrified half-truth about why he was down there (he was stealing lime to sell); the player can *keep* or *return* that secret.
- **Systems introduced:** crouch/squeeze traversal, lantern light source in a dynamically shadowed interior, underground stealth with echo-based noise amplification, splint medical action.
- **Exploration hooks:** three sealed side-chambers; one opens with the mason's chisel; one contains the inscription; one contains the bones of a previous century's dead (no combat — an atmosphere beat with a codex entry on the city's layered stratigraphy).
- **Enemies:** 3 scavengers (non-factional, will flee at 50% health), 2 dogs. None required.
- **Consequences:** Standing −4 if seen by the watch; Regard +8 (eastern lane) if Samīr returns alive; **flag `TunnelMapped`** — determines M15's primary route.
- **Risk flags:** interior lighting performance; water shader in a Nanite-lit space.
- **Acceptance:** mission completable in 8–14 min; `TunnelMapped` provably set/unset; watch-seen path produces the correct Standing delta; no soft-lock if the player enters the cistern before speaking to Umm Ilyās.

### M5 — "The Road to Bayt Samīn"
- **Objective:** Reach Bayt Samīn ✦ with the medicine before the third death (in-game 36 hours; the horse/mule choice and route choice determine arrival time).
- **Secondary:** (a) keep the medicine dry through a dust-haze front, (b) treat at least one child, (c) discover the headman's concealment before confronting him.
- **Characters:** Abū Sulaymān ✦ (arrives separately, dies), Umm Salma ✦ (the actual authority), Ḥasan ✦ (carries the kit, argues for speed).
- **Dialogue beats:** the headman's justification (quarantine would starve the village); Umm Salma's offer (she will tell the truth if Karim will treat her grandson first); Abū Sulaymān's last practical instruction.
- **Systems:** horse travel under time pressure, weather affecting visibility and horse fatigue, triage at a village scale, the **truth/order/mercy triad** (any two, never three).
- **Exploration hooks:** the terraced grove's hidden spring; a Roman milestone on the wadi road (codex); an abandoned guard post with a Frankish deserter hiding in it (optional encounter, leads to a side quest).
- **Enemies:** none human. Hostile dogs; a panicked crowd as a *physical obstacle* in the village square.
- **Consequences:** F5 Regard; `AbuSulaymanDead` (always true — this is not a saveable death); the ledger clue; if the player forced quarantine, `VillageHostile` set (affects M6's caravan help and one side quest).
- **Designer note:** the death is not a failure state. The mission succeeds *and* the master dies. That is the point of Act I.

### M6 — "The Second Column"
- **Objective:** Trace the missing grain shipments to their destination (caravanserai → customs post → ruin depot).
- **Secondary:** (a) escort two families safely, (b) find the missing pack animal (it has been stolen by a boy, not bandits), (c) pass the customs post without a bribe *or* with one (both valid, different costs).
- **Characters:** Rāshid ✦, Dāwūd ✦, the customs clerk ✦, the boy ✦, Sitt Ruqayya ✦ if alive (provides the eastern-lane rumour that shortcuts the search).
- **Systems:** desert traversal, water management, caravan escort AI, night travel, scoutable ambush.
- **Exploration hooks:** a Nabataean-adjacent rock-cut cistern (fiction-labelled), a Bedouin herding camp (guide available if Regard is high), a dead caravan with a readable manifest.
- **Enemies:** 6 bandits, fully avoidable if the ridge is scouted first; 2 mounted scouts if the player travels at night on the main road.
- **Consequences:** F4 Credit; `CaravanRoute` unlock; the grain trail; Dāwūd's respect (needed for his M10 disclosure).
- **Acceptance:** avoidable-ambush path verified; water system drains correctly at gallop vs. walk; escort families survive if the player does nothing aggressive; both customs solutions produce distinct log lines.

### M10 — "The Grain and the Grave"
- **Objective:** Obtain proof of the grain fraud and confront the man responsible.
- **Secondary:** (a) free the Frankish prisoner (he knows the depot schedule), (b) recover the depot ledger, (c) keep the garrison from burning the evidence (a 90-second window if combat starts).
- **Characters:** Rāshid ✦, Dāwūd ✦, Ibn Ḥabīb ✦ (via letter), the prisoner ✦.
- **Systems:** evidence inventory (items that are *arguments*), the no-combat central confrontation, night infiltration of a fort.
- **Exploration hooks:** the fort's well (poisoned? — no, merely fouled, a deliberate anti-cliché), a grave with a name that matches a manifest entry.
- **Enemies:** 12-man garrison; full combat is a legitimate but costly path (F1 Reliability drops if the player is seen killing Ayyubid soldiers).
- **Consequences:** the three-branch fork (Expose / Protect / Use) with the table in doc 04 §5; `RashidState ∈ {Jailed, Indebted, Leveraged}`; unlocking Q-22+.
- **Design note:** there is no "correct" branch. The game's systems make *Protect* cost the player access and *Expose* cost a village its food.

### M12 — "The Horns"
- **Objective:** Keep three named men alive and deliver a message to the Frankish rear.
- **Secondary:** (a) recover a wounded Frankish knight, (b) find Nāsir ✦ if he has fled, (c) do not lose the medical kit.
- **Characters:** the three men (Ayyubid *fāris* ✦, Frankish sergeant ✦, Ḥasan ✦), Nāsir ✦, Emir Sharaf al-Dīn ✦ at distance.
- **Systems:** smoke/heat visibility, scripted fatigue, mass triage, battle-as-environment (artillery-like ambient hazards, cavalry sweeps that are *not* fightable).
- **Exploration hooks:** the two hills' saddle; a cistern; a ruined chapel used as an aid station.
- **Enemies:** stragglers and panicked cavalry — threat is environmental. A single scripted cavalry charge is a *set-piece hazard*, not a boss.
- **Consequences:** `HasanAlive`, `KnightSaved` (→ M14 testimony), F3 Trust, F1 Reliability.
- **Historical note:** the battle's outcome is fixed. The mission design explicitly forbids the player affecting it. All QA must verify that no player action can change the field state.

### M14 — "Terms"
- **Objective:** Complete the ransom list: ten places, fourteen candidates, in the time available.
- **Secondary:** (a) find Mariam ✦, (b) find Yolande's patients, (c) confront Rāshid if free.
- **Systems:** timed allocation under dialogue, document reading at speed, faction access (who will even speak to Karim).
- **Exploration hooks:** the rooftop of Karim's childhood home (a single, quiet interactive beat); the hospice's back room; the church archive.
- **Enemies:** none. Violence here is a failure that the game allows and then lives with.
- **Consequences:** the list itself is stored as a persistent data asset read by the epilogue; each name has an epilogue line.
- **Acceptance:** every one of the 14 candidates produces the correct epilogue line in all three ending variants (42 assertions); the timer is pausable by accessibility setting.

---

## 4. Side quests (32)

Each entry: **Q## — Title** · giver · place · the turn · system value · machine-checkable outcome.

**Act I (Jerusalem & hinterland)**
1. **Q01 The Dyer's Debt** — Mariam's neighbour · dyer's lane · the debt is owed to a man who is owed a favour by the *qāḍī* · introduces credit · outcome: lane regard ±.
2. **Q02 Water at the Third Hour** — water carrier · public well · the well's rope has been cut; the culprit is a boy paid by a rival carrier · outcome: well schedule changes.
3. **Q03 The Cartographer's Error** — a Frankish clerk · customs house · a map has a street that does not exist; the error hides a demolished house · outcome: codex map entry + a hidden courtyard.
4. **Q04 A Name on the Wall** — an old woman · city wall · she wants her son's name scratched off a conscription list; it is the wrong name · outcome: faction access.
5. **Q05 The Leper's Ledger** — Sister Yolande · hospice · the hospice's accounts are short; the thief is giving the money away · outcome: F3 Trust vs F5 Regard trade-off.
6. **Q06 The Sealed Column** — Rāshid · market · only available if M1's seal was broken · blackmail, with a decent way out · outcome: `Blackmail` flag, unlocks Q07's shortcut.
7. **Q07 The Salt Road Widow** — Sitt Ruqayya · eastern lane · her late husband's partner wants the business; she wants her name on the contract · outcome: F4 Credit, women's network intel.
8. **Q08 The Boy Who Counted Crows** — Nāsir ✦ (pre-M8) · rooftops · he has seen a man place something under a bridge · outcome: foreshadows M8's cistern sabotage.
9. **Q09 A Bell for the Blind Man** — a muezzin and a bell-ringer · shared courtyard · two communities' call to prayer at the same hour · outcome: F5 Regard ×2 locales; the resolution is a schedule, not a winner.
10. **Q10 The Mason's Contract** — Umm Ilyās ✦ · workshop · the city owes her money; the clerk who can release it wants a favour first · outcome: wall repair becomes visible; changes M15's north wall state.
11. **Q11 The Pilgrim's Complaint** — Bertran ✦ (pre-M9) · gate · he has been robbed by the man escorting him · outcome: F3 Trust; introduces the coastal town.
12. **Q12 The Second Well** — village headman · Bayt Samīn ✦ · post-M5 · a well is brackish; the fix requires the quarantine decision to have gone well · outcome: village survives/doesn't in epilogue.

**Act II (road, desert, frontier, coast)**
13. **Q13 The Missing Caravan** — Rāshid · desert · the caravan is not lost; the driver sold the load and is hiding in a cave with his family · outcome: F4 Credit; a choice between justice and mercy with no clean answer.
14. **Q14 The Cistern Survey** — Dāwūd · frontier · map three cisterns; one is deliberately dry · outcome: intel for M8/M11.
15. **Q15 A Debt of Salt and Blood** — Bedouin elder · desert camp · a killing between two herding families; the player can find the truth (an accident) or accept the convenient lie · outcome: F5 Regard, guide access.
16. **Q16 The Ruin That Isn't** — a shepherd boy · desert ruin · the "ruin" is a occupied Byzantine-era farmstead with a family hiding from conscription · outcome: codex, a hidden route.
17. **Q17 The Officer's Boots** — a quartermaster's clerk · fort · small corruption, large consequence (boots for a patrol that will otherwise be barefoot in the pass) · outcome: F1 Reliability.
18. **Q18 The Interpreter's Fee** — Bertran · coastal town · he asks to be paid in a letter of passage, not coin · outcome: recruit informant / refuse.
19. **Q19 The Child in the Wall** — a Frankish widow · coastal town · her son is hiding from impressment inside a wall cavity · outcome: F3 Trust, a smuggling route.
20. **Q20 Salt in the Wound** — Ibn Ḥabīb's factor · salt route · a rival consortium is undercutting; the player can break it by rumour (cheap, cruel) or by route knowledge (slow, kind) · outcome: F4 Credit path divergence.
21. **Q21 The Watchtower's Dead** — post-M8 · tower · burying the garrison properly, with names; requires finding a list · outcome: codex, F1 Reliability, a memorial that appears in the epilogue.
22. **Q22 The Broker's Game** *(requires M10 "Use")* — Ibn Ḥabīb · anywhere · the player is invited into the secret-trading economy · outcome: `Leverage` counter (ending 3 requirement).
23. **Q23 The Cipher of the Second Column** *(requires M10 any)* — Rāshid or his replacement · caravanserai · decode the ledger's second column fully · outcome: unlocks M14's optimal list.
24. **Q24 Letting the Water Out** — Umm Ilyās · city · a cistern's sluice is failing; fixing it costs the workshop its contract money · outcome: affects M15 water route.

**Act III (campaign, siege, aftermath)**
25. **Q25 The Water Cart Argument** — a *saqā* · camp · three men, one cart, a commander's priority order · outcome: camp water state.
26. **Q26 The Boy Who Ran** — Nāsir ✦ (if alive) · camp · he has stolen a horse to follow the army · outcome: his M12/M15 fate.
27. **Q27 The Prisoner's Psalm** — the Frankish knight (if saved) · aid station · he wants to write to his wife; the player can read it or not · outcome: M14 testimony quality.
28. **Q28 The Map With No North** — a captured cartographer · camp · his map of the city's cisterns is wrong in one fatal place · outcome: M15 route safety.
29. **Q29 The Bell Ringer's Last Hour** — a bell-ringer · Jerusalem · he wants to ring once more before the terms · outcome: a cinematic moment the player can attend or miss.
30. **Q30 The Neighbour Who Stayed** — the dyer's lane · Jerusalem · a family refuses to leave; the player can carry their things, argue, or let them be · outcome: epilogue line.
31. **Q31 The Officer's Daughter** — the M15 antagonist · pre-M15 · she is missing; finding her is the only reliable path to talking him down · outcome: non-combat M15 resolution.
32. **Q32 Ten Names** — Qāḍī Ṭāhir · Jerusalem · the player is asked to justify the list to the court, on the record · outcome: the epilogue's framing scene; three different endings' openings.

## 5. Side quest interaction rules

- Side quests are **offered by people in their places at their hours**, not by icons. A quest unavailable now may be available at another time of day, which is why the schedule system matters.
- **Time-limited** side quests use in-fiction windows only (a caravan leaves at dawn), and the window is stated by the NPC in dialogue plus shown in the journal.
- **No quest chain longer than 3 steps.** Depth comes from consequence, not length.
- **Every side quest has one "look closer" affordance** that yields extra information.

## 6. Consequence propagation matrix (excerpt)

| Flag | Written by | Read by |
|---|---|---|
| `TunnelMapped` | M3 | M15 primary route, Q24 |
| `AbuSulaymanDead` | M5 | M10 dialogue, M14 lines, codex |
| `VillageHostile` | M5 | M6 caravan help, Q12, epilogue |
| `RashidState` | M10 | M12 ally, M14, M15, endings |
| `HasanAlive` | M12 | M15 gate scene, epilogue |
| `KnightSaved` | M12 | Q27, M14 testimony |
| `Leverage` (int) | Q22, M10-Use | Ending 3 gate |
| `RansomList[10]` | M14 | 42 epilogue assertions |
| `OfficerDaughterFound` | Q31 | M15 non-combat resolution |
| `NorthWallRepaired` | Q10 | M15 traversal options |
