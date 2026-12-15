#!/usr/bin/env node
// Reads repair context JSON from stdin, prints the plan JSON for the repair lane.
import {planCiRepair} from '../src/ci-repair.mjs';
let buf = '';
process.stdin.on('data', c => buf += c);
process.stdin.on('end', () => {
  const input = buf.trim() ? JSON.parse(buf) : {};
  console.log(JSON.stringify(planCiRepair(input), null, 2));
});
