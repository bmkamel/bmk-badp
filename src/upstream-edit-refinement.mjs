// SPDX-License-Identifier: Apache-2.0
// Adapted from Aider editblock_coder.py, match_but_for_leading_whitespace
// and replace_part_with_missing_leading_whitespace (source blob
// 37d40d97c7077fe050670532de48c2a24febcf8a).
// Modified for BADP: require a unique complete-line match, spaces only,
// preserve relative indentation, return an exact patch, never fuzzy-write.
// The original license is in docs/third-party/aider-LICENSE.txt.
const leading=s=>s.match(/^ */u)[0].length;
const withoutLeading=s=>s.replace(/^ */u,'');
export function exactIndentationRepair(source,find,replace){
 if([source,find,replace].some(s=>typeof s!=='string')||!find.trim()||
  /[\r\t]/u.test(find+replace)||find.length>2000||replace.length>4000)return null;
 // Exact but ambiguous matches are never "repaired".
 if(source.includes(find))return null;
 const terminal=find.endsWith('\n'),replacementTerminal=replace.endsWith('\n');
 if(terminal!==replacementTerminal)return null;
 const lines=s=>s.endsWith('\n')?s.slice(0,-1).split('\n'):s.split('\n');
 const whole=source.split('\n'),part=lines(find),replacement=lines(replace);
 const nonblank=[...part,...replacement].filter(s=>s.trim());
 if(!nonblank.length)return null;
 const common=Math.min(...nonblank.map(leading));
 const outdent=s=>s.trim()?s.slice(common):s;
 const wanted=part.map(outdent),updated=replacement.map(outdent);
 const matches=[];
 for(let i=0;i+part.length<=whole.length;i++){
  const window=whole.slice(i,i+part.length);
  let offset=null,ok=true;
  for(let j=0;j<window.length;j++){
   const actual=window[j],expected=wanted[j];
   if(!expected.trim()){
    if(actual!==expected){ok=false;break;}continue;
   }
   if(withoutLeading(actual)!==withoutLeading(expected)){ok=false;break;}
   const extra=leading(actual)-leading(expected);
   if(extra<0||(offset!==null&&offset!==extra)){ok=false;break;}
   offset=extra;
  }
  if(ok&&offset!==null){
   // Require the trailing newline to actually exist, if requested.
   if(terminal&&i+part.length===whole.length)continue;
   const exact=window.join('\n')+(terminal?'\n':'');
   const next=updated.map(s=>s.trim()?' '.repeat(offset)+s:s).join('\n')+(terminal?'\n':'');
   if(exact!==next)matches.push({find:exact,replace:next});
   else matches.push(null);
   if(matches.length>1)return null;
  }
 }
 return matches.length===1?matches[0]:null;
}
