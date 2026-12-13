// Pure scheduling policy: callers must acquire a durable atomic lease before execution.
export function nextIndependentTask({tasks,active}={}){
 if(!Array.isArray(tasks)||!Array.isArray(active))throw Error('invalid_task_queue');
 const valid=t=>t&&typeof t.id==='string'&&typeof t.repository==='string'&&/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(t.repository)&&Array.isArray(t.paths)&&t.paths.length>0&&t.paths.every(p=>typeof p==='string'&&/^(src|test)\/[a-z0-9][a-z0-9-]{0,80}\.mjs$/.test(p));
 if(!active.every(valid))throw Error('invalid_active_scope');
 return tasks.filter(t=>valid(t)&&t.status==='queued'&&Number.isSafeInteger(t.priority)&&!active.some(a=>a.id===t.id||(a.repository.toLowerCase()===t.repository.toLowerCase()&&a.paths.some(p=>t.paths.includes(p))))).sort((a,b)=>a.priority-b.priority||a.id.localeCompare(b.id))[0]??null;
}