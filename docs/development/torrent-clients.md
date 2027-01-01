# Built-in rqbit and external torrent clients

**Status — proposed.** [Acquisition](acquisition.md) documents the current
implementation. The rqbit experiments below ran independently of Mihako.

## Product decision

Ship **rqbit as the only built-in torrent client** on desktop and in the server
image. Replace bundled qBittorrent. Keep qBittorrent as an external option.
Future clients such as Transmission would also be external.

On a fresh installation, users select a media directory and can start a download.
Mihako manages the local process, session, credentials and paths. External mode
shows the provider's connection settings and any necessary path mapping. Keep
one active client per backend. A desktop connected to a remote backend uses
that backend's downloader.

The [rqbit CLI release](https://github.com/ikatson/rqbit/releases/tag/v9.1.0)
includes standalone binaries for Windows x64, macOS Universal and Linux amd64
and arm64. Its HTTP API supports the file selection workflow. This lets Mihako
reuse a complete engine without maintaining native bindings, a custom torrent
daemon or a separate management service for the user to configure.

## Responsibilities

| Owner | Responsibility |
| --- | --- |
| Downloads | Episode requests, transfer records, submission recovery, verified file completion and import |
| TorrentClients | Active client, connection generation, client reuse and normalized operations |
| rqbit integration | One backend-owned process, private session directory, local API and protocol translation |
| External integrations | Provider settings, credentials, protocol translation and provider-specific ownership checks |
| Resources | Apply path exclusions consistently during scanning, monitoring and targeted refresh |

Keep [TorrentConnection and TorrentClient](../../apps/server/src/modules/acquisition/torrent-clients/public.ts).
Downloads continues to call `withClient(generation, operation)`. The rqbit
runtime starts when the backend activates built-in mode, restores transfers
even before the first UI request and stops on backend shutdown or client switch.
Closing a cached API client only releases that handle. One rqbit-specific
runtime is sufficient.

Bind the management API to loopback, restrict access to Mihako and verify the
child is ready before accepting operations. Keep the instance identity stable
across ordinary process restarts and port changes. Rotate the generation when
switching instances, accounts or resetting session data. Reconcile saved tasks
after a crash before allowing another submission. Bound restart attempts and
distinguish requested shutdown from unexpected exit.

## Transfer ownership

Reuse [acquisition_transfers](../../apps/server/src/modules/acquisition/downloads/infrastructure/schema.ts)
as the durable record. Several episode requests can share one season-pack
transfer. The existing unique index limits owned transfers to one per connection
generation and hash. A separate binding database would duplicate that state.

- **Built-in rqbit.** Give each transfer a stable, unique directory derived from
  its internal identity. Match the private instance generation, torrent identity
  and expected output directory against the saved transfer. Reject conflicting
  paths and ambiguous matches. Persist the intended association before sending
  the request so a restart can recover an accepted submission.
- **External qBittorrent.** Keep verifying the category and ownership tag.
  A user can delete a managed torrent and add the same hash independently.
  Treat a missing or conflicting marker as an external task.

Make external markers provider-specific evidence. Remove the universal
requirement that each engine store and return an `ownerKey` once both paths
can verify ownership. A hash match alone never authorizes changes, deletion or
import. Preserve existing markers and transfer records during upgrades.

## Direct downloads and scan exclusions

Let rqbit write to the final location. Keep incomplete files out of the library
by controlling which paths Resources can index. This avoids a second file tree,
copying or moving completed files, and changing the paths used for seeding.

The [scanner](../../apps/server/src/modules/resources/library/infrastructure/scanner.ts)
recognizes video extensions. The [watcher](../../apps/server/src/modules/resources/library/infrastructure/filesystem-watcher.ts)
waits for writes to settle. A paused or preallocated file can satisfy both
checks while still missing pieces. rqbit can also create unselected files.

1. Before submitting, persist the transfer and exclude its dedicated directory.
   Never hide the shared work directory containing existing episodes. Keep the
   exclusion active until the manifest and paths have been verified.
2. Derive a local visibility index from durable transfer and import records,
   keyed by resource scope and normalized relative path. Rebuild it before
   initial scanning and before resuming writes. Scans must work while the
   downloader is offline. Resources only needs a path predicate.
3. Within a managed directory, allow individually verified files. Keep unknown,
   incomplete and unselected files hidden. Apply the same rule to full scans,
   filesystem events, incremental updates and targeted refreshes. Recheck
   visibility before publishing results from an in-flight scan.
4. Check ownership, selection, stable transfer state, per-file completion,
   path containment, size and file version. Once a video and its required
   sidecars are ready, allow those paths and request the existing targeted
   refresh. Retain the existing catalog association checks. A later selection
   expansion must keep completed episodes visible.
5. On cancellation, disappearance or failed submission, retain exclusions for
   leftover partial files until they are removed or verified. Resolve leftovers
   before deleting the last record needed to rebuild their exclusions.

For example, a pack can expose episode 1 while episode 2 is downloading and
episode 3 is unselected. Restarting Mihako during episode 2 must yield the same
library contents. This exclusion only affects Mihako's index. Other applications
watching the same directory can still see the files.

Replace the [unconditional staging check](../../apps/server/src/modules/acquisition/downloads/application/destination.ts)
with a check for a reliable isolation strategy. Keep separate staging for
external clients where available. Allow scan exclusions only when Mihako can
identify all affected paths before writes begin. A shared external client can
also create unrelated tasks outside Mihako's control. Retain staging requirements
where those writes could expose partial files to the library.

## Submission and recovery

Keep the durable write before `add()` and read back the task after acceptance.
Apply the same outcome rules to [ordinary submissions](../../apps/server/src/modules/acquisition/downloads/transfers/submission.ts)
and [season-pack additions and expansions](../../apps/server/src/modules/acquisition/downloads/transfers/selected-files.ts).

| Outcome | Action |
| --- | --- |
| Confirmed unsent | Retry transient failures with backoff. Surface invalid input immediately. |
| Rejected | Show the reason. Wait for corrected credentials, input or a different release as appropriate. |
| Delivery unknown | Query the original task and selection. After a bounded confirmation window, show a recovery action. Elapsed time alone cannot authorize resubmission. |
| Read failed | Keep the last observation as stale. Retry the read. |
| Previously bound task missing | Respect removal and require explicit recovery. |
| Import failed | Retry verification or import independently of submission. |

Preserve explicit adapter outcomes. In the current [qBittorrent adapter](../../apps/server/src/integrations/qbittorrent/client.ts),
local selection validation can throw `not-sent` after the wrapper marks the
action started. Reclassifying that as `unknown` can leave a request waiting
for a task that was never submitted. Cover this case with a regression test.

## Adapter changes

- Resolve v1 and v2 hashes inside each adapter. Remove the truncated v2 lookup
  assumption from batch discovery and selected-file reconciliation. Check stored
  hash formats before extending support to pure v2.
- Express selection as file indices and selected flags. Keep raw priorities
  inside adapters. rqbit replaces the full selection, so merge additions with
  the verified current set under the existing single-writer rule and read back
  the result. Preserve external priority choices.
- Expose capabilities for metadata preview, initial selection, expansion and
  supported torrent formats. Reject unsupported sources before submission.
- Provide pause, resume and task removal for managed transfers. Distinguish
  removing a task from deleting files. Check shared episode references first.

## Evidence and release checks

Local macOS ARM64 tests used [rqbit v9.1.0](https://github.com/ikatson/rqbit/tree/v9.1.0)
and a loopback libtorrent seed with generated files.

| Scenario | Observed result |
| --- | --- |
| v1 torrent and magnet preview | Returned a manifest without adding a task |
| Select one file, then add the second after completion | Both files matched the originals byte for byte and the selection survived restart |
| Hybrid torrent | Download succeeded using the v1 hash |
| Pure v2 torrent and magnet | Both rejected. See [session handling](https://github.com/ikatson/rqbit/blob/v9.1.0/crates/librqbit/src/session.rs). |
| Interrupted download | Ordinary persistence recovered the observed progress. With `--fastresume`, one run reported zero progress after restart. Leave it disabled initially. |
| Requested SIGTERM | Observed exit code 1 and a cancellation message. Fast resume also produced a flush warning. |

Before switching the default, test end-to-end subscription and manual downloads,
partial pack visibility, subtitles, duplicate submissions, offline scans, process
crashes, rechecks, cancellation and external task replacement. Exercise public
peer discovery separately from loopback transfers. Verify packaged startup,
shutdown and upgrades on Windows x64, macOS arm64, Linux x64 and both server
image architectures. Log process and recovery outcomes without credentials or
private source URLs.

For existing deployments, preserve external qBittorrent settings. Provide a
transition for bundled users to finish existing transfers or keep their existing
instance as an external client before retiring the bundled service, installer
options, initialization scripts and credential mounts. Keep old session data
and volumes until the user explicitly removes them. Switching engines must not
silently re-add active torrents or claim files from the previous instance.
