// BMK Nexus pilot policy. Pure functions: this module does not run agents or deploy.
const freeze = Object.freeze;
export const nexusRoles = freeze(Object.fromEntries(Object.entries({
  lead: ['Plan from Project Vision, Blueprint and RTM; assign a single owner and file scope; coordinate handoffs.','task-card'],
  research: ['Compare public SAP Help and Oracle Docs with licensed project references. Cite sources, document applicability, and do not copy proprietary designs or seek nonpublic access.','reference-brief'],
  architect: ['Reuse the modular monolith, shared accounting engine, and scoped APIs; map documents, contracts and dependencies.','design-review'],
  accounting: ['Review expected journal entries, currencies, rounding, reversals and period controls; map IFRS or IPSAS only where applicable. Flag decisions requiring a qualified human.','accounting-review'],
  finance: ['Implement ledger, subledger, treasury, closing and consolidation work packages.','candidate'],
  operations: ['Implement procurement, sales and inventory cycles and their accounting events.','candidate'],
  platform: ['Implement tenant and company boundaries, roles, SaaS platform services and shared controls.','candidate'],
  experience: ['Implement bilingual AR/EN mobile flows, RTL, accessibility and existing theme compatibility.','candidate'],
  qa: ['Independently verify end-to-end flows, negative cases, migration replay and rollback in a sandbox.','test-evidence'],
  controls: ['Independently verify data scope, permission enforcement and auditability using defensive tests.','controls-review'],
  release: ['Verify evidence matches the exact candidate. Hand off production change for separate approval.','release-check'],
}).map(([id,[mission,output]])=>[id,freeze({mission,output})])));

const repo = 'bmkamel/bmk-smart-erp';
const implementers = new Set(['finance','operations','platform','experience']);
const sha = s => typeof s === 'string' && /^[0-9a-f]{40}$/.test(s);
const id = s => typeof s === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_.:-]{0,127}$/.test(s);
const path = s => typeof s === 'string' && /^(src|test|tests|docs|drizzle)\/[A-Za-z0-9_./-]+$/.test(s) && s.split('/').every(p=>p && p!=='.' && p!=='..');
const digest = s => typeof s === 'string' && /^[0-9a-f]{64}$/.test(s);

export function createNexusTicket({taskId,baseSha,requirements,paths,implementerRole,accountingImpact}={}) {
  if (!id(taskId) || !sha(baseSha) || !Array.isArray(requirements) || !requirements.length || !requirements.every(id) ||
      !Array.isArray(paths) || !paths.length || !paths.every(path) || !implementers.has(implementerRole) || typeof accountingImpact !== 'boolean')
    throw new Error('invalid_nexus_ticket');
  return freeze({taskId,repository:repo,baseSha,requirements:freeze([...new Set(requirements)]),
    paths:freeze([...new Set(paths)]),implementerRole,accountingImpact,mode:'sandbox',productionAllowed:false});
}

// Evidence must be supplied by the trusted BADP runner/reviewer service, not by candidate code.
// This function validates the handoff, not the authenticity of reviewers or artifact contents.
export function gateNexusCandidate(ticket,{candidateSha,author,changedPaths,evidence}={}) {
  const fail = reason => freeze({status:'blocked',reason,productionAllowed:false});
  if (ticket?.repository !== repo || ticket?.mode !== 'sandbox' || typeof ticket.accountingImpact !== 'boolean' ||
      !sha(ticket.baseSha) || !sha(candidateSha) || candidateSha===ticket.baseSha || !id(author) ||
      !Array.isArray(ticket.paths) || !Array.isArray(changedPaths) || !changedPaths.length ||
      !changedPaths.every(p=>path(p)&&ticket.paths.includes(p)) || !Array.isArray(evidence)) return fail('invalid_candidate');
  const required = ['qa','controls',...(ticket.accountingImpact?['accounting']:[])];
  const identities = new Set([author.toLowerCase()]);
  for (const role of required) {
    const rows = evidence.filter(e=>e?.role===role);
    const e = rows[0];
    if (rows.length!==1 || e?.status!=='pass' || e.taskId!==ticket.taskId || e.repository!==repo ||
        e.baseSha!==ticket.baseSha || e.candidateSha!==candidateSha || !digest(e.artifactDigest) ||
        !id(e.reviewer) || identities.has(e.reviewer.toLowerCase())) return fail('missing_or_invalid_'+role);
    identities.add(e.reviewer.toLowerCase());
  }
  return freeze({status:'eligible_for_release_review',productionAllowed:false});
}
