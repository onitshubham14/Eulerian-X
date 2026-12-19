import {validateExtraction} from './schema.js';
const stop=new Set('a an and are as at be been before but by can could did do does for from had has have here how i if in into is it its just me more most my no not of on one or our out over said she should so some than that the their them there these they this those three through to too two up us very was we were what when where which who why will with without would you your after again all also another each every first good new next other same then time year years days day hours hour note notes record records entry project journal calendar expense activity text title date summary description source type'.split(' '));
export function storedExtraction(record){
 const value=record.knowledgeGraph;
 if(record.private!==false||!value||value.version!==1||value.sourceText!==record.text||value.sourceTitle!==(record.title||''))return null;
 try{return {...validateExtraction(value,record),mode:'gemini'};}catch{return null;}
}
function terms(record){
 const text=`${record.title||''} ${record.text}`;
 return [...new Set((text.match(/[\p{L}][\p{L}\p{N}'’-]{2,}/gu)||[]).map(w=>w.toLowerCase()).filter(w=>!stop.has(w)&&w.length<50))];
}
export function sourceGraphs(records){
 const safe=records.filter(r=>r.private===false),frequency=new Map();
 for(const record of safe)for(const term of terms(record))frequency.set(term,(frequency.get(term)||0)+1);
 const dates=new Map();
 for(const r of safe)if(r.date)dates.set(r.date,(dates.get(r.date)||0)+1);
 return safe.map(record=>{
  const extracted=storedExtraction(record);
  const sourceId=`source:${record.id}`;
  const anchor={id:sourceId,type:'Source',label:record.title||record.source||'Untitled record',description:record.text,sourceIds:[record.id],evidenceQuote:record.text,mode:'source'};
  if(extracted){
   return {id:record.id,title:record.title,mode:'gemini',summary:extracted.summary,nodes:[anchor,...extracted.nodes.map(n=>({...n,mode:'gemini'}))],relationships:[...extracted.relationships.map(e=>({...e,mode:'gemini'})),...extracted.nodes.map(n=>({sourceNodeId:sourceId,targetNodeId:n.id,sourceNodeType:'Source',targetNodeType:n.type,relationshipType:'MENTIONS',evidenceQuote:n.evidenceQuote,mode:'source'}))]};
  }
  // Local links describe literal mentions only; they do not pretend to be semantic extraction.
  const candidates=terms(record).sort((a,b)=>(frequency.get(b)-frequency.get(a))||a.localeCompare(b)).slice(0,5);
  const content=`${record.title||''}\n${record.text}`;
  const nodes=candidates.map(id=>({id,type:'Term',label:id,description:'Literal word in the original source; not an AI-extracted entity.',evidenceQuote:(content.match(new RegExp(id.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i'))||[id])[0],mode:'local'}));
  return {id:record.id,title:record.title,mode:'local',nodes:[anchor,...nodes],relationships:nodes.map(n=>({sourceNodeId:sourceId,targetNodeId:n.id,sourceNodeType:'Source',targetNodeType:'Term',relationshipType:'MENTIONS',evidenceQuote:n.evidenceQuote,mode:'local'}))};
 }).map((graph,i)=>{
  const {date,id}=safe[i];
  if(dates.get(date)>1){
   graph.nodes.push({id:'date:'+date,label:date,type:'Date',mode:'local',evidenceQuote:date});
   graph.relationships.push({sourceNodeId:'source:'+id,targetNodeId:'date:'+date,relationshipType:'RECORDED_ON',mode:'local',evidenceQuote:date});
  }
  return graph;
 });
}
// EulerianView canonical-ID merging, extended with edge-level evidence and source anchors.
export function buildKnowledgeGraph(records){
 const nodes=new Map(),edges=new Map();
 for(const record of sourceGraphs(records)){
  const ids=new Map();
  for(const node of record.nodes){
   const canonical=node.id.trim().toLowerCase();ids.set(node.id,canonical);
   if(!nodes.has(canonical))nodes.set(canonical,{...node,id:canonical,label:node.label||node.id,sourceIds:[],evidence:[]});
   const merged=nodes.get(canonical);if(!merged.sourceIds.includes(record.id))merged.sourceIds.push(record.id);
   merged.evidence.push({sourceId:record.id,quote:node.evidenceQuote,mode:node.mode});
  }
  for(const rel of record.relationships){
   const source=ids.get(rel.sourceNodeId),target=ids.get(rel.targetNodeId);if(!source||!target||source===target)continue;
   const key=JSON.stringify([source,rel.relationshipType,target]);
   if(!edges.has(key))edges.set(key,{id:key,source,target,label:rel.relationshipType,sourceIds:[],evidence:[],mode:rel.mode});
   const edge=edges.get(key);if(!edge.sourceIds.includes(record.id))edge.sourceIds.push(record.id);
   edge.evidence.push({sourceId:record.id,quote:rel.evidenceQuote,mode:rel.mode});
  }
 }
 return {nodes:[...nodes.values()],edges:[...edges.values()]};
}
// Port of graphRagQA.ts graph matching and triple retrieval, now backed by source IDs/quotes.
export function retrieveGraphContext(question,records,limit=20){
 const graph=buildKnowledgeGraph(records),terms=question.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)||[];
 const matches=graph.nodes.filter(n=>terms.some(t=>`${n.label} ${n.description||''}`.toLowerCase().includes(t)));
 const nodeIds=new Set(matches.map(n=>n.id));
 const triples=graph.edges.filter(e=>nodeIds.has(e.source)||nodeIds.has(e.target));
 const scores=new Map();
 for(const n of matches)for(const id of n.sourceIds)scores.set(id,(scores.get(id)||0)+1);
 for(const e of triples)for(const id of e.sourceIds)scores.set(id,(scores.get(id)||0)+1);
 const safe=records.filter(r=>r.private===false);
 const ranked=safe.map(r=>({record:r,score:(scores.get(r.id)||0)+terms.filter(t=>`${r.title} ${r.text}`.toLowerCase().includes(t)).length})).sort((a,b)=>b.score-a.score);
 const selected=ranked.filter(r=>r.score>0).slice(0,limit).map(r=>r.record);
 const context=selected.length?selected:safe.slice(0,limit),allowed=new Set(context.map(r=>r.id));
 return {records:context,triples:triples.filter(e=>e.sourceIds.some(id=>allowed.has(id))).slice(0,80).map(e=>({...e,sourceIds:e.sourceIds.filter(id=>allowed.has(id)),evidence:e.evidence.filter(v=>allowed.has(v.sourceId))})),totalRecords:safe.length};
}
