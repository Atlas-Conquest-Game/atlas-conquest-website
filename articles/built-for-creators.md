---
title: "Five Things We Built for Streamers and Creators"
slug: built-for-creators
author: "Atlas Conquest Team"
date: 2026-11-09
summary: "How to use our Twitch extension, public stats, board arrows, card images and scenario tool in your streams and videos."
hero_image: hero.jpg
tags: [creators, streaming, features]
---

We've been making tools for people who stream Atlas Conquest or make videos about it. Some of them started as tools for filming our trailer, and the Twitch extension came from watching streams where viewers couldn't read the cards.

They're all free, and this is how to set each one up.

## 1. The Atlas Conquest Twitch Extension

Card games are hard to follow on Twitch. The stream is compressed and the card text is tiny, so chat asks what a unit does and you have to stop and explain.

With the extension, viewers can point at a unit on the board, a card in your hand or a row in the action history, and the full card pops up. It stays sharp even when your stream doesn't. Clicking a card pins it.

![A viewer points at an enemy Lumbering Ogre on the board and its full card appears at the edge of the stream, with a reminder of what Trample does](twitch-hover.webp){: .wide }

Keywords come with a reminder, so a new viewer doesn't have to ask what Trample means.

![A viewer points at the Knife Sharpener in the streamer's hand and the card appears full size, with reminders for Weapon and Range](twitch-hand.webp){: .wide }

Viewers can also copy your deck code to paste into the game, or open the full list on our site. Mobile viewers can't hover, so they get your decklist under the video.

A few details:

- Viewers see the game a few seconds late, so the extension waits out your stream delay. What they point at is what's on their screen.
- Viewers only see your side. Your opponent's hand never reaches your client, so it can't leak.
- It only sends anything while you're live.
- It works in all eleven of the game's languages. It follows yours by default, and viewers can pick their own.

**Setup:** install *Atlas Conquest* from Twitch's extension directory and activate it as an overlay. In the game, go to **Settings → Account**, find *Twitch overlay*, press **Link account** and sign in with your streaming account. There's nothing else to run.

If the cards don't line up with your stream, set *Stream delay* in the extension's config to match your broadcast delay. If you're playing in a tournament, you can turn off the deck link.

## 2. Public Analytics on the Website

Every beta and playtest match feeds the [analytics pages](/analytics.html), and they refresh daily. Use them for a tier list, a guide, or an argument on Discord.

![The State of the Meta overview: matches, players, commanders in play and cards seen, filterable by time period and map](analytics-overview.webp){: .wide }

There's a page for each commander, stats for every card, matchups, popularity trends, top decks, and how much going first matters. You can filter it by time window or map.

![Commander standings, ranked by winrate, with commanders under 20 games set aside at the bottom](analytics-standings.webp){: .wide }

Small samples are marked. Commanders under 20 games sit dimmed at the bottom without a rank, and matchups under five games are greyed out.

![The commander matchup grid: each cell is the row commander's winrate against the column commander, with the number of games underneath](analytics-matchups.webp){: .wide }

Every card and commander has its own link you can put in a video description. `/cards.html#fireball` opens [[card:Fireball]]. `/commanders.html#soultaker-viessa` opens [[card:Soultaker Viessa]].

## 3. Arrows and Circles on the Board

We took this one from chess streams. Hold a modifier key and right-drag to draw an arrow, or right-click a tile to circle it. It helps when you're explaining a threat or planning your turn out loud.

[[video:annotations.mp4|A cyan arrow runs from a Warscarred Rhino to an enemy Styrian Infantry, orange circles go around the enemy Mad Warlock and Lumbering Ogre, a violet arrow traces the Warlock's threat toward a Runic Knight, and then the Rhino charges in and kills the Infantry]]

The controls work like chess.com's:

- **Ctrl + right-drag** draws cyan, **Alt** draws violet, **Ctrl + Alt** draws orange. The same keys with a right-click circle a tile.
- Draw the same shape again to erase it. Redraw it in another color to recolor it.
- **Left-click** anywhere on the board to clear everything.

The colors are different from the game's own signals (targets, attacks, swaps, territory borders), so viewers won't mistake your arrow for a game hint. Your opponent can't see them. You can rebind the key in **Settings → Controls**.

## 4. Card Art and Deck Codes

Screenshotting cards for thumbnails and tier lists is tedious and looks bad. The [press kit](/press.html#cards) has every card as an 800 × 1120 PNG with a transparent background and no baked-in shadow.

![The press page's card images section: a Download all cards button and a searchable grid of cards, each with its own PNG download](press-card-images.webp){: .wide }

You can search for one card or download the whole set as a ZIP. Files are named after their cards, and the ZIP is rebuilt whenever art changes.

[[card-img:Darkwing]] [[card-img:Kai, Longcount Shaman]]

Every deck also has a short code. Put it in your video description or pin it in chat, and viewers can paste it into the game's deck builder. The [deck builder](/decks.html) on our site reads the same codes, so you can link the full list instead of typing it out.

You can use the rest of the press kit too: key art, logos, map stills, screenshots, gameplay clips, and the trailer in every language.

## 5. The Scenario Tool

This is the tool we film our trailer with, and it now ships in the game.

A scenario is a small text file that sets up a game and plays it out step by step. You pick the map, decks and opening hands, and place units anywhere. It can also set mana, play cards, move the camera, trigger spell effects and hide any part of the interface. It runs the same way every time.

![The Scenarios page in the game's settings, listing the five example scenarios that ship with the game](film-scenarios.webp){: .wide }

You can use it to:

- Recreate a moment from a match and break it down.
- Film a single card with no hand or timer on screen, and the camera where you want it.
- Redo a take as many times as you need, since every run is identical.
- Build a puzzle and ask viewers what they'd play.

A scenario can also wait for you: start your recorder, press Space, and it plays. We filmed the arrow clip above this way, along with every clip in our [rules article](/articles/detailed-rules/).

This is a trimmed version of the scenario for the arrow clip. It puts a Warscarred Rhino two tiles from a Styrian Infantry, frames the camera, waits for you to hit record, then draws the arrow and sends the Rhino in:

```json
{ "action": "spawn_character", "card": "Warscarred Rhino",
  "position": "4,4,0", "as": "rhino" },
{ "action": "spawn_character", "player": 50,
  "card": "Styrian Infantry", "position": "5,5,0" },
{ "action": "give_all_actions", "movement": 3 },
{ "action": "focus_camera", "target": "4,5,0", "zoom": 5.6 },
{ "action": "record_start" },
{ "action": "annotate", "from": "4,4,0", "to": "5,5,0",
  "path": ["4,5,0"], "color": "cyan" },
{ "action": "ui_drag_start", "character": { "ref": "rhino" } },
{ "action": "ui_drag_to", "character": { "ref": "rhino" }, "tile": "4,5,0" },
{ "action": "ui_drag_to", "character": { "ref": "rhino" }, "tile": "5,5,0" },
{ "action": "ui_drag_drop", "character": { "ref": "rhino" } },
{ "action": "wait_for_animations" },
{ "action": "record_stop" }
```

**To turn it on:** open Settings and click the version number seven times to unlock the Dev tab. Switch on **Creator tools**. You'll get a scenario browser, a button that opens your scenario folder (`Documents/Atlas Conquest/Scenarios`), and five examples to copy from: a sandbox, a battle, spells and recording, a cinematic camera shot, and scripting the opponent's turn. Edit them in any text editor. The game re-reads the file every time you run it.

![The Dev tab with Creator tools switched on: the Scenarios browser, the scenario folder, test cards and the cheat key list](film-dev-tab.webp){: .wide }

Creator tools work against the AI, in the tutorial, or against yourself. They don't work in online matches.

## Tell Us What's Missing

If something else would make it easier to stream or make videos, tell us in the [Discord](https://discord.gg/7QaEY4yJH5). We'd love to see what you make.
