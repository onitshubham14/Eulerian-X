import test from 'node:test';
import assert from 'node:assert/strict';
import {buildKnowledgeGraph,retrieveGraphContext} from '../src/eulerian/knowledge.js';
import {generateSourceKnowledgeGraph} from '../src/eulerian/extract.js';
import {buildFlowGraph} from '../src/eulerian/layout.js';

test('a calendar row and journal entry share a date until one is private',()=>{
 const rows=['Exhausted','Client call'].map((text,i)=>({id:String(i),text,date:'2026-03-04',private:false}));
 const graph=buildKnowledgeGraph(rows);
 assert.deepEqual(graph.nodes.find(n=>n.type==='Date').sourceIds,['0','1']);
 const flow=buildFlowGraph([{id:'test',nodes:graph.nodes,relationships:graph.edges.map(e=>({sourceNodeId:e.source,targetNodeId:e.target,relationshipType:e.label}))}],{width:900,height:600});
 assert.equal(flow.edges.length,graph.edges.length);
 assert.ok(flow.nodes.every(n=>Number.isFinite(n.position.x)));
 rows[0].private=true;
 assert.ok(!buildKnowledgeGraph(rows).nodes.some(n=>n.type==='Date'));
});

test('validated relations reach chat retrieval with their quote and disappear on privacy change',async()=>{
 const r={id:'record-a',text:'Mira led Atlas',private:false};
 const object={summary:r.text,nodes:['Mira','Atlas'].map(id=>({id,type:'Concept',evidenceQuote:id})),relationships:[
 {sourceNodeId:'Mira',targetNodeId:'Atlas',sourceNodeType:'Concept',targetNodeType:'Concept',relationshipType:'LED',evidenceQuote:r.text}]};
 const extract=()=>generateSourceKnowledgeGraph(r,{GEMINI_API_KEY:'mock'},async()=>({object}));
 r.knowledgeGraph=await extract();
 assert.equal(retrieveGraphContext('Atlas',[r]).triples.find(e=>e.label==='LED').evidence[0].quote,r.text);
 object.relationships[0].evidenceQuote='unsupported';
 await assert.rejects(extract(),/not in its source/);
 r.private=true;
 await assert.rejects(extract(),/Private/);
 assert.deepEqual(retrieveGraphContext('Atlas',[r]).triples,[]);
});
