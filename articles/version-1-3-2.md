---
title: "Version 1.3.2 - Bugfixes Galore"
slug: version-1-3-2
author: "Atlas Conquest Team"
date: 2026-10-27
summary: "We uncovered a ton of bugs at the last playtest, and this update fixes many of them. Next update will come with a brand new commander."
hero_image: hero.jpg
tags: [patch-notes, updates]
---

We uncovered a ton of bugs at the last playtest - this update fixes many of them (and hopefully doesn't introduce too many more...)

Steam got back to us, they're super backed up and it might be as much as another 10 days before our page gets approved - but trust me you will know as soon as I hear back! Hopefully any day now! Once our page is approved, I will announce our official announcement date and our next playtest will be that week, hopefully with new people!

Next update will come with a brand new commander - the first in many months.

Read on below for the full changelog - see you on the battlefield!

## Balance Changes

- [[card:Master Craftsman]]: Construct Village can now be used on any tile, including enemy land (with a confirmation before building there).

## New Animations

- [[card:Stormrider Zurn]]: her movement trail now crackles in broken, flickering strands with side sparks and burns out quickly behind her.
- [[card:Heavy Cavalry]] (sound only)
- [[card:Daemonprince Grizlocke]] (sound only)

## UX Improvements

- Attackers no longer play their hurt sound on the counter-hit; only the defender does.
- Melee battles now hit harder: the attacker winds up and strikes, with a freeze on contact, a hit flash, camera shake and knockback.
- Damage and deaths land when the blow connects, and killed units shatter in the direction they were hit.
- Large and Huge attackers hit heavier, kicking up dust and jostling nearby units.
- New Showdowns: 7+ Power into 5+ Max Health pushes the camera in and slows down before the impact.
- Battle sounds now line up with the hit, with a new layer of weight underneath.
- Area previews (like Knife Sharpener's) now show while you drag a minion as well as on hover, with cleaner dashed edges around the area.
- Previewed stat gains now appear under the unit's stat icons, and granted keywords show as a badge with the ability's own symbol.
- Removing a single named ability is no longer previewed as Silence.
- The custom games list now has a Clock column.
- Lobby hover popups now line up with the player row.
- Spells and abilities that reach several units now show smaller arrows on each target.
- The game no longer stutters while the AI opponent is thinking: the AI now plans in the background, and plans about 15% faster.
- The movement highlight no longer offers attacks to units with 0 power.

## AI Improvements

- Freya now plans her combos and staging more deliberately.
- Freya now aims area spells and dragon breath at the best spot. Breath weapons are only planned when they're off cooldown.
- Freya picks better poison targets, favoring enemies the poison will actually kill over ones that can absorb it.

## Bugfixes

- Fixed the AI trying to play Thunder Jolts it didn't have after its Goblin Lorespeaker had died.
- Fixed the AI sometimes playing a different card than it intended when its hand changed mid-turn.
- Fixed the AI wasting the rest of its turn after a reshuffle or a random summon from its deck: it now re-plans from what actually happened.
- Fixed the AI occasionally taking several minutes to think through very complex turns.
- Fixed menus appearing behind the opening-hand screen after conceding, and the opening-hand screen staying open on game over.
- Fixed the Taunt chain only showing to one player.
- Fixed losing a Health buff playing the hurt sound and damage shake.
- Fixed a stray deck icon on the enemy commander.
- Fixed Darkroot Ooze playing a poison effect, and showing "Poisoned", when attacking an enemy with no Poison.
- Fixed Goblin Shock measuring its range from the wrong unit (it now measures from the Shaman, which can also target itself).
- Fixed Thunder Step leaving the unit's token shrunk.
- Fixed the Settings slider fill not reaching the left edge.
- Fixed bug where AI planning continued between matches after a concession resulting in an error on subsequent Singleplayer games.
- Fixed the camera not shaking when a unit at full health took damage in battle.
- Fixed the end-of-turn discard prompt counting Ethereal cards that were already leaving your hand, which asked you to discard too many cards.
- Fixed units killed by end-of-turn effects staying on the board until after the next turn had begun.
- Fixed a unit's movement and action refreshing only after the opponent's start-of-turn effects had resolved.
- Fixed battles against a unit that had just died or left the board, where the attacker would walk into the empty tile.
- Fixed several AI opponent mistakes, including:
  - planning attacks with units that lost their power on the way (War Banner);
  - walking or swapping units out of a Taunt;
  - using abilities out of turn;
  - not understanding Lava and Toxic Swamp;
  - counting on Ethereal cards that would leave its hand at the end of the turn.
- Fixed a unit attacking the tile of a target that had already died and walking into the empty tile.
- Greatly improved our game's security practices across the board, removing vulnerabilities that may have threatened the game once shared publicly.
