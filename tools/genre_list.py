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


DARK = {"Horror", "Psychological", "Adult Cast", "Organized Crime", "War", "Revenge", "Tragedy"}
LIGHT = {"Comedy", "Slice of Life"}
YOUNG = {"Shounen", "Shoujo", "School", "Boarding School", "Teen Cast", "Child Cast", "Childcare"}
# titles added only for the 18+ channel are held to more: no young casts or school settings at all
NOT_EXTRA = {"School", "Boarding School", "Teen Cast", "Child Cast", "Childcare", "Educational"}


def adult_anime(rating, names, tags=[]):
    """rating is MyAnimeList's: r = 17+ (violence), r+ = 17+ with nudity. That alone also covers plenty of ordinary
    action shows, so the title has to be gory, or a dark story about grown-ups, and not a comedy."""
    n = set(names)
    # MyAnimeList misses some gory shows: trust AniList's tag when it's among the strongest and the show isn't for teens
    if set(tags[:6]) & {"Gore", "Torture", "Cannibalism"} and not n & (YOUNG | LIGHT):
        n.add("Gore")
    if rating not in ("r", "r+") or n & NOT_ADULT or {"School", "Romance"} <= n:
        return False
    if "Gore" in n:
        return "Comedy" not in n or "Horror" in n
    if "Comedy" in n:
        return False
    grown, dark = n & {"Adult Cast", "Organized Crime"}, n & {"Horror", "Psychological", "Suspense"}
    return bool(grown and (dark or len(grown) == 2)) or (rating == "r+" and {"Horror", "Psychological"} <= n)


def adult_manga(names, tags, kind="Manga"):
    """AniList gives manga no age rating, so score its community-rated tags, which come strongest first. Graphic
    violence must be there, and count for more when it defines the title; dark themes add up, light ones subtract."""
    n, rank = set(names), {t: i for i, t in enumerate(tags)}
    if n & NOT_ADULT or {"School", "Romance"} <= n:
        return False
    # Korean and Chinese comics don't carry Seinen/Josei labels, so for those just rule out young ones
    if n & YOUNG if kind in ("Manhwa", "Manhua") else not n & {"Seinen", "Josei", "Adult Cast"}:
        return False
    gore = min(rank.get(t, 99) for t in ("Gore", "Torture", "Cannibalism"))
    other = min(rank.get(t, 99) for t in ("Body Horror", "Drugs"))
    base = 2 if gore < 7 else 1 if gore < 99 or other < 8 else 0
    return base > 0 and base + len(n & DARK) - len(n & LIGHT) >= 3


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
