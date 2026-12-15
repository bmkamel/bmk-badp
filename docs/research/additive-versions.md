# Pattern: additive versions for generated apps

Captured 2026-12-14 for the prompt → preview → edit loop (PR 191).

## The pattern

Every edit creates a new version. No version is ever overwritten, and restoring an earlier version adds a new one instead of deleting later history.

| Source | What it says | License |
|---|---|---|
| [Dyad versioning guide](https://www.dyad.sh/docs/guides/versioning) | "Every version in Dyad is essentially a git commit." Restore works "similar to a `git revert`" and "Dyad's versioning system is always additive." | Apache-2.0 for the main code; `src/pro` is FSL-1.1-Apache-2.0 ([repository](https://github.com/dyad-sh/dyad)) |
| [Lovable project history](https://docs.lovable.dev/features/projects/history) | "Every change Lovable makes to your project creates a version automatically." After a revert, later changes "stay in the project chat and can be reapplied." | Proprietary product. Only the public documentation was read; no code was used. |

BADP takes only the idea. No code was copied from either project.

## How BADP applies it

- An edit is a new `chat_tasks` row linked to the version it edits (`versionOf`). The base version's stored preview is never written again.
- The bounded editor changes one visible element. An edit it cannot apply is refused, not guessed.

## How BADP tests it

`test/chat-versions.test.mjs` asserts four things:
- the original preview is byte-identical after an edit
- the new version differs only in the edited element
- both versions report their real review state
- the link to the base version is returned by the API

## Restore as a new version (implemented)

The restore step is now implemented in `preview/chat.mjs`, keeping the pattern additive: restoring an earlier version adds a new version with that version's preview byte-for-byte and never overwrites or deletes any existing version.

- A restore is `POST /api/chat` with `restoreOf: <versionId>`. It stores a `{versionOf, restore:true}` link in the same `attachment_text` column the edit loop uses, so no schema change is needed.
- During execution the runner loads the linked version's latest preview artifact and re-saves its HTML verbatim as the new version. The linked version's stored preview is never written again.
- The base must be an existing version in review; an invalid base, a combined edit+restore request, or an attachment is refused rather than guessed. A restore of a restored version reproduces the original content.

Only the idea is taken from Dyad and Lovable (documented above); no code was copied from either project.

`test/chat-restore-version.test.mjs` asserts it the way the pattern prescribes — by byte comparison of all three previews: restoring version 1 after version 2 adds version 3 with version 1's content and leaves version 2 intact, with the lineage link returned by the API. The locked test fails on the base revision and passes on the candidate, and the whole repository suite passes.
