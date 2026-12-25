import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {beehiveLanes} from '../src/beehive-contracts.mjs';

// free-agent-shadow only claims tasks whose lane file is <=60000 bytes
// (editableFiles cap). office-page.mjs grew to 77,922 bytes, silently
// blocking its feature12/feature13 tasks. Guard every lane file here so a
// lane can never starve unnoticed again; split the file instead.
test('every beehive lane file stays within the editable-file cap',()=>{
 for(const [lane,paths] of Object.entries(beehiveLanes))
  for(const path of paths){
   const bytes=Buffer.byteLength(readFileSync(path,'utf8'));
   assert.ok(bytes<=60000,`${lane} lane file ${path} is ${bytes} bytes (>60000 editable cap)`);
  }
});
