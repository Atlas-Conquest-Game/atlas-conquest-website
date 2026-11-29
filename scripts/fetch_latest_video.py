"""Write site/data/videos.json: the channel's latest long-form YouTube video (Shorts skipped).

The game's main-menu gallery shows it as its last card. Reads the channel's public RSS feed,
so no API key is needed. The feed lists Shorts and long videos alike; a Short is told apart by
https://www.youtube.com/shorts/<id>, which answers 200 for a Short and redirects for a regular
video.

Leaves the existing file untouched when YouTube can't be reached or no long video is found, so
a bad day never blanks the card.

    python scripts/fetch_latest_video.py
"""
from __future__ import annotations

import json
import sys
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

CHANNEL_ID = "UCpW4Pvqpr6HC0DxcZ6z0DLw"  # youtube.com/@atlasconquest
FEED_URL = f"https://www.youtube.com/feeds/videos.xml?channel_id={CHANNEL_ID}"
OUT = Path(__file__).resolve().parent.parent / "site" / "data" / "videos.json"
SUMMARY_LIMIT = 200
TIMEOUT = 15

NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "yt": "http://www.youtube.com/xml/schemas/2015",
    "media": "http://search.yahoo.com/mrss/",
}


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def _status(url: str) -> int:
    opener = urllib.request.build_opener(_NoRedirect)
    req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "Mozilla/5.0"})
    try:
        with opener.open(req, timeout=TIMEOUT) as resp:
            return resp.status
    except urllib.error.HTTPError as e:
        return e.code


def is_short(video_id: str) -> bool:
    return _status(f"https://www.youtube.com/shorts/{video_id}") == 200


def thumbnail(video_id: str) -> str:
    for quality in ("maxresdefault", "hqdefault"):
        url = f"https://i.ytimg.com/vi/{video_id}/{quality}.jpg"
        if _status(url) == 200:
            return url
    return f"https://i.ytimg.com/vi/{video_id}/hqdefault.jpg"


def summary(description: str) -> str:
    """The description's first paragraph, cut at a word boundary."""
    first = (description or "").strip().split("\n\n")[0].replace("\n", " ").strip()
    if len(first) <= SUMMARY_LIMIT:
        return first
    return first[:SUMMARY_LIMIT].rsplit(" ", 1)[0].rstrip(",.;:") + "…"


def latest_long_video() -> dict | None:
    req = urllib.request.Request(FEED_URL, headers={"User-Agent": "Mozilla/5.0"})
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        root = ET.fromstring(resp.read())
    for entry in root.findall("atom:entry", NS):  # newest first
        video_id = entry.findtext("yt:videoId", namespaces=NS)
        if not video_id or is_short(video_id):
            continue
        group = entry.find("media:group", NS)
        description = group.findtext("media:description", default="", namespaces=NS) if group is not None else ""
        return {
            "id": video_id,
            "title": entry.findtext("atom:title", default="", namespaces=NS),
            "published": entry.findtext("atom:published", default="", namespaces=NS),
            "summary": summary(description),
            "url": f"https://www.youtube.com/watch?v={video_id}",
            "thumbnail": thumbnail(video_id),
        }
    return None


def main() -> int:
    try:
        video = latest_long_video()
    except (urllib.error.URLError, ET.ParseError, TimeoutError) as e:
        print(f"YouTube feed unavailable ({e}); keeping {OUT.name} as it is.")
        return 0
    if video is None:
        print(f"No long-form video in the feed; keeping {OUT.name} as it is.")
        return 0
    data = {"updated": datetime.now(timezone.utc).strftime("%Y-%m-%d"), "latest": video}
    if OUT.exists():
        try:
            if json.loads(OUT.read_text(encoding="utf-8")).get("latest") == video:
                print(f"Latest video unchanged: {video['title']}")
                return 0
        except json.JSONDecodeError:
            pass
    OUT.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"Latest video: {video['title']} ({video['url']})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
