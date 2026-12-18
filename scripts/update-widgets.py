#!/usr/bin/env python3
"""Refresh the Duolingo and Chess.com numbers baked into index.html.

Duolingo's API sends no CORS headers, so the live fetch in assets/home.js fails in browsers and visitors see
the numbers written in the HTML. This script rewrites them from the public APIs. It runs every day from
.github/workflows/update-widgets.yml and can also be run by hand before a publish:

    python3 scripts/update-widgets.py

It only touches the tagged values, and leaves the file alone if a request fails.
"""
import datetime as dt
import html
import json
import re
import sys
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
INDEX = ROOT / "index.html"
TZ = ZoneInfo("Asia/Jerusalem")
DUO_URL = ("https://www.duolingo.com/2017-06-30/users?username=yardenzafrir"
           "&fields=users%7BstreakData,totalXp,courses,currentCourseId%7D")
CHESS_STATS = "https://api.chess.com/pub/player/yardenza/stats"
CHESS_ARCHIVES = "https://api.chess.com/pub/player/yardenza/games/archives"
LETTERS = ["M", "T", "W", "T", "F", "S", "S"]  # date.weekday(): Monday is 0


def get_json(url):
    req = urllib.request.Request(url, headers={"User-Agent": "yardenzafrir.github.io widget refresh"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def num(v):
    return f"{int(v):,}"


def short_date(d, year=True):
    s = f"{d.strftime('%b')} {d.day}"
    return f"{s}, {d.year}" if year else s


def sub(pattern, repl, text, label):
    new, count = re.subn(pattern, repl, text, count=1, flags=re.S)
    if not count:
        print(f"  ! could not find {label}", file=sys.stderr)
    return new


def week_html(start, end, today):
    days = [today - dt.timedelta(days=k) for k in range(4, -1, -1)]
    on = [start <= d <= end for d in days]
    out = []
    for j, d in enumerate(days):
        cls = "duo-day"
        if on[j]:
            cls += " is-on"
            if j == 0 or not on[j - 1]:
                cls += " is-s"
            if j == len(days) - 1 or not on[j + 1]:
                cls += " is-e"
        out.append(f'<span class="{cls}"><small>{LETTERS[d.weekday()]}</small><i></i></span>')
    return "".join(out)


def update_duo(text, today):
    u = get_json(DUO_URL)["users"][0]
    cs = (u.get("streakData") or {}).get("currentStreak") or {}
    if cs.get("length") is not None:
        text = sub(r'(data-duo="streak">)[^<]*', rf'\g<1>{num(cs["length"])}', text, "Duolingo streak")
        print(f"  Duolingo streak: {cs['length']}")
    if cs.get("startDate") and cs.get("endDate"):
        start = dt.date.fromisoformat(cs["startDate"])
        end = dt.date.fromisoformat(cs["endDate"])
        text = sub(r'(data-duo="since" data-date=")[^"]*(">)[^<]*',
                   rf'\g<1>{start.isoformat()}\g<2>{short_date(start)}', text, "Duolingo since")
        text = sub(r'(<span class="duo-week" data-duo="week" data-end=")[^"]*(" aria-hidden="true">).*?(</span>\s*<!-- /duo:week -->)',
                   lambda m: m.group(1) + end.isoformat() + m.group(2) + week_html(start, end, today) + m.group(3),
                   text, "Duolingo week")
    if u.get("totalXp"):
        text = sub(r'(data-duo="xp">)[^<]*', rf'\g<1>{num(u["totalXp"])}', text, "Duolingo XP")
        print(f"  Duolingo XP: {u['totalXp']}")
    courses = sorted((c for c in u.get("courses") or [] if c.get("xp", 0) > 0), key=lambda c: -c["xp"])[:5]
    if courses:
        top = courses[0]["xp"]
        rows = []
        for c in courses:
            p = f"{max(c['xp'] / top * 100, .1):.1f}".removesuffix(".0")
            rows.append(f'            <span class="duo-row" style="--p:{p}%"><span>{html.escape(c["title"])}</span><i></i><b>{num(c["xp"])}</b></span>')

        def repl(m):
            body = m.group(2)
            # the Chess row (Elo typed by hand: Duolingo doesn't share it) stays on top while Chess is the current course
            keep = re.search(r'\s*<span class="duo-row duo-row--top">.*?</em></span>', body, re.S)
            chess = keep.group(0) if keep and (u.get("currentCourseId") or "").startswith("CHESS") else ""
            return m.group(1) + chess + "\n" + "\n".join(rows) + "\n          " + m.group(3)

        text = sub(r'(<span class="duo-list" data-duo="courses">)(.*?)(</span>\s*<!-- /duo:courses -->)', repl, text, "Duolingo courses")
    return text


def update_chess(text):
    r = get_json(CHESS_STATS).get("chess_rapid") or {}
    if r.get("last"):
        text = sub(r'(data-chs="rating">)[^<]*', rf'\g<1>{int(r["last"]["rating"])}', text, "Chess rating")
        print(f"  Chess rating: {r['last']['rating']}")
    if r.get("best"):
        text = sub(r'(data-chs="best">)[^<]*', rf'\g<1>{int(r["best"]["rating"])}', text, "Chess best")
    rec = r.get("record") or {}
    total = sum(rec.get(k, 0) for k in ("win", "draw", "loss"))
    if total:
        text = sub(r'(data-chs="rate">)[^<]*', rf'\g<1>{round(rec.get("win", 0) / total * 100)}%', text, "Chess win rate")
        for k in ("win", "draw", "loss"):
            v = int(rec.get(k, 0))
            text = sub(rf'(data-chs="{k}">)[^<]*', rf'\g<1>{num(v)}', text, f"Chess {k}")
            text = sub(rf'(data-chs-bar="{k}" style="--n:)[^"]*', rf'\g<1>{v}', text, f"Chess {k} bar")
    archives = get_json(CHESS_ARCHIVES).get("archives") or []
    if archives:
        # only follow archive links on Chess.com's own API, never a URL a spoofed response names
        if not str(archives[-1]).startswith(CHESS_ARCHIVES.rsplit("/", 1)[0] + "/"):
            raise ValueError(f"unexpected Chess.com archive URL: {archives[-1]!r}")
        games = get_json(archives[-1]).get("games") or []
        last = max((g.get("end_time", 0) for g in games), default=0)
        if last:
            d = dt.datetime.fromtimestamp(last, TZ).date()
            text = sub(r'(data-chs="last" data-date=")[^"]*(">)[^<]*',
                       rf'\g<1>{d.isoformat()}\g<2>{short_date(d, year=False)}', text, "Chess last game")
    return text


def main():
    text = original = INDEX.read_text(encoding="utf-8")
    today = dt.datetime.now(TZ).date()
    for name, fn in (("Duolingo", lambda t: update_duo(t, today)), ("Chess.com", update_chess)):
        try:
            text = fn(text)
        except Exception as e:  # keep the last good numbers if an API is down
            print(f"  ! {name} skipped: {e}", file=sys.stderr)
    if text != original:
        INDEX.write_text(text, encoding="utf-8")
        print("index.html updated")
    else:
        print("No changes")


if __name__ == "__main__":
    main()
