// Ported from EulerianView src/lib/schema/graph.ts (MIT; see EULERIANVIEW-LICENSE).
import {z} from 'zod';
export const GraphNodeSchema=z.object({
 id:z.string().trim().min(1).max(160).describe('Canonical, human-readable entity or concept name; never a numeric ID.'),
 type:z.string().trim().min(1).max(60).describe('Elementary category: Person, Organization, Project, Event, Concept, Place, Product, or Technology.'),
 description:z.string().max(500).optional(),
 evidenceQuote:z.string().min(1).max(3000).describe('An exact verbatim quote from this source that supports the node.'),
});
export const GraphRelationshipSchema=z.object({
 sourceNodeId:z.string().min(1).max(160),sourceNodeType:z.string().min(1).max(60),
 relationshipType:z.string().regex(/^[A-Z][A-Z_]{0,59}$/).describe('Precise directed relationship, e.g. WORKED_ON, REPORTED, DELAYED, PART_OF. Do not infer causality.'),
 targetNodeId:z.string().min(1).max(160),targetNodeType:z.string().min(1).max(60),
 evidenceQuote:z.string().min(1).max(3000).describe('Exact verbatim passage supporting this specific relationship.'),
});
export const KnowledgeGraphExtractionSchema=z.object({summary:z.string().max(2000),nodes:z.array(GraphNodeSchema).max(25),relationships:z.array(GraphRelationshipSchema).max(35)});
export function validateExtraction(value,record){
 const graph=KnowledgeGraphExtractionSchema.parse(value);
 const content=`${record.title||''}\n${record.text}`;
 const ids=new Set(graph.nodes.map(n=>n.id));
 if(ids.size!==graph.nodes.length)throw new Error('Graph contains duplicate node IDs.');
 for(const node of graph.nodes)if(!content.includes(node.evidenceQuote))throw new Error('A graph node cites text that is not in its source.');
 for(const edge of graph.relationships){
  if(!ids.has(edge.sourceNodeId)||!ids.has(edge.targetNodeId))throw new Error('Graph relationship refers to a missing node.');
  if(!content.includes(edge.evidenceQuote))throw new Error('A graph relationship cites text that is not in its source.');
 }
 return graph;
}
