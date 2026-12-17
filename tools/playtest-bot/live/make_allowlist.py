#!/usr/bin/env python3
"""Create (or update) the Playtest Bot's test-world allowlist: tools/playtest-bot/live/test-worlds.local.json.

The QA Console refuses to run in any world that is not listed in that file. The file is git-ignored, so each person
creates it locally in the system folder Foundry serves (Data/systems/foundryvtt-swse).

Usage (Python 3, standard library only):
    python make_allowlist.py                      # adds "swse-playtest", next to this script
    python make_allowlist.py --world my-test-world
    python make_allowlist.py --system-dir "C:/Users/me/AppData/Local/FoundryVTT/Data/systems/foundryvtt-swse"

Existing entries are kept; a world already listed is not duplicated. Only list disposable test worlds.
"""
import argparse
import json
import re
import sys
from pathlib import Path

DEFAULT_WORLD = "swse-playtest"
RELATIVE = Path("tools") / "playtest-bot" / "live" / "test-worlds.local.json"
WORLD_ID = re.compile(r"^[a-z0-9][a-z0-9_-]*$")


def target_path(system_dir):
    if system_dir:
        root = Path(system_dir).expanduser()
        if not (root / "system.json").is_file():
            sys.exit(f"error: {root} has no system.json; pass the foundryvtt-swse system folder")
        return root / RELATIVE
    # Default: this script's own folder (tools/playtest-bot/live/).
    return Path(__file__).resolve().parent / RELATIVE.name


def main():
    parser = argparse.ArgumentParser(description="Create the Playtest Bot test-world allowlist.")
    parser.add_argument("--world", action="append", help=f"world id to allow (repeatable; default {DEFAULT_WORLD})")
    parser.add_argument("--system-dir", help="the foundryvtt-swse system folder Foundry serves (default: this checkout)")
    args = parser.parse_args()

    worlds = args.world or [DEFAULT_WORLD]
    for world in worlds:
        if not WORLD_ID.match(world):
            sys.exit(f'error: "{world}" does not look like a Foundry world id (lowercase letters, digits, "-" or "_"); '
                     'check it in the browser console with game.world.id')

    path = target_path(args.system_dir)
    existing = []
    if path.is_file():
        try:
            existing = [str(w) for w in json.loads(path.read_text(encoding="utf-8")).get("worlds", [])]
        except (json.JSONDecodeError, AttributeError) as err:
            sys.exit(f"error: {path} exists but is not valid allowlist JSON ({err}); fix or delete it first")

    merged = existing + [w for w in worlds if w not in existing]
    data = {
        "comment": "Disposable Foundry test worlds the SWSE Playtest Bot may use. Git-ignored; never list a campaign world.",
        "worlds": merged,
    }
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(f"wrote {path}")
    print(f"allowed worlds: {', '.join(merged)}")
    print('next: in the QA Console type the world id in the confirm box and press "Check environment"')


if __name__ == "__main__":
    main()
