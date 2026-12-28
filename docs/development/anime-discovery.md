# M10.1 Anime discovery API probes

The [Discover architecture](architecture.md#discover) describes the current
implementation. These dated probes record the evidence used when choosing provider
filters and endpoints.

Anonymous requests from the development machine on 2026-12-24 UTC.
Samples used five results per page, fall 2026 and winter 2027. Counts
and rankings are observations that may change. No account or library data
was used. Rate limits were not stress-tested.

| Preset | AniList | Bangumi | MAL via Tenrai v1 |
| --- | --- | --- | --- |
| This season and next season | Native season and seasonYear | Calendar quarter by premiere date | Explicit season path |
| Trending | TRENDING_DESC | No verified equivalent | No verified equivalent |
| Popular | POPULARITY_DESC | heat | top/anime?filter=bypopularity |
| Highly rated | SCORE_DESC | rank with positive ranks only | top/anime |
| Browse all | Omit search | Empty keyword | anime without q |

Keep discovery cards independent of user state. Use provider identity for
detail navigation. Expose only combinations supported by the selected source.

## AniList

POST https://graphql.anilist.co with a JSON query. The following query
reproduces the combined filter test.

```graphql
{
  Page(page: 1, perPage: 5) {
    pageInfo { hasNextPage }
    media(type: ANIME, isAdult: false, sort: POPULARITY_DESC,
      season: FALL, seasonYear: 2026, genre_in: ["Action"],
      format: TV, status: RELEASING) {
      id title { romaji } coverImage { large }
      season seasonYear format status genres episodes
      popularity trending averageScore
    }
  }
}
```

- All five rows matched all combined filters. Separate season queries
  returned the requested season and year, including WINTER 2027.
- Without seasonal or other optional filters, popularity pages 1 and 2
  had ten distinct IDs in descending popularity order. Use hasNextPage.
- TRENDING_DESC yielded 151, 122, 114, 113 and 92. SCORE_DESC returned
  five scores of 90. SEARCH_MATCH with search "Naruto" returned ID 20 first.
- GenreCollection returned 19 entries. Keep content policy separate from
  genre availability.

## Bangumi

POST https://api.bgm.tv/v0/search/subjects?limit=5&offset=0 with a
descriptive project User-Agent and JSON body.

```json
{
  "keyword": "",
  "sort": "heat",
  "filter": {
    "type": [2],
    "nsfw": false,
    "air_date": [">=2026-10-01", "<2027-01-01"]
  }
}
```

- The fall window reported 218 results. Moving both boundaries forward
  three months returned 116. Unknown premiere dates can be missed.
- Removing air_date returned 29,256 results. Offsets 0 and 5 gave ten
  distinct IDs with decreasing collection totals. Use total, limit and offset.
  Collection volume does not measure recent trends.
- With sort match and keyword 火影忍者 the API reported 27 results.
- Adding tag ["TV", "战斗"] to the fall query returned 59 results.
  Two of the first five had platform WEB. GET /v0/subjects with type=2,
  platform=1, year=2026 and month=10 also returned mixed platforms.
  Offer tag search separately. Leave strict format and airing status disabled
  until verified.
- Unfiltered rank sorting returned five rank-zero entries. With sort rank
  and filter.rank [">0"], the returned ranks were 1 through 5.
  Raw score sorting surfaced five unranked tens. Adding filter.rating_count
  [">=500"] produced scores of 9.2 to 9.1. Prefer the provider ranking
  to imposing a custom vote threshold.

## MyAnimeList via Tenrai v1

[Jikan discontinued its hosted API on October 1, 2026](https://github.com/jikan-me/jikan-rest/issues/613).
The old default failed before an HTTP response. These results apply only to
[Tenrai](https://api.tenrai.org/llms.txt), a separate service with Jikan v4
response compatibility. No deployment settings were changed. The public
limits documented at probe time were 4 requests/second and 120/minute.

All 17 anonymous GET probes against https://api.tenrai.org/v1 returned 200.
List samples used limit=5. The 13 anime lists and three detail-related
responses passed the existing MyAnimeList adapter's TypeBox schemas.
The genre directory was inspected separately. This did not test the full UI.

- /anime without q reported 30,994 works. With q=Naruto it returned 31,
  led by MAL ID 20. /genres/anime returned 78 entries including Action (1).
- /top/anime returned descending scores from 9.24 to 9.05. With
  filter=bypopularity, pages 1 and 2 contained ten distinct IDs with
  descending members. Totals differed (30,991 vs 30,994). Use
  pagination.has_next_page and deduplicate by MAL ID.
- /seasons/now and /seasons/2026/fall reported 158 works with the same
  first five IDs. /seasons/2027/winter reported 95. The first pages were
  in descending member order. /seasons/upcoming included October 2027
  and unknown dates, so use an explicit quarter for next season.
- /seasons/2026/fall?filter=tv&status=airing&genres=1 returned 11 matches.
  All five samples were airing Action TV series. The same IDs appeared
  with /anime?year=2026&season=fall&type=tv&status=airing&genres=1&order_by=members&sort=desc.
  /seasons/2027/winter?filter=tv&status=upcoming reported 70 works.
- /anime?start_date=2026-10-01&end_date=2026-12-31&type=tv&genres=1&order_by=members&sort=desc
  reported 23 matches, including ongoing and completed shows.
- /anime/20, /anime/20/episodes?page=1 and /anime/20/relations returned
  Naruto details, 100 episodes on the first page and five relation groups.

Treat filters as endpoint-specific. Do not assume other Jikan-compatible
installations support Tenrai's query extensions.
