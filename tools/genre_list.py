"""The site's genre list, read from assets/genres.js so the pages and the data scripts always agree."""
import json, pathlib

_t = (pathlib.Path(__file__).resolve().parent.parent / "assets/genres.js").read_text(encoding="utf-8")
_d = json.loads(_t[_t.index("window.CF_GENRES = ") + 19:].rstrip().rstrip(";"))
NAMES = [g[0] for grp in _d["groups"] for g in grp["g"]]
ORDER = {n: i for i, n in enumerate(NAMES)}
EXTRA = set(_d["extra"])
BROAD = set(_d["broad"])
ADULT = "Adult 18+"
# Adult means graphic violence, horror or grown-up themes. Fanservice doesn't qualify a title, and explicit
# titles are never in the catalog at all.
NOT_ADULT = {"Ecchi", "Kids", "CGDCT", "Harem"}


def adult_anime(rating, names):
    """rating is MyAnimeList's: r = 17+ (violence), r+ = 17+ with nudity."""
    n = set(names)
    if n & NOT_ADULT or {"School", "Romance"} <= n:
        return False
    grown = {"Gore", "Adult Cast", "Organized Crime"}
    return (rating == "r" and bool(n & grown)) or (rating == "r+" and bool(n & (grown | {"Horror", "Psychological"})))


def adult_manga(names, tags, kind="Manga"):
    """AniList gives manga no age rating, so go by its community-rated tags. Korean and Chinese comics don't carry
    Seinen/Josei labels, so for those it's enough that nothing marks them as being for or about younger people."""
    n, graphic = set(names), bool(set(tags) & {"Gore", "Body Horror", "Torture", "Cannibalism", "Drugs"})
    if kind in ("Manhwa", "Manhua"):
        young = {"Shounen", "Shoujo", "School", "Boarding School", "Teen Cast", "Child Cast", "Childcare"}
        return not n & (NOT_ADULT | young) and (graphic or {"Adult Cast", "Horror"} <= n)
    return not (n & NOT_ADULT or {"School", "Romance"} <= n) and bool(n & {"Seinen", "Josei", "Adult Cast"}) \
        and graphic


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
