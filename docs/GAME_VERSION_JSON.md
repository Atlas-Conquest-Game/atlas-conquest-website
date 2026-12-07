# site/game/version.json

The game downloads https://atlas-conquest.com/game/version.json once per launch, at the main menu
(`VersionCheck.cs` and `HomeBanners.cs` in the game repo). Edit it with the game repo's tools, not by
hand: `tools/version-flag/set_version_flag.py` for the version flags, `tools/version-flag/set_banner.py`
for banners. A push to `site/**` deploys in about a minute.

```json
{
  "prod": { "latest": "1.3.8", "minSupported": "1.3.3", "downloadUrl": "", "message": "" },
  "beta": { "latest": "1.3.7", "minSupported": "1.3.3", "downloadUrl": "", "message": "" },
  "banners": [
    {
      "id": "xp-weekend-1",
      "priority": 10,
      "start": "2026-12-12 00:00",
      "end": "2026-12-14 23:59",
      "channels": ["prod", "beta"],
      "link": "https://atlas-conquest.com/news/xp-weekend",
      "image": "/assets/articles/xp-weekend/hero.jpg",
      "tag":   { "en": "Event", "de": "Event" },
      "title": { "en": "Double XP weekend", "de": "..." },
      "body":  { "en": "Every match pays twice the XP until Sunday.", "de": "..." }
    }
  ]
}
```

## Version flags

Per channel: `latest` (older builds get an "update available" nudge), `minSupported` (older builds
lose multiplayer), `downloadUrl` (optional Download button; ignored on Steam), `message` (one extra
untranslated line in the prompt).

## Banners

The highest-priority current banner the player hasn't dismissed leads the main menu's
announcements gallery, with a dismiss button.

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | 1-64 of `A-Z a-z 0-9 - _`. Dismissals are remembered per id: a new announcement needs a new id. |
| `start` | yes | US Eastern wall-clock, `YYYY-MM-DD HH:MM` (or `YYYY-MM-DD`). |
| `end` | no | Same format, after `start`; exclusive. Omitted: runs until removed. The card shows "Until ..." in the player's own time zone. |
| `priority` | no | Integer, default 0. Higher wins; ties go to the later start. |
| `channels` | no | `["prod"]`, `["beta"]` or both. Omitted: every channel. |
| `link` | no | Adds a Learn More button. Full URL or a site path. |
| `image` | no | Card art, 1200x630 like article heroes. Full URL or a site path. |
| `title` | yes | Text per language code; `en` is required. |
| `body`, `tag` | no | Text per language code. `tag` defaults to the game's own "Announcement". |

Language codes: `en`, `zh-CN`, `de`, `ru`, `es-419`, `pt-BR`, `ja`, `ko`, `pl`, `fr`, `it`. A missing
language shows English. `set_banner.py --translate` fills them through the game's localization
pipeline. A malformed banner is skipped on its own; it never affects the version flags.
