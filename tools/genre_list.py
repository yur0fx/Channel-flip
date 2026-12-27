"""The site's genre list, read from assets/genres.js so the pages and the data scripts always agree."""
import json, pathlib

_t = (pathlib.Path(__file__).resolve().parent.parent / "assets/genres.js").read_text(encoding="utf-8")
_d = json.loads(_t[_t.index("window.CF_GENRES = ") + 19:].rstrip().rstrip(";"))
NAMES = [g[0] for grp in _d["groups"] for g in grp["g"]]
ORDER = {n: i for i, n in enumerate(NAMES)}
EXTRA = set(_d["extra"])
BROAD = set(_d["broad"])


def _map(labels, table):
    for x in labels:
        y = table.get(x, x)
        yield from [y] if isinstance(y, str) else y


def _norm(labels, table):
    return sorted(set(_map(labels, table)) & set(NAMES), key=ORDER.get)


def from_mal(labels):
    return _norm(labels, _d["mal"])


def from_anilist(genres, tags=(), limit=14):
    """Genres plus the title's strongest themes. AniList lists tags best-rated first, so keep the first `limit`
    (broad ones, such as Male Lead, come on top of that)."""
    themes = [t for t in dict.fromkeys(_map(tags, _d["anilist"])) if t in ORDER]
    return sorted(set(_norm(genres, _d["anilist"])) | {t for t in themes if t in BROAD}
                  | set([t for t in themes if t not in BROAD][:limit]), key=ORDER.get)
