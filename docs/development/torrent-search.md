# Built-in and external torrent search

**Status — proposed for [S16](../requirements.md#built-in-torrent-search-s16).**
See [Acquisition](acquisition.md) for the current implementation.

## Product behavior

Enable Nyaa and AnimeGarden on fresh installations. Users can search for a
release, download an episode and subscribe to a series without setting up
Jackett. The backend contacts the public sites directly, so availability
depends on the backend's network access.

Users can enable several search sources at once. Merge the results and send
the selected release to the [one active torrent client](torrent-clients.md).
Changing the downloader leaves the search configuration intact.

| Source | Role | Initial scope |
| --- | --- | --- |
| Nyaa | Built-in search | Query recent releases by title and episode. Collect magnets, info hashes and seeder counts. |
| AnimeGarden | Built-in search | Search by Bangumi subject ID when available, supplement with titles and aliases, and page through older releases. |
| Jackett | Optional external service | Include user-selected indexers, including private trackers. |
| Custom RSS | User-supplied feeds | Keep existing feed subscriptions and process their entries through the same selection rules. |

Additional direct site adapters and external Prowlarr support are future
options. Evaluate them against gaps in release coverage and freshness.

## Search and selection

1. For individual requests and initial subscription discovery, query the
   enabled search providers using the work's existing identity and titles.
   Preserve explicit source choices. For recurring checks, start with the
   bound site or feed and respect the existing subscription fallback rules.
2. Normalize entries and group matching torrent hashes across providers.
   Preserve each observation's source, freshness and download reference.
   Keep distinct releases with similar titles separate. Entries without a
   reliable hash retain their source identity until verified.
3. Apply existing episode recognition, subtitle preferences, quality filters,
   season-pack coverage and seeder policies to the combined candidates.
   Missing seeder counts remain unknown. Preserve the selected source's
   authorization and download reference when resolving the torrent.
4. Return usable results when a provider fails or throttles requests. Report
   partial coverage for failed or truncated queries. A partial miss cannot
   establish that an episode is unavailable or that history is exhausted.

## Integration boundaries

Implement both built-in providers in the TypeScript backend behind the existing
[Sources ports](../../apps/server/src/modules/acquisition/sources/ports.ts).
Reuse the HTTP request scheduler, per-origin cooldowns, cancellation, caching,
public torrent reader and transactional publication of search evidence.
Keep source-specific parsing and credentials in the adapters.

Generalize [source bindings](../../apps/server/src/modules/acquisition/sources/domain/binding.ts)
and search cursors to identify the provider and, where applicable, the
external indexer. Carry an optional Bangumi ID in the query. Scope cached
pages, failures and connection revisions to their source. Preserve existing
Jackett bindings and RSS subscriptions across upgrades.

### Provider checks

| Provider | Observed in sample requests | Implementation consequence |
| --- | --- | --- |
| [Nyaa RSS](https://github.com/nyaadevs/nyaa/blob/master/nyaa/templates/rss.xml) | The [current parser](../../apps/server/src/modules/acquisition/sources/rss/parser.ts) read 75 hashes and seeder counts. With `m=1`, it also read 75 magnets. A second request with `p=2` repeated all 75 entries. | Request magnet links and treat RSS as a recent window. Stop on repeated pages and rely on paginated sources for older releases. |
| [AnimeGarden API](https://github.com/yjl9903/AnimeGarden/blob/main/README.en.md) | Keyword and Bangumi subject queries worked. Two subject pages returned distinct IDs and magnets. The sampled results omitted seeder counts. | Call the JSON API through the shared transport and track page coverage independently. |

## Rollout and acceptance

- Verify fresh desktop and server installs can search, subscribe and download
  through built-in rqbit with both bundled services removed from the setup.
- Compare recent episodes, older series and season packs against the current
  Jackett Nyaa integration. Check title aliases, missing Bangumi IDs, duplicate
  releases, unknown seeder counts and delayed upstream indexing.
- Test a provider outage, throttling and repeated pages. Confirm a healthy
  provider still returns results and an existing subscription keeps its binding.
- Retire bundled Jackett provisioning after existing users can retain their
  indexers through external Jackett or explicitly switch to built-in sources.
  Verify saved RSS feeds, pending downloads and already submitted tasks survive
  the transition.
