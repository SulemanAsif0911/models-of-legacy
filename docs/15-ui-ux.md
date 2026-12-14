# 15 — UI / UX SPECIFICATION
### THE AGE OF THE EAGLE

**Thesis:** the interface is an object in the world's material culture — ink, paper, brass, wool — and it disappears when the player is just living in the city.

---

## 1. HUD states

| State | Visible | Trigger |
|---|---|---|
| **Explore (default)** | nothing but a thin compass ribbon at the top (fades to 20% after 8 s of no input) | default |
| **Travel** | compass + destination pin on the world horizon (no arrow on the ground) | quest tracked |
| **Combat** | health (a wound-silhouette, not a bar), stamina arc, weapon/off-hand icons, soft-target marker | any hostile engaged |
| **Interact** | one prompt, verb-first, bottom-centre | valid interactable in range |
| **Stealth** | detection "attention" arc per nearby guard, drawn only when the NPC is *looking* | crouched or in a restricted zone |
| **Dialogue** | speaker name, stance list (verbs), subtitle | conversation |
| **Injury/Penance** | wound state pips, winded exhale indicator | stamina < 25 or a wound state |

**Rules:** no minimap during exploration (the compass + landmarks are the navigation); the local map is a *held object* (M) that the character physically raises — the world keeps running, and the player can be surprised while reading it. Nothing in the HUD is a percentage.

## 2. Health presentation

Karim's health is a **body silhouette** with 5 zones (head, torso, arms, legs, overall) and 3 wound states per zone. No number. Wounds change animation and bleed over time; bandaging is a quick-slot action with a 2.2 s animation that can be interrupted.

## 3. Compass and navigation

- A **ribbon compass** at the top, with markers only for things the player *knows*: quest pins, discovered landmarks, the direction of the last conversation's "go north" instruction, and (if Exploration ≥ 3) the nearest water source.
- **No enemy markers, no loot markers, no collectible icons.** Ever.
- On horseback, the compass shows a small gait/endurance glyph integrated into the ribbon's centre (a horse-head motif), not a second HUD element.
- **Wayfinding by landmark:** the world's silhouettes do the work (doc 07 §7). The design commits to making navigation readable without markers; QA gate T-905 verifies 5 blind-navigation playtests from fixed start points using only in-world language.

## 4. The map (diegetic)

- A **hand-drawn vellum map** that fills in as the player discovers. Unvisited areas are *blank vellum*, not black fog — with a subtle paper texture and the mapmaker's marginal notes appearing as locations are found.
- Zoom levels: region → district → street. The city map shows the 12 quarters and the gate names in Arabic transliteration with Latin subtitle (option to switch primary script).
- **Fiction markers:** invented places are drawn in a different ink weight and are annotated "✦" with a marginal note. This is both an honesty device and a nice artefact.
- Fast travel is chosen from the map but resolved as a diegetic action (doc 06 §4): a caravan departure time, a relay post.
- Map cannot be opened while sprinting or in combat (it is an object, not an overlay) — except a *glimpse* gesture that shows the compass bearing of the tracked objective.

## 5. Menus

| Screen | Metaphor | Content |
|---|---|---|
| Journal | bound notebook | quests (with *why* not *what*), people met, codex (60 entries), the reputation page (last 12 reasons) |
| Inventory | pack + silhouette | as doc 14 §7 |
| Skills | margin notes | 7 skills, evidence-based descriptions |
| Map | vellum | as §4 |
| Codex | a scholar's commonplace book | places, people, terms, sources; **every entry marks attested vs. reconstructed** |
| Pause | a wooden board with brass pins | resume, options, accessibility, save/load, quit |

**No quest tracker with a checklist of 8 objectives.** A quest shows one line of intent and the last thing someone told you.

## 6. Typography and visual identity

- Body: a humanist serif with a slightly rough edge (an original typeface, not a period facsimile); Headings: a restrained uncial-adjacent face used sparingly.
- Palette: ink black (#1B1815), vellum (#E8DCC3), oxidised brass (#8C6A3F), dried blood (#6B2A22, used *only* for critical health), indigo (#2E3A57, used for map water and quest ink).
- **No glassmorphism, no neon, no drop-shadowed sans-serif, no hexagons, no scanlines.**
- Arabic text is set in a proper naskh with correct shaping and RTL layout, and is never used as decoration for English words.

## 7. Accessibility requirements (must ship, not "nice to have")

- Full input remap, with conflict detection; every hold action has a toggle alternative.
- Subtitles: size 3 levels, background 3 levels, speaker colour + name, direction cues, and a no-subtitle mode; all dialogue also available as text in the journal after it happens.
- Colour-blind safe: reputation, stealth and map markers use shape + text, never hue alone. Three tested palettes.
- Motion: camera shake 0–100%, motion blur off, FOV 70–110, head-bob off, screen-flash reduction.
- Difficulty presets alter *timing windows and damage*, never world simulation or narrative.
- **Timed sequences** (the M14 list, M5's clock) have an "extended time" option that doubles the window without changing outcomes.
- Text-to-speech for all codex and journal text (system voice — no audio production needed for this stage).
- Screen-reader-friendly menu structure via UE's accessibility API, verified per screen.

## 8. Onboarding UX

No tutorial overlay. Teaching happens through:
1. **Contextual prompts** that appear where the action is needed, once, then never again unless requested.
2. **A training journal page** that fills with one-line explanations the first time a mechanic is used ("You parried. A parry opens a brief window — the enemy's guard is down.").
3. **Failure that instructs**: losing the first alley fight gives an authored but non-punitive beat where Dāwūd explains foot position.

## 9. Feedback and juice (restrained)

- Pickup: a 0.2 s item card at the screen edge, no sound produced (hook only).
- Quest update: the journal icon in the corner flickers once (a brass glint), no banner.
- Reputation change: nothing in the moment; it appears in the journal's reason list, because a number floating up would break the fiction.
- Damage: directional arc + a brief desaturation at low health (no red vignette).
- Weather change: the world does the talking.

## 10. QA gates

- T-901: every screen renders correctly at 16:9 / 21:9 / 4:3 and at 720p–4K.
- T-902: full game completable with keyboard+mouse, gamepad, and with all hold-actions toggled.
- T-903: subtitles never exceed 2 lines / 42 chars per line at default size; no truncation in 3 languages (ar/en/fr layout test).
- T-904: no HUD element overlaps in any of the 7 states (automated layout assertion at 4 resolutions).
- T-905: 5/5 blind-navigation testers reach a landmark from a fixed start with markers disabled.
- T-906: colour-blind palettes measured for contrast ≥ 4.5:1 on all critical text.
- T-907: every codex entry carries an attested/reconstructed flag (data validation, 60/60).
