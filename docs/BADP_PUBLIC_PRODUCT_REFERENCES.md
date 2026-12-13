# BADP public product references

The competitive learning scan compares documentation, not executable dependencies. These additional repositories are research-only. Reading one never authorizes a design change, service connection, code import, or deployment.

| Public reference | What BADP can compare | Scope |
| --- | --- | --- |
| [Dyad](https://github.com/dyad-sh/dyad) | App-building workflow and local/provider selection | Apache-2.0 applies outside `src/pro`; the scan reads only the public README. |
| [Onlook](https://github.com/onlook-dev/onlook) | Visual editing against running code, with responsive frames | Apache-2.0 for source code; do not copy brand assets or assume third-party asset rights. |
| [GPT Engineer](https://github.com/AntonOsika/gpt-engineer) | Historical natural-language specification and code iteration | MIT; archived precursor, not the source code of the Lovable service or a runtime dependency. |
| [Open Lovable](https://github.com/firecrawl/open-lovable) | An independent chat-to-React example and its preview lifecycle | MIT application code; no scraping, service accounts, or sandbox-provider integration. |

[`bolt.diy`](https://github.com/stackblitz-labs/bolt.diy) remains the comparison for an integrated preview/workbench. Its MIT code license does not cover [commercial WebContainer API usage](https://webcontainers.io/enterprise). Keep that dependency out of BADP unless separately approved.

Keep the existing trusted contract: only fixed capability checks can propose an engineering task. The script reads allowlisted URLs, records static lessons, status and content hashes, and does not feed external text into a model. Interactive browser execution and editable previews need their own test and isolation contracts before promotion to engineering work.
