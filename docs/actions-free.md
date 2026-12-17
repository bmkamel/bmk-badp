# GitHub Actions free operation
BADP is public: standard ubuntu-latest runners are free/unlimited. The $6 Dec budget was consumed account-wide, principally private repos (ai-workplace, bmk-smart-erp) beyond included minutes, not BADP larger/macOS/Windows runners (audit: all ubuntu-latest).
Rules: standard runners only; concurrency cancel-in-progress on PR workflows; paths filters; timeouts <=15m; artifact retention <=7d; no macOS/Windows/larger runners; private-repo CI minimal (required checks only, cancel superseded).
Workflow patch: docs/actions-free-workflow.patch
