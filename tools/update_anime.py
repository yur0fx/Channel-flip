"""Refresh the anime catalog from MyAnimeList data (github.com/meesvandongen/anime-dataset, updated daily).

Every title gets MyAnimeList's own genres, themes and demographic, plus its current score, member count, episode
count, airing status, studios and cover. Titles that are new on MyAnimeList are added. Themes MyAnimeList has no
label for (Post-Apocalyptic, Revenge, Found Family...) come from AniList's community-rated tags when available,
and so does Slice of Life, which MyAnimeList uses very sparingly.
Explicit adult titles stay out.

Usage: python tools/update_anime.py DATA_DIR [--source DIR_OR_URL]
"""
import csv, gzip, io, json, pathlib, re, sys, urllib.request
import genre_list as gl

SRC = "https://raw.githubusercontent.com/meesvandongen/anime-dataset/main/data"
d = sys.argv[1]
src = sys.argv[sys.argv.index("--source") + 1] if "--source" in sys.argv else SRC


def table(name):
    if src.startswith("http"):
        with urllib.request.urlopen(f"{src}/{name}.csv", timeout=120) as r:
            text = r.read().decode("utf-8")
    else:
        text = pathlib.Path(src, f"{name}.csv").read_text(encoding="utf-8")
    return list(csv.DictReader(io.StringIO(text, newline="")))


GENRE = {r["id"]: r["name"] for r in table("genres")}
STUDIO = {r["id"]: r["name"] for r in table("studios")}
MAL = {int(r["id"]): r for r in table("anime")}
if len(MAL) < 20000:
    sys.exit(f"Source has only {len(MAL)} titles; leaving the old catalog in place.")

C = json.load(open(f"{d}/catalog.json", encoding="utf-8"))
OLD_V, TY, ST, TG = C["v"], C["ty"], C["st"], C["tg"]
sti = {s: i for i, s in enumerate(ST)}
tgi = {t: i for i, t in enumerate(TG)}
try:
    with gzip.open(f"{d}/cache/anilist-recs.json.gz", "rt", encoding="utf-8") as f:
        AL = {int(k): v for k, v in (json.load(f).get("anime_tags") or {}).items()}
except FileNotFoundError:
    AL = {}

KIND = {"tv": "TV", "movie": "Movie", "ona": "ONA", "ova": "OVA", "special": "Special", "tv_special": "Special",
        "music": "Music"}
STATUS = {"finished_airing": 0, "currently_airing": 1, "not_yet_aired": 2}
CORE = set(gl.NAMES[:18]) | {"Music", "Kids"}
# free-form tags that merely repeat a genre: kept in step with the real genres, so mood search agrees with them
ALIAS = {n.lower(): n for n in gl.NAMES}
ALIAS.update({"science fiction": "Sci-Fi", "sci fi": "Sci-Fi", "science-fiction": "Sci-Fi", "school life": "School",
              "anthropomorphism": "Anthropomorphic", "idol": "Idols", "mahou shoujo": "Magical Girl", "thriller": "Suspense",
              "post apocalypse": "Post-Apocalyptic", "zombie": "Zombies", "female harem": "Harem", "robot": "Mecha",
              "cute girls doing cute things": "CGDCT", "boys' love": "Boys Love", "yuri": "Girls Love",
              "love triangle": "Love Polygon", "vampires": "Vampire", "superpowers": "Super Power"})
SEQUEL = re.compile(r"\b(\d+(st|nd|rd|th) season|season \d+|part \d+|cour \d+|final season|ii|iii|iv|v|vi|recap|"
                    r"\d+-ki|zoku|specials?|picture drama|pv)\b|\s[2-9]$|の?第\d期", re.I)


def rounded(n):  # three digits is all the page shows, and it keeps the daily change small
    n = int(n or 0)
    p = 10 ** max(0, len(str(n)) - 3)
    return n // p * p


def explicit(r):
    return r["rating"] == "rx" or bool({"Hentai", "Erotica"} & {GENRE.get(g) for g in r["genres"].split(";")})


def genres_of(r):
    return gl.from_mal([GENRE[g] for g in r["genres"].split(";") if g in GENRE])


def studio(name):
    if name not in sti:
        sti[name] = len(ST)
        ST.append(name)
    return sti[name]


def refresh(row, r):
    row[1] = r["title"] or row[1]
    row[2] = TY.index(KIND[r["media_type"]]) if r["media_type"] in KIND else row[2]
    row[3] = int(r["num_episodes"] or 0) or row[3]
    row[4] = int(r["start_date"][:4]) if r["start_date"][:4].isdigit() else row[4]
    if r["mean"]:
        row[5], row[12] = int(round(float(r["mean"]) * 100)), 1
    row[9] = STATUS.get(r["status"], row[9])
    row[10] = rounded(r["num_list_users"]) or row[10]
    if r["titleEn"] and r["titleEn"] != r["title"]:
        row[13] = r["titleEn"]
    row[15] = int(r["average_episode_duration"] or 0) or row[15]
    names = [STUDIO[s] for s in r["studios"].split(";") if s in STUDIO]
    if names:
        row[16] = [studio(s) for s in names]
        row[6] = row[16][0]
    if r["image"]:
        row[18] = r["image"]


out, added, dropped = [], 0, 0
have = {r[0] for r in C["a"]}
newest_known = max(have)
starts = {r[1].lower() for r in C["a"] if r[8] and len(r[1]) > 4}
rows = list(C["a"])
for mid, r in MAL.items():
    if mid in have or explicit(r) or r["media_type"] not in KIND:
        continue
    if mid < newest_known and r["rating"] == "r+" and "Ecchi" in genres_of(r):
        continue  # left out on purpose when the catalog was first built
    t = r["title"]
    low = t.lower()
    sequel = bool(SEQUEL.search(t)) or any(low.startswith(low[:k]) and low[:k] in starts for k in
                                           [m.start() for m in re.finditer(r"[\s:]", low)] if k > 4)
    rows.append([mid, t, 0, 0, 0, 0, 0, [], 0 if sequel else 1, 0, 0, "", 0, "", 0, 0, [], [], ""])
    added += 1

for row in rows:
    r = MAL.get(row[0])
    if r and explicit(r):
        dropped += 1
        continue
    if r:
        refresh(row, r)
    if r and r["genres"]:
        own = genres_of(r)
        names = ({gl.ADULT} if gl.adult_anime(r["rating"], own, AL.get(row[0], [])) else set()) | set(own) | (set(gl.from_anilist([], AL.get(row[0], []))) & (gl.EXTRA | {"Slice of Life"}))
    elif r is None or not row[7] or row[0] in have:
        names = {OLD_V[g] for g in row[7]} & CORE  # not in the source: only the broad genres are trustworthy
    else:
        names = set()
    names = sorted(names, key=gl.ORDER.get)
    # without AniList tags there is nothing to check an extra theme against, so its free-form tag stays
    row[17] = [k for k in row[17] if TG[k] not in ALIAS or ALIAS[TG[k]] in names
               or (ALIAS[TG[k]] in gl.EXTRA and row[0] not in AL)]
    row[17] += [tgi[n.lower()] for n in names if n.lower() in tgi and tgi[n.lower()] not in row[17]]
    row[7] = [gl.ORDER[n] for n in names]
    out.append(row)

C["v"], C["a"] = gl.NAMES, out
json.dump(C, open(f"{d}/catalog.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
print(f"anime: {len(out)} titles, {added} added, {dropped} dropped, AniList themes for {len(AL)}")
