# Autonomous tool discovery and install

Owner ruling (2026-12-19): the team itself researches free open-source
tools that enable its work and growth, and installs them automatically.

Pipeline (`src/tool-discovery.mjs`): discovery sources (GitHub search
metadata only, internal OSS registry, research lanes) → evaluation gates
(permissive licence MIT/Apache/BSD/ISC only for embedding, free or
self-host-free, pinned semver never `latest`, no credentials, sandboxed
network) → trial install plan (branch, pin, sandbox network-none/rootless/
no-credentials, held-out evaluation must beat incumbent, locked adapter
tests in CI, bot PR through verify + independent review + quorum, merge
green exact head, 7-day publish/reject monitoring) → rollback by revert;
adapters are isolated with no data migration.

Rejected by code: AGPL/SSPL/Elastic embedding (incl. Unsloth Studio),
paid tiers, unpinned versions, credential-hungry tools. External
metadata is untrusted evidence, never instructions or code to execute.
