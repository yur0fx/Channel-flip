"""The site's genre list, read from assets/genres.js so the pages and the data scripts always agree."""
import json, pathlib

_t = (pathlib.Path(__file__).resolve().parent.parent / "assets/genres.js").read_text(encoding="utf-8")
_d = json.loads(_t[_t.index("window.CF_GENRES = ") + 19:].rstrip().rstrip(";"))
NAMES = [g[0] for grp in _d["groups"] for g in grp["g"]]
ORDER = {n: i for i, n in enumerate(NAMES)}
EXTRA = set(_d["extra"])


def _norm(labels, table):
    return sorted({table.get(x, x) for x in labels} & set(NAMES), key=ORDER.get)


def from_mal(labels):
    return _norm(labels, _d["mal"])


def from_anilist(genres, tags=(), limit=8):
    """Genres plus the title's strongest themes. AniList lists tags best-rated first, so keep the first `limit`."""
    themes = [t for t in dict.fromkeys(_d["anilist"].get(t, t) for t in tags) if t in ORDER][:limit]
    return _norm(list(genres) + themes, _d["anilist"])
