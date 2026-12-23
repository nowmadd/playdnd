# Rules reference

This lists every fifth-edition (2024) rule the app implements for character creation, where it lives in the code, and what is simplified or missing.

**Sources.**

- **SRD 5.2** (free, CC-BY-4.0): the full text is saved in [`docs/srd/`](srd/), one file per chapter. It is the reference for every rule it covers, and its text may be reused with the credit line at the top of each file.
- **Player's Handbook-only options** (12 backgrounds, Aasimar, 6 Origin feats, 52 spells, the other subclasses) are written from general knowledge as short summaries in our own words. They have not been checked against the book.
- **Checked against the SRD 5.2:**
  - The 4 SRD backgrounds and 9 SRD species.
  - The 4 SRD Origin feats.
  - Every class's hit die, saves, skills, proficiencies and starting equipment.
  - All weapons and armor.
  - All 339 SRD spells: level, school, class lists, Concentration, Ritual.
  - The class tables for levels 1 to 20.
- **Fixed after the check:**
  - 13 spell class lists, Enthrall's Concentration, Conjure Elemental and Weird's components, Tsunami's duration and Plant Growth's casting time.
  - Added the missing Planar Ally.
  - An untrained Shield no longer adds AC.

Mistakes are fixed in the data files, not in this document.

**Where things live.**

| What | File |
| --- | --- |
| Classes, features, spellcasting counts | `src/lib/rules/classes.ts` |
| Fighting Styles, Divine/Primal Orders, Invocations | `src/lib/rules/classOptions.ts` |
| Species and traits | `src/lib/rules/species.ts` |
| Backgrounds and Origin feats | `src/lib/rules/backgrounds.ts` |
| Skills, languages, tools | `src/lib/rules/abilities.ts` |
| Spells (all 391, levels 0 to 9) | `src/lib/rules/spells.ts`, `spells-higher.ts` |
| Full spell rules (text, material, trigger, higher-level effect), loaded when a spell is opened | `src/lib/rules/spellDetailsSrd.ts` (339, SRD text), `spellDetailsPhb.ts` (52, our own words, not checked against the book) |
| Weapons and mastery properties | `src/lib/rules/weapons.ts` |
| Armor and starting equipment | `src/lib/rules/equipment.ts` |
| Gear catalog, tools, mounts, services, scroll costs | `src/lib/rules/gear.ts` |
| Inventory: buying, selling, wearing, Attunement, ammunition, crafting | `src/lib/character/inventory.ts`, `items.ts` |
| Validation and sheet calculations | `src/lib/character/rules.ts` |
| Ability score methods | `src/lib/character/scores.ts` |
| Class tables, levels 1 to 20: features, spell slots, Pact Magic, class columns, XP, multiclassing | `src/lib/rules/progression.ts` |
| The 15 conditions, with machine-readable effects | `src/lib/rules/conditions.ts` |
| Full SRD 5.2 text by chapter | `docs/srd/` |
| Tests for every rule below | `src/lib/character/rules.test.ts`, `src/lib/rules/progression.test.ts` |

The same validation runs in the browser (wizard) and on the server (`saveCharacter`), so a character that breaks a rule can't be saved.

---

## 1. Creation steps

The wizard follows the 2024 order: **Class → Background → Species → Abilities → Skills & tools → Spells → Equipment → Details → Review**. You can only move forward once earlier steps have no errors. Changing an earlier choice clears later picks it made invalid. For example, switching class clears class skills, spells, Weapon Mastery and equipment; switching background removes skills it now grants for free.

Characters are level 1. Editing reopens on the first step with a problem, so characters saved before a rule existed are asked for the new choice.

## 2. Class

| Class | Hit die | Saves | Skills | Armor | Weapons | Tools | Level 1 picks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Barbarian | d12 | Str, Con | 2 | Light, Medium, Shields | Simple, Martial | none | Weapon Mastery 2 (melee only) |
| Bard | d8 | Dex, Cha | 3 (any) | Light | Simple | 3 Musical Instruments | 2 cantrips, 4 spells |
| Cleric | d8 | Wis, Cha | 2 | Light, Medium, Shields | Simple | none | Divine Order; 3 cantrips, 4 spells |
| Druid | d8 | Int, Wis | 2 | Light, Shields | Simple | Herbalism Kit | Primal Order; 2 cantrips, 4 spells |
| Fighter | d10 | Str, Con | 2 | All, Shields | Simple, Martial | none | Fighting Style; Weapon Mastery 3 |
| Monk | d8 | Str, Dex | 2 | none | Simple, Martial with Light | 1 Artisan's Tool or Instrument | none |
| Paladin | d10 | Wis, Cha | 2 | All, Shields | Simple, Martial | none | Weapon Mastery 2; 2 spells |
| Ranger | d10 | Str, Dex | 3 | Light, Medium, Shields | Simple, Martial | none | Weapon Mastery 2; 2 spells |
| Rogue | d8 | Dex, Int | 4 | Light | Simple, Martial with Finesse or Light | Thieves' Tools | Expertise 2; Weapon Mastery 2; 1 extra language |
| Sorcerer | d6 | Con, Cha | 2 | none | Simple | none | 4 cantrips, 2 spells |
| Warlock | d8 | Wis, Cha | 2 | Light | Simple | none | 1 Eldritch Invocation; 2 cantrips, 2 spells |
| Wizard | d6 | Int, Wis | 2 | none | Simple | none | 3 cantrips; 6 spells in spellbook, 4 prepared |

Rules enforced:

- Class skills: exactly the class's count, from the class's list (Bard: any skill), none that the background already grants, no duplicates.
- **Level 1 options** (`classOptions.ts`), one required where the class has it:
  - Fighting Style (Fighter): 10 styles.
  - Divine Order (Cleric):
    - Protector: Heavy armor and Martial weapons.
    - Thaumaturge: +1 cantrip, and Wis (minimum +1) added to Arcana and Religion.
  - Primal Order (Druid):
    - Warden: Medium armor and Martial weapons.
    - Magician: +1 cantrip, and Wis (minimum +1) added to Arcana and Nature.
  - Eldritch Invocation (Warlock): level 1 options only: Armor of Shadows, Eldritch Mind, and Pact of the Blade, Chain or Tome.
- **Weapon Mastery**: exactly the class's count of different weapons. You must be proficient with each, after Protector or Warden add Martial weapons. Barbarians can pick melee weapons only. Rogues pick from Simple weapons plus Martial weapons with Finesse or Light.
- **Expertise** (Rogue): 2 skills you are proficient in. Their Proficiency Bonus is doubled.
- Class languages are added automatically: Rogue gets Thieves' Cant, Druid gets Druidic.

## 3. Background

16 backgrounds. Each gives three abilities to raise, two skills, a tool and an Origin feat:

| Background | Abilities | Feat | Skills | Tool |
| --- | --- | --- | --- | --- |
| Acolyte | Int, Wis, Cha | Magic Initiate (Cleric) | Insight, Religion | Calligrapher's Supplies |
| Artisan | Str, Dex, Int | Crafter | Investigation, Persuasion | 1 Artisan's Tool (choice) |
| Charlatan | Dex, Con, Cha | Skilled | Deception, Sleight of Hand | Forgery Kit |
| Criminal | Dex, Con, Int | Alert | Sleight of Hand, Stealth | Thieves' Tools |
| Entertainer | Str, Dex, Cha | Musician | Acrobatics, Performance | 1 Musical Instrument (choice) |
| Farmer | Str, Con, Wis | Tough | Animal Handling, Nature | Carpenter's Tools |
| Guard | Str, Int, Wis | Alert | Athletics, Perception | 1 Gaming Set (choice) |
| Guide | Dex, Con, Wis | Magic Initiate (Druid) | Stealth, Survival | Cartographer's Tools |
| Hermit | Con, Wis, Cha | Healer | Medicine, Religion | Herbalism Kit |
| Merchant | Con, Int, Cha | Lucky | Animal Handling, Persuasion | Navigator's Tools |
| Noble | Str, Int, Cha | Skilled | History, Persuasion | 1 Gaming Set (choice) |
| Sage | Con, Int, Wis | Magic Initiate (Wizard) | Arcana, History | Calligrapher's Supplies |
| Sailor | Str, Dex, Wis | Tavern Brawler | Acrobatics, Perception | Navigator's Tools |
| Scribe | Dex, Int, Wis | Skilled | Investigation, Perception | Calligrapher's Supplies |
| Soldier | Str, Dex, Con | Savage Attacker | Athletics, Intimidation | 1 Gaming Set (choice) |
| Wayfarer | Dex, Wis, Cha | Lucky | Insight, Stealth | Thieves' Tools |

Ability bonus: **+2 to one and +1 to another** of the three, or **+1 to all three**. No score can go above **20**.

**Origin feats:** Alert, Crafter, Healer, Lucky, Magic Initiate, Musician, Savage Attacker, Skilled, Tavern Brawler, Tough.

- Magic Initiate can be taken more than once, with a different spell list each time.
- Other feats can't be taken twice.

## 4. Species

| Species | Size | Speed | Darkvision | Choice | Effects on the sheet |
| --- | --- | --- | --- | --- | --- |
| Aasimar | Medium or Small | 30 | 60 | none | Light Bearer (Light cantrip, Cha); Healing Hands |
| Dragonborn | Medium | 30 | 60 | Draconic Ancestry (10) | Breath Weapon (1d10, DC 8 + Con + PB, PB uses) |
| Dwarf | Medium | 30 | 120 | none | +1 HP per level; Stonecunning (PB uses) |
| Elf | Medium | 30 | 60 (Drow 120) | Lineage: Drow, High Elf, Wood Elf (Wood Elf speed 35) | Keen Senses: Insight, Perception or Survival; lineage spells |
| Gnome | Small | 30 | 60 | Lineage: Forest or Rock | Lineage spells |
| Goliath | Medium | 35 | none | Giant Ancestry (6) | Ancestry boon (PB uses) |
| Halfling | Small | 30 | none | none | Luck, Brave, Nimbleness (text) |
| Human | Medium or Small | 30 | none | none | Skillful: 1 skill; Versatile: 1 Origin feat; Heroic Inspiration |
| Orc | Medium | 30 | 120 | none | Adrenaline Rush; Relentless Endurance |
| Tiefling | Medium or Small | 30 | 60 | Legacy: Abyssal, Chthonic, Infernal | Legacy spells |

Rules enforced:

- The species option (lineage, ancestry, legacy) and the size are required where there is a choice.
- **Spellcasting ability for species spells:** Elf, Gnome and Tiefling choose Int, Wis or Cha. Aasimar always uses Cha. The sheet shows a save DC and attack bonus for each.
- **Human Versatile**: one extra Origin feat, which can't repeat the background's feat unless it's Magic Initiate with a different list. Taking Skilled adds 3 more skill or tool picks.
- Traits that unlock at level 3 or 5 are shown with their level and have no effect yet.

## 5. Ability scores

Three methods (`scores.ts`):

- **Standard Array**: 15, 14, 13, 12, 10, 8, each used once.
- **Point Buy**: 27 points. Scores 8 to 15. Costs: 8=0, 9=1, 10=2, 11=3, 12=4, 13=5, 14=7, 15=9.
- **Roll**: 4d6, drop the lowest, six times, then assign. Rolled values must be between 3 and 18.
- **Manual** (our addition, for characters from an existing campaign): type in the level 1 scores, 1 to 20 each, before background bonuses. The background bonus and the 20 cap still apply; later increases come from added levels.

Then the background bonus is added, capped at 20. Modifier = floor((score − 10) / 2).

## 6. Skills, tools and languages

- **Skills:** background (2, automatic) + class picks + species picks (Elf 1, Human 1) + **Skilled** picks (3 per Skilled feat, which can be skills or tools). No skill can be picked twice from different sources.
- **Tool choices** must be filled from the right kind (`TOOLS_BY_KIND`):
  - Background: "one kind of" Artisan's Tools, Musical Instrument or Gaming Set.
  - Class: Bard 3 instruments; Monk 1 Artisan's Tool or instrument.
  - Feats: Crafter 3 Artisan's Tools; Musician 3 instruments.
- **Languages:** Common + 2 standard languages of your choice. Rogues pick 1 more, which may be a rare language. Only Rogues can pick rare languages, and only one.
  - Standard: Common Sign Language, Draconic, Dwarvish, Elvish, Giant, Gnomish, Goblin, Halfling, Orc.
  - Rare: Abyssal, Celestial, Deep Speech, Infernal, Primordial, Sylvan, Undercommon.

## 7. Spells

All 389 spells from levels 0 to 9 are in the data. Each has level, school, class lists, casting time, range, components, duration, Concentration/Ritual flags and a short summary. `npm run seed:spells` copies them into MongoDB.

Level 1 rules enforced:

- Cantrips and prepared spells must come from the class's list and be the right level (0 or 1), with the exact counts in the class table above. Thaumaturge and Magician add 1 cantrip.
- **Wizard:** 6 level 1 spells in the spellbook, then 4 prepared from the spellbook.
- **Always prepared** (don't count toward the limit): Druid Speak with Animals, Ranger Hunter's Mark.
- **Magic Initiate:** 2 cantrips + 1 level 1 spell from the feat's list (Cleric, Druid or Wizard). Choose Int, Wis or Cha as the ability. Taken twice (Human Versatile), the lists must differ.
- **Pact of the Tome:** a Book of Shadows with 3 cantrips from any class's list, and 2 level 1 Ritual spells from any list.
- **Spell slots:** read from the class tables in `progression.ts`. At level 1, every caster except the Warlock has 2 level 1 slots. Warlocks get 1 Pact Magic slot, which returns on a Short Rest.
- **Spell save DC** = 8 + PB + ability modifier. **Spell attack** = PB + ability modifier.

## 8. Equipment

- Pick one **class option** (A, B, sometimes C; the last is always gold only) and the **background's option A or 50 GP**.
- The inventory and total gold go on the sheet.
- The wizard's shop and the Gear page use one catalog (`gear.ts`, from the SRD 5.2 Equipment chapter): weapons, armor, ammunition, adventuring gear, packs, focuses, tools, mounts, vehicles, barding and ships.

**On the Gear page during play** (`inventory.ts`):

- **Packs** come unpacked, and ammunition is counted one by one.
- **Wearing:** one suit of armor and one Shield at a time. AC follows what's worn. Don and doff times are shown.
- **Weight:** you carry Strength × 15 lb (× 30 for a Goliath) and drag twice that. Over what you can carry, Speed is 5 ft at most. 50 coins weigh a pound. Stored things don't count.
- **Buying and selling:** listed prices, Crafter's 20% off nonmagical items, half price when sold, full value for valuables.
- **Ammunition:** each shot uses one. Recovering gives back half of what was shot, rounded down.
- **Using things:** a Potion of Healing heals 2d4 + 2, a Healer's Kit has ten uses, and flasks and Rations are used up. Acid, Alchemist's Fire, Holy Water, Oil and Nets have rows on the Actions page (save DC 8 + Dex + PB).
- **Tools:** each shows its check with your bonus, its uses with DCs, and what it crafts.
- **Magic items:** +1 to +3 weapons and armor, bonuses to AC and saves while worn, and Attunement (three items, four for a level 13 Thief, never two copies). Without Attunement only the nonmagical part works.
- **Crafting:** the right tool and proficiency, half the price in materials, one day per 10 GP, shared by helpers. A Potion of Healing takes 1 day and 25 GP. Spell Scrolls follow the time and cost table.
- **Fast Crafting** (Crafter feat): one item after a Long Rest, gone at the next one. Its item list is from general knowledge and needs checking against the book.
- **Worn items:** one cloak, one pair of footwear, gloves or bracers, and one item of headwear at a time.
- **Ending Attunement:** dying ends it. A cursed item keeps it until the curse is broken. The 100 ft for 24 hours rule is shown, not enforced.
- **Armor penalties:** armor you aren't trained with marks Strength and Dexterity saves, skills, attacks and Initiative with Disadvantage and warns that you can't cast. Armor that hurts Stealth marks that skill.
- **Refitting** (optional rule): altering found armor or clothing costs 1d4 × 10% of its price.
- **Coins** can be entered as CP, SP, EP, GP or PP, and are kept as one total in GP.
- **Services:** lifestyle, inns, food, travel, hirelings and hired spellcasting are paid from your coins.

**Weapon properties on the attack rows:** Heavy below 13 (Strength for melee, Dexterity for ranged), Two-Handed with a Shield, Loading, Light's extra attack, and no ammunition left. Improvised weapons have their own row.

**Armor** (`equipment.ts`):

| Armor | Type | AC | Str | Stealth |
| --- | --- | --- | --- | --- |
| Padded | Light | 11 + Dex | | Disadvantage |
| Leather | Light | 11 + Dex | | |
| Studded Leather | Light | 12 + Dex | | |
| Hide | Medium | 12 + Dex (max 2) | | |
| Chain Shirt | Medium | 13 + Dex (max 2) | | |
| Scale Mail | Medium | 14 + Dex (max 2) | | Disadvantage |
| Breastplate | Medium | 14 + Dex (max 2) | | |
| Half Plate | Medium | 15 + Dex (max 2) | | Disadvantage |
| Ring Mail | Heavy | 14 | | Disadvantage |
| Chain Mail | Heavy | 16 | 13 | Disadvantage |
| Splint | Heavy | 17 | 15 | Disadvantage |
| Plate | Heavy | 18 | 15 | Disadvantage |
| Shield | Shield | +2 | | |

**AC calculation:**

- Wearing armor: the armor's AC as in the table.
- Not wearing armor:
  - Unarmored Defense: Barbarian 10 + Dex + Con, Shield allowed. Monk 10 + Dex + Wis, no Shield.
  - Otherwise 10 + Dex.
- Then add:
  - Shield: +2.
  - Defense Fighting Style: +1 while wearing armor.
- Warnings on the sheet:
  - Armor or Shield without training: Disadvantage on Str and Dex tests, and no spellcasting.
  - Stealth Disadvantage.
  - Heavy armor below its Strength score: Speed −10 ft.
  - Mage Armor known and no armor worn: shows the AC it would give (13 + Dex).

**Attacks:**

- One row per weapon in the gear, plus Unarmed Strike.
- Attack bonus = ability modifier + PB if proficient.
  - Finesse weapons use the better of Str and Dex. Other ranged weapons use Dex. Other melee weapons use Str.
- Damage = weapon die + the same modifier.
- Two-handed damage is shown for Versatile weapons.
- Weapons you chose for Weapon Mastery show their mastery property: Cleave, Graze, Nick, Push, Sap, Slow, Topple or Vex.

Modifiers by source:

| Source | Effect |
| --- | --- |
| Archery | +2 to attack with ranged weapons |
| Dueling | +2 damage with one-handed melee weapons (shown with a note) |
| Great Weapon Fighting, Two-Weapon Fighting, Thrown Weapon Fighting | Shown as notes |
| Unarmed Strike (base) | 1 + Str damage |
| Tavern Brawler | Unarmed Strike 1d4 + Str |
| Unarmed Fighting | Unarmed Strike 1d6 + Str (1d8 with empty hands) |
| Monk Martial Arts | Unarmed Strikes and Monk weapons use the better of Str/Dex; d6 die if it's larger than the weapon's |
| Savage Attacker | Note: roll damage twice, once per turn |

## 9. Sheet calculations

| Value | Formula |
| --- | --- |
| Proficiency Bonus | 2 + floor((level − 1) / 4) |
| Hit points (level 1) | Hit die maximum + Con. Then +1 per level for a Dwarf, +2 per level with Tough. Later levels use the fixed average (die / 2 + 1) |
| Initiative | Dex. Alert adds PB |
| Saving throws | Modifier, plus PB if the class is proficient |
| Skills | Modifier + PB if proficient + PB again with Expertise, plus Thaumaturge or Magician bonuses |
| Passive Perception | 10 + Perception |
| Speed and Darkvision | From the species or its option. Speed −10 for heavy armor without the Strength |

**Resources** shown on the sheet:

| Source | Resource |
| --- | --- |
| All classes | Hit Dice |
| Barbarian | Rage: 2, +2 damage |
| Bard | Bardic Inspiration: Cha uses, d6 |
| Fighter | Second Wind: 2, 1d10 + level |
| Monk | Martial Arts die: d6 |
| Paladin | Lay On Hands: 5 × level |
| Ranger | Favored Enemy: 2 free Hunter's Mark |
| Rogue | Sneak Attack: 1d6 |
| Sorcerer | Innate Sorcery: 2 |
| Wizard | Arcane Recovery |
| Aasimar | Healing Hands |
| Dragonborn | Breath Weapon |
| Dwarf | Stonecunning |
| Goliath | Ancestry boon |
| Human | Heroic Inspiration |
| Orc | Adrenaline Rush, Relentless Endurance |
| Lucky | Luck Points = PB |
| Musician | Encouraging Song |

---

## 10. Known gaps and simplifications

**Implemented since the first version of this list:**
- **Species spells:** cantrips and level 3/5 spells for Aasimar, Elf, Gnome and Tiefling lineages, with the level each unlocks.
- **Cantrip attacks:** an attack row for every damage cantrip from every source, with spell attack or save DC and dice that grow at levels 5, 11 and 17.
- **Defenses:**
  - Species resistances and save Advantages.
  - Barbarian rage defenses.
  - Eldritch Mind.
- **Level 1 invocations:**
  - Armor of Shadows: Mage Armor at will.
  - Pact of the Chain: Find Familiar.
  - Pact of the Blade: Charisma for pact weapon attacks.
- **Blind Fighting:** Blindsight 10 ft.
- **Spending starting gold:**
  - Anything in the catalog at its SRD price, plus anything else at an entered price.
  - The Crafter feat's 20% discount.
  - Bought armor sets AC and bought weapons get attack rows.

**Still simplified or missing:**

1. **Time isn't enforced.** Don and doff times, the Short Rest needed to attune, and crafting days are shown, but the app applies the change at once. On the wizard's preview the best armor you're trained with is assumed worn.
2. **Magic item charges and class requirements** go in the item's note. Vehicle and ship travel has no rules beyond the listed numbers.
3. **Rolled scores are trusted.** The app checks rolled values are between 3 and 18, but can't prove the dice were rolled honestly.
4. **Musician's song, Rock Gnome devices and Rage's other effects** are shown as text and resources; the player applies them.
5. **Pact of the Chain familiar forms** and **Pact of the Blade bonded magic weapons** aren't tracked.
6. **Multiclassing is switched off** (built, see 10b).
7. **Magic Initiate's spell swap on gaining a level** is described but not offered on the level-up page.
8. **Spell upcasting** works out numbers for 108 spells; spells whose higher-level text describes a threshold (such as a stronger target) show the text instead.

**Checked against the user's printed Player's Handbook (mechanics only, descriptions in our own words):**
- All 16 backgrounds, every species (fixes: Aasimar Celestial Revelation, Dragonborn breath dice by level and Draconic Flight at 5, Goliath Large Form at 5 and Powerful Build), Origin feats (Crafter tools limited to the Fast Crafting tools), Fighting Style feats.
- Every spell in the book is in the list, and all non-SRD spells were checked (fixes: Circle of Power isn't a Warlock spell, Blinding Smite isn't Concentration).
- All 42 General feats and all 12 Epic Boons (`src/lib/rules/levelFeats.ts`), each with its effect on the sheet (`src/lib/character/featEffects.ts`, tested in `feats.test.ts`).

## 10a. Play tracking (built)

The sheet tracks play state, saved per character in `play` (kept apart from the build, so editing a character doesn't reset it). Rules in `src/lib/character/play.ts`, tested in `play.test.ts`:

- **Damage:** Temporary HP are lost first. At 0 HP you're Unconscious (which brings Incapacitated and Prone). Massive Damage: if the damage left after reaching 0 equals or exceeds your HP maximum, you die.
- **Damage at 0 HP:** 1 Death Save failure, 2 on a Critical Hit; damage at least your HP maximum kills.
- **Healing:** capped at the maximum; any healing at 0 HP resets Death Saves.
- **Temporary HP** don't stack: a new value replaces the old one.
- **Death Saving Throws:** 10+ succeeds, a 1 is two failures, a 20 regains 1 HP. Three successes: Stable. Three failures: dead. "Revive at 1 HP" for Revivify-style magic.
- **Short Rest** (needs at least 1 HP): spend Hit Point Dice, each healing the roll + Con modifier (minimum 1). Short-rest uses and Pact Magic slots come back; Rage and Second Wind regain 1 use.
- **Long Rest** (needs at least 1 HP): all HP and Hit Dice, every slot and use, Exhaustion −1, Temporary HP end. Humans gain Heroic Inspiration (Resourceful).
- **Conditions** with their effects on the sheet: Speed 0, Disadvantage badges on checks and saves, automatic failure on Str and Dex saves, Advantage/Disadvantage on your attacks (opposites cancel), attacks against you, no actions, Resistance to all damage.
- **Everything that follows from a change** goes through `settle()`: dying or becoming Incapacitated ends Concentration, Wild Shape and Dodge; dying ends Attunement; waking from Unconscious leaves you Prone. Revival gives 1 Exhaustion level fewer.
- **Concentration:** one effect at a time. Damage asks for a Constitution save, DC 10 or half the damage, up to 30 (one per hit). A sleeping Long Rest ends it; an elf's Trance doesn't. A level 13 Ranger can't lose Hunter's Mark to damage.
- **Damage types:** pick one and the sheet's always-on Resistance applies. Resistance before Vulnerability, each once. Conditional defenses (Rage) are picked by hand.
- **Your turn:** action, Bonus Action, Reaction, one free object use and movement left. Initiative roll with Surprise (Disadvantage on ability checks counts too), Initiative score, cover (+2/+5 to AC and Dexterity saves), Hide (DC 15; hidden is Invisible), Dodge, readied spells.
- **Explore page** (`hazards.ts`): jumps, climbing, special speeds that follow Speed, travel pace (changes skills and passive scores by ±5), mounted and underwater combat, falling, burning, suffocation, food and water. Exhaustion from hunger or thirst stays until a full day's food or water.
- **Hit Point maximum** can be raised or lowered until a Long Rest; at 0 the character dies.
- **Rules page** (`src/lib/rules/glossary.ts`): searchable reference to the Rules Glossary and Playing the Game, in our own words. All of the above is tested in `glossary.test.ts`.
- **Exhaustion** 0–6: −2 per level applied to every D20 Test on the sheet (skills, saves, Initiative, attack rolls), −5 ft Speed per level, death at 6.
- **Spell slots and limited-use features** as checkboxes (or a counter for pools such as Lay On Hands), each with its reset.
- **Changing prepared spells** (`src/lib/character/prepare.ts`, tested in `prepare.test.ts`), per the Spell Preparation by Class table:
  - Cleric, Druid: after a Long Rest, any number, from the class list. Wizard: after a Long Rest, any number, from the spellbook only.
  - Paladin, Ranger: after a Long Rest, one spell. Bard, Sorcerer, Warlock: one spell when gaining a level.
  - The list size comes from the Prepared Spells column; spells must be of a level the character has slots for (Slot Level for Warlocks). Always-prepared spells (Hunter's Mark, Speak with Animals, subclass spells) don't count and can't be picked.
  - A Long Rest opens the chance (`play.prepare = "longRest"`). It closes when the list is saved or kept, or once the character is back in action (takes damage, spends a slot or use, takes a Short Rest). The server re-checks every rule and only saves while the chance is open.
  - Classes that change spells when gaining a level (Bard, Sorcerer, Warlock, Eldritch Knight, Arcane Trickster) swap one prepared spell on the level-up page itself. A cantrip swap there is offered to Bards, Clerics, Druids, Sorcerers, Warlocks, Eldritch Knights and Arcane Tricksters (not the Arcane Trickster's Mage Hand).
  - Wizard (2024 PHB): after a Long Rest, also replace one Wizard cantrip; from level 5, after a Short Rest, replace one prepared spell (Memorize Spell, `play.prepare = "shortRest"`).
  - Changed lists are saved in `current` on the character (kept apart from the level 1 build); editing a level 1 character's spells resets them.

## 10b. Leveling up (built for all 12 classes)

Rules from SRD 5.2 "Level Advancement", "Classes" and "Feats", and the user's 2024 Player's Handbook (class pages and all four subclasses of each class). Feature text is in our own words.

**Code:**
- `src/lib/character/advancement.ts`: stored choices, folded into the build.
- `levelUp.ts`: what each level asks for, and the checks.
- `classEffects.ts`: what each class and subclass feature does to the sheet.
- `restChoices.ts`: choices that change after a rest.
- Data: `src/lib/rules/classes/<class>.ts`, registered in `classFeatures.ts`, with `levelFeats.ts` and `progression.ts`.

**Tests:**
- `allClasses.test.ts` levels every class through every subclass 1 → 20, using the server's checks at each level.
- `levelUp.test.ts` covers the Wizard in depth.
- `characters.integration.test.ts` covers saving.

**Shared rules:**
- **Storage:** each level gained is one entry in `advancement` (entry 0 = level 2); `level` = 1 + entries. The level 1 build stays as created; editing it keeps the levels but can't change the class.
- **Hit Points:** each level adds the Hit Die roll (or the fixed value, half the die + 1) + Con modifier, minimum 1, + Dwarven Toughness / Tough / Draconic Resilience. A changed Con modifier applies to every level.
- **Proficiency Bonus, Hit Dice, spell slots, cantrip damage** follow the level automatically.
- **Class choices** (`ClassChoice`) are picked on the level-up page:
  - Kinds: skill, Expertise, weapon mastery, tool, language, option, spell.
  - Some come only with a subclass (maneuvers, Primal Companion).
  - Some can be replaced when gaining a level (Fighting Style for Fighters, Invocations, Metamagic, maneuvers, Blessed/Druidic Warrior cantrips, Mystic Arcanum).
  - Some need another pick first (`requires`): Blessed Warrior cantrips, and the Book of Shadows when Pact of the Tome is taken after level 1.
- **Subclass spells** are always prepared from the listed level and don't count against prepared spells. Spells picked through class choices are always prepared too, and their cantrips get attack rows.
- **Casting subclasses** (Eldritch Knight, Arcane Trickster) cast Wizard spells with Intelligence on the third-caster slot table; their prepared spells and cantrips swap when gaining a level.
- **Rest choices** (sheet, under Conditions, right after a rest):
  - Weapon Mastery: Barbarian and Fighter change one weapon after a Long Rest; Paladin, Ranger and Rogue change any.
  - After a Long Rest: Aspect of the Wilds, Circle of the Land's land, Primal Companion.
  - After a Short or Long Rest: Hunter's Prey, Defensive Tactics, Fiendish Resilience, Book of Shadows.
- **Feats (ASI levels):** Ability Score Improvement (+2 or +1/+1, max 20), Grappler, Fighting Style feats (for classes with Fighting Style), or any Origin feat. Non-repeatable feats can't be taken twice.
- **Epic Boon (19):** the seven SRD boons (+1 to a score, max 30) or another feat.
- **Undo:** the last level can be undone from the level-up page.

**What each class's features do on the sheet:**
- **Barbarian:** Rage uses and damage, Danger Sense, Extra Attack, Fast Movement (no Heavy armor), Feral Instinct, Brutal Strike, Relentless Rage DC, Persistent Rage, Indomitable Might, Primal Champion (+4 Str/Con, max 25). Subclasses: Berserker, Wild Heart (Aspect choices, ritual spells), World Tree, Zealot.
- **Bard:** Bardic Inspiration die and uses (Short Rest from 5), Jack of All Trades on skills, Expertise at 2 and 9, Countercharm, Magical Secrets (Cleric, Druid and Wizard lists from 10), Superior Inspiration, Words of Creation. Subclasses: Dance (Dex + Cha AC, unarmed die), Glamour, Lore (3 skills, Magical Discoveries), Valor (Medium armor, Shields, Martial weapons, Extra Attack).
- **Cleric:** Channel Divinity (Short Rest regains 1), Sear Undead, Blessed Strikes (Divine Strike note or Potent Spellcasting on cantrips), Divine Intervention. Domain spells for Life, Light, Trickery and War, with each domain's uses and defenses.
- **Druid:** Wild Shape uses, Wild Companion, Elemental Fury (Primal Strike or Potent Spellcasting), Archdruid. Circle of the Land (land choice: spells and resistance), Moon, Sea, Stars.
- **Fighter:** Second Wind with Tactical Mind and Tactical Shift, Action Surge, Extra Attack (up to 4), Indomitable, weapon notes for Tactical Master and Studied Attacks, more weapon masteries. Subclasses: Battle Master (maneuvers, Superiority Dice, Student of War skill and tool), Champion (crit range, Initiative Advantage, second Fighting Style), Eldritch Knight (casting), Psi Warrior (Energy Dice, Telekinesis at 18).
- **Monk:** Martial Arts die on Unarmed Strikes, Focus Points, Uncanny Metabolism, Unarmored Movement (no armor or Shield), Deflect Attacks, Slow Fall, Extra Attack, Stunning Strike, Evasion, Disciplined Survivor (all saves), Body and Mind (+4 Dex/Wis). Subclasses: Mercy (Insight, Medicine, Herbalism Kit), Shadow (Darkvision, Shadow Arts spells), Elements, Open Hand.
- **Paladin:** Lay On Hands pool (Restoring Touch at 14), Paladin's Smite and Faithful Steed free casts, Channel Divinity with each oath's option, Extra Attack, Aura of Protection (Charisma to every save; 30 ft at 18), Aura of Courage, Radiant Strikes. Fighting Style or Blessed Warrior (two Cleric cantrips). Oaths: Devotion, Glory (+10 ft Speed at 7), Ancients (Necrotic/Psychic/Radiant resistance at 7), Vengeance.
- **Ranger:** Favored Enemy free Hunter's Marks (d10 at 20), Deft Explorer (Expertise and two languages), Fighting Style or Druidic Warrior, Extra Attack, Roving (+10 ft, Climb and Swim), Expertise at 9, Tireless, Nature's Veil, Feral Senses (Blindsight 30 ft). Subclasses: Beast Master (companion stat line for Land, Sea or Sky), Fey Wanderer (Wisdom added to Charisma checks, Dreadful Strikes), Gloom Stalker (Wisdom added to Initiative, Darkvision, Wisdom saves), Hunter.
- **Rogue:** Sneak Attack dice, Cunning Action, Steady Aim, Cunning Strike options with their DC (two at 11, Devious Strikes at 14), Uncanny Dodge, Evasion, Reliable Talent, Expertise at 6, Slippery Mind (Wis and Cha saves), Elusive, Stroke of Luck. Subclasses: Arcane Trickster (casting, Mage Hand kept), Assassin (Disguise and Poisoner's Kits, Initiative Advantage), Soulknife (Psychic Blade attack rows, Energy Dice), Thief (Climb Speed).
- **Sorcerer:** Innate Sorcery, Sorcery Points pool with the slot-creation costs, Metamagic (2, +2 at 10 and 17), Sorcerous Restoration, Sorcery Incarnate, Arcane Apotheosis. Subclasses: Aberrant, Clockwork, Draconic (+1 HP per level, Dex + Cha AC, Elemental Affinity resistance and Charisma on matching cantrips), Wild Magic.
- **Warlock:** every Invocation with its level and prerequisites. Agonizing Blast, Eldritch Spear and Repelling Blast are chosen per cantrip and need it known. Spell Invocations appear as spells cast without a slot. Also: Pact of the Blade notes, Thirsting/Devouring Blade, Devil's Sight, Witch Sight, Gift of the Depths, and Lessons of the First Ones (Alert, Healer, Lucky, Savage Attacker, Tavern Brawler or Tough). Magical Cunning, Contact Patron, Mystic Arcanum (6–9, one free cast each per Long Rest), Eldritch Master. Patrons: Archfey, Celestial (Healing Light pool, Radiant Soul), Fiend (Fiendish Resilience after any rest), Great Old One (Hex at 10).
- **Wizard:** 2 spells into the spellbook each level; Scholar; Savant spells; Abjurer, Diviner (Portent), Evoker, Illusionist; Spell Mastery (18) and Signature Spells (20).

**Also built (the former gaps):**
- **Multiclassing (switched off for now; `multiclassOn` in src/lib/character/levelUp.ts):** a new class at any level once both classes meet the 13-in-primary-ability rule; the proficiencies a later class gives (saves only from the first class); Hit Point Dice per die size; combined spell slots from the multiclass table (Eldritch Knight and Arcane Trickster count a third), Pact Magic kept apart; each class prepares its own spells with its own ability; Extra Attack doesn't stack; the best Unarmored Defense applies.
- **Lessons of the First Ones:** all ten Origin feats, with Crafter, Magic Initiate, Musician and Skilled picks.
- **After a Long Rest:** replace one Spell Mastery spell (Wizard 18); a High Elf replaces Prestidigitation with another Wizard cantrip; a Druid replaces one Wild Shape form.
- **XP and coins:** XP with an "enough for the next level" badge; coins on hand. A Wizard copies found spells into the spellbook (2 hours and 50 GP per spell level, of a level they can prepare) and keeps a backup book (1 hour and 10 GP per level).
- **Wild Shape:** known forms from every SRD Beast (4/6/8 at levels 2/4/8; CR 1/4, 1/2 and 1; Fly Speed from 8; Circle of the Moon up to level ÷ 3). Taking a form spends a use and gives Temporary HP (×3 for Moon); the sheet shows the form's stat block with your Int, Wis and Cha, Moon AC, and your proficient skills and saves in that form. 0 HP ends the form. Druids made before forms were tracked pick theirs on the Companions tab.
- **Familiars:** Find Familiar (CR 0 Beasts), Pact of the Chain (Imp, Pseudodragon, Quasit, Skeleton, Sphinx of Wonder, Sprite, Venomous Snake) and Wild Companion (Fey, gone after a Long Rest), as stat blocks. Octopus and Slaad Tadpole aren't in the SRD.
- **Primal Companion:** the Land, Sea or Sky stat block worked out from the Ranger's level, Wisdom, Proficiency Bonus and spell attack, with Exceptional Training, Bestial Fury and Share Spells.
- **Wild Magic Surge:** a roller (d20 after a Sorcerer spell with a slot, automatic after Tides of Chaos, which comes back; two rolls with Controlled Chaos). It names the table row (01–04 … 97–00) to read in the book; the table text isn't reproduced.

**Checked against the class rules (all 12 classes, 48 subclasses):**
- `coverage.test.ts` fails if a class or subclass feature has no line, number or note on the sheet; `classAudit.test.ts` holds a test per rule that was wrong or missing.
- Pact weapons use Charisma when it's better (every Melee weapon is shown as if it were the bonded one). Book of Shadows cantrips count as Warlock spells. An Invocation another one needs can't be swapped out.
- Elemental Affinity, Radiant Soul and Potent Cantrip apply to cantrips from any source; Empowered Evocation and Potent Spellcasting only to that class's cantrips.
- Short Rest: Tireless lowers Exhaustion by 1. Any rest: Celestial Resilience gives its Temporary HP.
- **Rolling Initiative** regains what the rules say: Superior Inspiration, Perfect Focus, Boon of Fate, and (by choice) Uncanny Metabolism, Evergreen Wild Shape and Persistent Rage.

**Play rules added with the feats:**
- **Rerolls:** Lucky (a Luck Point gives Advantage, or cancels Disadvantage) on D20 Tests, Halfling Luck rerolls a 1 (shown "1→x").
- **At 0 HP:** Orc Relentless Endurance and Boon of Recovery's Last Stand (half the HP maximum) as buttons; Durable gives Advantage on Death Saves.
- **Heavy Armor Master:** damage from an attack is reduced by the Proficiency Bonus while in heavy armor.
- **Changed ability scores:** effects that lower or set a score (Stats page, "Changed scores") flow into every number.
- **Magic items:** pick from the 243 SRD magic items on the Gear page; items that set a score (Amulet of Health, Gauntlets of Ogre Power, Headband of Intellect) apply while worn and attuned; Cloak and Ring of Protection add to AC and saves.
- **Upcasting:** each spell's info shows what each higher slot level gives (`src/lib/rules/upcast.ts`).

## 11. Future work, not started

For when the app grows past character creation. The data marked "ready" exists and is tested; no screen uses it yet.

**Data that is ready:**
- **Class tables for all 12 classes, levels 1 to 20:** features per level, cantrips, prepared spells, and class columns such as Rages, Sneak Attack, Sorcery Points and Invocations.
- **Spell slots:** full casters, half casters and Pact Magic.
- **All 15 conditions,** including the 2024 Exhaustion rule.

**Not built yet:**

**Play and combat:**
- A shared Initiative order for the whole group, and monsters. Each sheet only tracks its own character.
**Tabletop (stages 1, 2 and 3 built):**
- Built: campaigns with a DM, invite links, players bring a character, a party panel (HP, AC, Initiative, conditions, Concentration from each sheet), chat with whispers, and dice rolled on the server (`src/lib/vtt/`, `src/lib/campaigns.ts`, `/campaigns`). The table refreshes by polling every 2 seconds.
- Built (stage 2): battle maps (`src/lib/vtt/map.ts`, `src/lib/maps.ts`, `src/components/vtt/MapBoard.tsx`). The DM uploads an image (shrunk in the browser, stored apart from the tokens) or makes a blank grid, fits the grid (squares across, square size, shift), and shows one map to players while preparing others. Tokens snap to squares by creature size (Large 2×2 … Gargantuan 4×4, Tiny at half size), stay on the map, and show the feet moved while dragging (diagonals 5 ft, per the 2024 rules). Players move only their own character's token; the DM moves all, hides and reveals tokens, and adds party tokens in one click. Touch: drag, pinch to zoom; mouse: drag, wheel to zoom. On phones the table has Map, Chat and Party tabs.
- Built (stage 3): combat (`src/lib/vtt/combat.ts` rules, `src/lib/combatStore.ts`, `src/app/campaigns/combatActions.ts`, `src/components/vtt/CombatPanel.tsx`, `TokenPanel.tsx`, `TargetBar.tsx`). The DM picks one of three modes per campaign:
  - **Map and turns only:** the app keeps the map, the Initiative order and whose turn it is, nothing else. Initiative can be rolled with the button or typed in from real dice (By hand mode too). Attacks (and attack spells) pick a target or none: with a target the chat says Hit or Miss against its AC (a monster's AC stays hidden), rolls damage only on a hit and doubles the dice on a Critical Hit; conditions, Prone, long range and cover still count. A save effect posts its damage with the DC. Nothing is applied and no turn is spent: people change HP themselves. No turn rules are checked, no Opportunity Attack prompts, no Concentration saves asked for, conditions have no clocks, no Recharge or Legendary tracking, no automatic Death Saving Throws.
  - **Multiattack:** a monster's Multiattack is read from its stat block (all 178 SRD monsters that have one) and rolled as one set at one target: each attack picked where it can be one of several ("in any combination"), another way to make it ("or it makes three Poison Ray attacks"), an attack that can replace one, a Hydra's heads. What it also uses (Constrict, a breath) is rolled from its saving throw effects.
  - **By hand:** the app keeps the Initiative order, turns, Reactions, HP and conditions; everyone rolls in chat or with real dice and changes HP from the token panel.
  - **App rolls, DM confirms** (default): attacks and saving throws are rolled by the app; damage waits in the DM's list (amounts can be changed) until applied.
  - **Automatic:** the same rolls, applied at once.
  - Rules applied: Initiative (one roll per group of identical monsters, Disadvantage when Surprised, ties by Dexterity); turns and rounds that skip creatures out of the fight; a character's turn start resets action, Bonus Action, Reaction and movement on their sheet. Attacks: natural 20 and 1, Critical Hits (doubled dice; features that crit on 19), Advantage and Disadvantage from conditions (Blinded, Invisible, Poisoned, Prone by distance, Restrained, Paralyzed/Unconscious auto-crit within 5 ft, and more), long range and an enemy within 5 ft for ranged attacks, reach and range from token distance, Half and Three-Quarters Cover. Damage: resistance, immunity and vulnerability (monsters from their stat block, characters from species, feats and Petrified), damage reduction, Temporary HP first, dropping to 0 HP and Dying on the sheet, Massive Damage. Saving throws: damage rolled once for all targets, half on a success, conditions on the targets (Paralyzed/Stunned/Unconscious fail Str and Dex saves; Restrained has Disadvantage on Dex; Dodge-style Advantage picked per target).
  - Monsters: 322 SRD 5.2 stat blocks (`src/lib/rules/monstersSrd.ts`, generated from `docs/srd/11-monsters.md`) with their attacks and saving-throw effects parsed so the app can roll them. Players see only how hurt a monster looks (unhurt, hurt, bloodied, down), never its HP or AC. Hidden monsters and their rolls show to the DM only.
  - Character HP changes go through a revision number on the play state, so a sheet open on a phone can't overwrite damage the DM just applied.
  - Small sheet on the player's screen (`src/components/vtt/MySheet.tsx`): HP bar with Damage/Heal/Temp, AC, Initiative, Speed (movement left in a fight), Passive Perception, spell save DC, conditions, Concentration, Exhaustion, death saves, Action/Bonus Action/Reaction used this turn (the Reaction stays in step with the combat tracker), Heroic Inspiration, spell slots to tap, and attacks that start targeting. A Spells tab lists the spells the character can cast (the same lists as the sheet's Spells page, without unprepared spellbook spells). Cast spends a chosen slot (or none for cantrips, Rituals and free casts), starts Concentration (ending any other) and posts to the log, then goes to targeting for spells that attack or force a save. It can be minimized to one line or hidden; each device remembers. The full sheet opens in a large panel on the game screen (top-bar Sheet button), beside the chat.
  - Starting above level 1 (SRD "Starting at Higher Levels"): creation has a Starting level (or the campaign's, set by the DM in DM tools). The level 1 build is saved, then each level is gained in turn with its normal choices (`src/lib/character/startLevel.ts`, `build` on the character). At the last level the character gets the least XP for that level and, if chosen, the extra money from the Starting Equipment at Higher Levels table (500 GP + 1d10 × 25 at 5–10, 5,000 + 1d10 × 250 at 11–16, 20,000 + 1d10 × 250 at 17–20). Suggested magic items are shown for the DM to hand out; the app doesn't pick them.
  - Initiative from the small sheet: when a fight starts without your Initiative, the sheet shows Roll Initiative (or, By hand, a box for the total).
  - Turn rules enforced for players during a fight (`src/lib/vtt/turnRules.ts`, applied by `turnGuard.ts` to sheet saves, the small sheet, casting, attacks, effects and token moves; the DM is never blocked): Action and Bonus Action only on your turn and once each; one Reaction until your next turn (off-turn attacks are Opportunity Attacks and take it); the Attack action's attacks (Extra Attack) counted, with Bonus Action or Reaction attacks picked on the target bar; spells take their casting time, longer casts and Rituals wait until after the fight, a slot spell outside your turn needs the Reaction, and only one spell slot per turn; leveled spells are cast (with a slot) before their attack or save is rolled; movement only on your turn and up to Speed (twice with Dash). Always: HP not above the maximum, no slots or limited uses beyond what the sheet has. A refused change shows why and the sheet goes back to the saved state. Not checked: Difficult Terrain, which feature allows a Bonus Action attack.
  - Dice animation: every roll at the table (chat dice, attacks, saves, Initiative) is thrown on everyone's screen, with the real results from the server. Each player can turn it off; it respects reduced motion.
  - Concentration (`src/lib/vtt/saves.ts`): damage to a concentrating character owes a Constitution save (DC 10 or half the damage, up to 30). In the rolling modes the app rolls it at once (Advantage from War Caster or Eldritch Mind, Halfling Luck rerolls a 1); a failure ends Concentration. A level 13+ Ranger's Hunter's Mark can't be broken by damage. By hand, the small sheet shows the owed save with Roll, Kept and Lost.
  - Death Saving Throws: Roll Death Save on the small sheet at 0 HP. In a fight a player rolls on their own turn and once per turn; in the rolling modes the app rolls it when a dying character's turn starts. Advantage from Durable or Survivor (18–20 counts as 20), Halfling Luck, 1 = two failures, 20 = back up with 1 HP, three successes = Stable.
  - Conditions that end on their own (`src/lib/vtt/timers.ts`): when a condition is put on in a fight (Conditions tab, or "also" on the target bar for a hit or a failed save) it can last until the end or start of its next turn, until the end of the current creature's next turn, or 1 minute (10 rounds), and can repeat a save at the end of each of its turns. The app ends it when time runs out and rolls the repeat save (By hand: a reminder in the log).
  - Monsters' limited actions: a used Recharge ability is refused until it recharges; at the start of the monster's turn the app rolls a d6 for each (DM-only line). Legendary Actions only after another creature's turn, up to the stat block's uses (more in its lair), and the ones marked "can't take this action again until the start of its next turn" once; all return at the start of its turn. The DM can mark abilities ready or spent and set the count on the token.
  - Opportunity Attacks (`src/lib/vtt/opportunity.ts`): when a token in the fight moves out of an enemy's reach (the longest melee reach, at least 5 ft), whoever controls that enemy is asked: a player on their small sheet, the DM in a floating list. Not when the enemy is out, Incapacitated or has used its Reaction, or the mover took Disengage. Attacking from the prompt (or any attack off your own turn that isn't a Legendary Action) uses the Reaction.
  - Leveled damage spells (`src/lib/rules/spellDamage.ts`, `src/lib/vtt/spellActions.ts`): about 70 spells have their attack roll, save (half or none on a success) or damage that always lands (Magic Missile, smites), rolled at the slot level they were last cast with (extra dice per level, more darts, the spellcasting modifier where the spell adds it). A choice of damage type (Chromatic Orb, Spirit Guardians) is one button per type. Later uses while the spell lasts (Witch Bolt's bolt, Spiritual Weapon, Flaming Sphere, Hex and Hunter's Mark extra damage) need Concentration on the spell, wait for a later turn, and take what they take (a Bonus Action, an Action, or nothing for extra damage on a hit). Not counted: Scorching Ray's and Chain Lightning's extra rays or targets (roll each), damage that comes later (Acid Arrow), Vampiric Touch's healing.
  - Death Saving Throws only at the start of your own turn in a fight, once a turn, from the small sheet or the full sheet (the full sheet's roll marks the turn; a success off your turn is refused).
  - Limited-use features on the small sheet (`src/lib/vtt/features.ts`): any sheet feature with uses that takes an Action, Bonus Action or Reaction gets a Use button that spends the use and what it takes, and rolls its healing when it heals (Second Wind: 1d10 + Fighter level).
  - Dash, Disengage and Dodge on the small sheet (each takes the Action). Dodge: attacks against the character have Disadvantage (unless the attacker is hidden) and Dexterity saves have Advantage until their next turn; the DM can mark a monster Dodging.
- Next: fog and spell areas (templates that pick targets); walls, light and DM extras. Not yet enforced: Difficult Terrain and moving through other creatures' spaces; Opportunity Attacks from being moved by something else (a shove or teleport moved by the DM still asks, and can be let go); spell slots spent by attacks from the table (use the sheet).

### Rules the tabletop has to follow

A checklist for when maps, tokens and shared encounters are built. Short versions are on the sheet's Rules page (`src/lib/rules/glossary.ts`); full wording is in `docs/srd/01-playing-the-game.md` and `08-rules-glossary.md`.

- **Grid:** 1 square = 5 ft. Entering a square costs 1 (diagonals too), 2 in Difficult Terrain. No cutting the corner of a wall or anything that fills its space. Range counts from a square next to one creature to the other's space, by the shortest route.
- **Token size:** Tiny 4 to a square, Small and Medium 1, Large 2×2, Huge 3×3, Gargantuan 4×4.
- **Moving through creatures:** allowed for allies, Incapacitated or Tiny creatures, and ones two sizes larger or smaller. Other creatures' spaces are Difficult Terrain unless Tiny or an ally. No stopping there by choice; ending a turn there means Prone, unless Tiny or the larger one.
- **Initiative order:** highest first, the same every round. One roll per group of identical monsters. Players settle ties among characters, the DM settles the rest. Surprised creatures roll with Disadvantage.
- **Turns:** move and one action in any order, movement can be split, one free object use. Reactions come back at the start of the creature's own turn.
- **Opportunity Attacks:** offered when a visible creature leaves reach by its own movement or actions. Not after Disengage or teleporting, or when moved by something else.
- **Cover:** from the attacker's side only, best degree only. Creatures give Half Cover.
- **Ranged attacks:** Disadvantage beyond normal range and within 5 ft of an enemy who can see the attacker and isn't Incapacitated. Nothing beyond long range.
- **Vision and light:** Bright; Dim (Lightly Obscured: Disadvantage on sight-based Perception); Darkness (Heavily Obscured: Blinded toward it). Then Darkvision, Blindsight, Tremorsense and Truesight. Unseen attackers have Advantage; attacks on unseen targets have Disadvantage.
- **Areas of effect:** Cone, Cube, Cylinder, Emanation, Line, Sphere, each with its own point of origin. Total Cover blocks a line from that point. Damage is rolled once for all targets.
- **Mounts, falling, flying, underwater:** as on the Explore page. Flyers fall when Prone, Incapacitated or at Fly Speed 0, unless they hover.
- **Travel:** the pace applies to the whole group; keep a marching order.
- **Monsters** usually die at 0 HP. A melee attacker can knock a creature out at 1 HP instead.
