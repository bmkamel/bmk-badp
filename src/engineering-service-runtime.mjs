import {d1EngineeringLease} from './d1-engineering-lease.mjs';
import {d1SkillAudit} from './d1-skill-audit.mjs';
import {d1ProjectKnowledge} from './d1-project-knowledge.mjs';
import {createProjectKnowledge} from './project-knowledge.mjs';
import {createQualifiedSkillEvidence} from './qualified-skill-evidence.mjs';
import {createLeasedSkillRuntime} from './leased-skill-runtime.mjs';
import {readFreeCapacity} from './d1-provider-capacity.mjs';
// Composition for trusted host callers only. No public execution endpoint.
export function createEngineeringServices({db,projects,loadEvidence,runner,configuredProviders}={}){
 const knowledge=createProjectKnowledge({store:d1ProjectKnowledge(db)});
 const runtime=createLeasedSkillRuntime({leases:d1EngineeringLease(db),projects,verification:createQualifiedSkillEvidence({load:loadEvidence}),runner,audit:d1SkillAudit(db)});
 return Object.freeze({knowledge,runtime,async capacity(options={}){return readFreeCapacity({db,configured:configuredProviders,requiredCalls:options.requiredCalls,requiredUnits:options.requiredUnits});}});
}
