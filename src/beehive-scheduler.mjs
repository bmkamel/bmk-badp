// Beehive scheduler — pure, deterministic planning for running several
// bounded self-development tasks in parallel, one per specialty, without ever
// weakening a gate or racing on main.
//
// The autonomous director historically assigns ONE task per cycle. To develop
// faster ("like a beehive") several lanes must run at once. The only way that
// is safe on a single default branch is to guarantee the concurrent tasks
// never touch the same files, so their pull requests cannot conflict with each
// other and each still passes the independent review gate on its own head.
//
// This module decides *which* candidate tasks may run together and *which
// provider* each lane uses, so the model-call load is spread across the free
// providers and capped. It performs no I/O and starts nothing: the workflow
// uses its output to fan out one branch + one gated PR per lane.

const isPath = p => typeof p === 'string' && p.length > 0;

// A candidate's file surface: the distinct set of repository paths its change
// would touch. Two lanes are compatible only when their surfaces are disjoint.
function surface(candidate) {
  if (!candidate || !Array.isArray(candidate.files) || candidate.files.length === 0) return null;
  if (!candidate.files.every(isPath)) return null;
  return new Set(candidate.files);
}
const disjoint = (a, b) => { for (const x of a) if (b.has(x)) return false; return true; };

// Plan one wave of parallel lanes.
//   candidates: [{id, kind, files:[paths], priority?}] in the order the
//     director proposed them; higher priority first, ties keep input order.
//   laneWidth: maximum concurrent lanes this wave (the global concurrency cap).
//   providers: free provider ids to spread load over, in preference order.
//   lockedFiles: paths already claimed by in-flight work (open PRs / running
//     assignments); a candidate touching any of them is deferred.
// Returns {lanes, deferred}: lanes are file-disjoint from each other and from
// lockedFiles, capped at laneWidth, each tagged with a round-robin provider.
export function planBeehive({candidates, laneWidth = 2, providers = [], lockedFiles = []} = {}) {
  const lanes = [];
  const deferred = [];
  const width = Number.isInteger(laneWidth) && laneWidth >= 1 ? laneWidth : 1;
  const locked = new Set((Array.isArray(lockedFiles) ? lockedFiles : []).filter(isPath));
  const claimed = []; // surfaces of lanes already admitted this wave

  const ordered = (Array.isArray(candidates) ? candidates : [])
    .map((c, i) => ({c, i}))
    .sort((a, b) => (Number(b.c?.priority ?? 0) - Number(a.c?.priority ?? 0)) || (a.i - b.i))
    .map(x => x.c);

  const seen = new Set();
  for (const candidate of ordered) {
    const id = candidate?.id;
    if (id == null || seen.has(id)) { deferred.push({id: id ?? null, reason: 'invalid_or_duplicate_id'}); continue; }
    seen.add(id);
    const s = surface(candidate);
    if (!s) { deferred.push({id, reason: 'no_file_surface'}); continue; }
    if (!disjoint(s, locked)) { deferred.push({id, reason: 'surface_locked'}); continue; }
    if (lanes.length >= width) { deferred.push({id, reason: 'lane_cap_reached'}); continue; }
    if (!claimed.every(prev => disjoint(s, prev))) { deferred.push({id, reason: 'surface_collision'}); continue; }
    claimed.push(s);
    lanes.push({
      id, kind: candidate.kind, files: [...s],
      provider: providers.length ? providers[lanes.length % providers.length] : null,
    });
  }
  return {lanes, deferred};
}

// Serialized merge admission: even though lanes are file-disjoint, merges to
// main are admitted one surface at a time so a lane never merges while another
// lane with an overlapping surface is mid-merge (defends against human PRs and
// late-added files too). `mergingFiles` are the paths of the merge in flight.
export function canMergeNow({files, mergingFiles = []} = {}) {
  const s = new Set((Array.isArray(files) ? files : []).filter(isPath));
  if (s.size === 0) return false;
  const inflight = new Set((Array.isArray(mergingFiles) ? mergingFiles : []).filter(isPath));
  return disjoint(s, inflight);
}
