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

**Next step:** "restore" as a new version. Restoring version 1 after version 2 must add version 3 with version 1's content and leave version 2 intact. Test it the same way: by byte comparison of all three previews.
