# Channel Flip

A free random anime and manga picker. Flip through every anime (`index.html`) or manga (`manga.html`) on MyAnimeList, filter by mood, studio, length and era, describe a mood in your own words, and get recommendations based on any show you love.

It's a static site: two pages plus shared files in `assets/` and data in `data/`. Any free static host works (GitHub Pages, Netlify, Cloudflare Pages).

- `assets/genres.js` is the one genre list, used by both pages and the data scripts. Add or rename genres there.
- `assets/guide.js` is the genre picker and list view, `assets/site.css` the styling.
- `.github/workflows/manga-data.yml` refreshes anime, manga and recommendations every day with the scripts in `tools/`. Raw downloads are kept in `data/cache/`.

## Data and credits

- Catalog, tags and relations: [anime-offline-database](https://github.com/manami-project/anime-offline-database) (ODbL 1.0 / DbCL 1.0). The derived files in `data/` are shared under the same license.
- Anime genres, English titles, scores, member counts, airing status, studios and cover image paths: MyAnimeList, via [meesvandongen/anime-dataset](https://github.com/meesvandongen/anime-dataset).
- Manga catalog, tags, covers and synopses: [AniList](https://anilist.co) via its free GraphQL API, fetched daily.
- Anime synopses load live in the browser from the [Jikan](https://jikan.moe) API.

Not affiliated with MyAnimeList.
