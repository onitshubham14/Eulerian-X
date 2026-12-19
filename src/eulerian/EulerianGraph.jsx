import React,{useEffect,useMemo,useState} from 'react';
import {Background,Controls,Handle,MiniMap,Panel,Position,ReactFlow,ReactFlowProvider,useNodesState,useEdgesState,useReactFlow} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {Search,Network,X,Maximize2} from 'lucide-react';
import {buildFlowGraph,getColorForNodeType} from './layout.js';

function DotNode({data,selected}){
 const source=data.kind==='Source';
 return <div className={`eulerian-dot-node ${source?'source-dot':''} ${selected?'selected':''}`} style={{'--node-color':data.color}}>
  <Handle type="target" position={Position.Left}/><span className="node-orbit"><i/>{data.sourceCount>1&&<b>{data.sourceCount}</b>}</span><span className="node-caption">{data.label}</span><small>{data.kind}{data.mode==='gemini'?' · AI extracted':''}</small><Handle type="source" position={Position.Right}/>
 </div>;
}
const nodeTypes={eulerian:DotNode};
function Canvas({graph,large,onEvidence,focusIds,onClearFocus}){
 const [search,setSearch]=useState(''),[kind,setKind]=useState('All types'),[active,setActive]=useState(null),[instance,setInstance]=useState(null);
 const {fitView}=useReactFlow();
 const filtered=useMemo(()=>{
  const scope=focusIds?.length?new Set(focusIds):null;
  const scopedNodes=graph.nodes.filter(n=>!scope||n.sourceIds.some(id=>scope.has(id)));
  const matching=new Set(scopedNodes.filter(n=>(kind==='All types'||n.type===kind)&&(!search||`${n.label} ${n.description||''}`.toLowerCase().includes(search.toLowerCase()))).map(n=>n.id));
  const include=new Set(matching);
  if(search||kind!=='All types')for(const edge of graph.edges)if(matching.has(edge.source)||matching.has(edge.target)){include.add(edge.source);include.add(edge.target);}
  const candidates=scopedNodes.filter(n=>include.has(n.id));
  const selected=candidates.sort((a,b)=>Number(matching.has(b.id))-Number(matching.has(a.id))||b.sourceIds.length-a.sourceIds.length).slice(0,180);
  const ids=new Set(selected.map(n=>n.id));
  return {nodes:selected,edges:graph.edges.filter(e=>ids.has(e.source)&&ids.has(e.target)&&(!scope||e.sourceIds.some(id=>scope.has(id)))),total:candidates.length};
 },[graph,search,kind,focusIds]);
 const layout=useMemo(()=>{
  const result=buildFlowGraph([{id:'visible-graph',title:'Visible graph',nodes:filtered.nodes,relationships:filtered.edges.map(e=>({sourceNodeId:e.source,targetNodeId:e.target,relationshipType:e.label}))}],{width:1000,height:700});
  const byId=new Map(filtered.nodes.map(n=>[n.id,n]));
  const byEdge=new Map(filtered.edges.map(e=>[`${e.source}::${e.label}::${e.target}`,e]));
  return {nodes:result.nodes.map(n=>{const item=byId.get(n.id);return {...n,type:'eulerian',style:{width:112,height:80},ariaLabel:`${item.label}, ${item.type}, ${item.sourceIds.length} sources`,data:{...n.data,label:item.label,kind:item.type,mode:item.mode,sourceCount:item.sourceIds.length,color:getColorForNodeType(item.type),item}};}),edges:result.edges.map(e=>({...e,data:{item:byEdge.get(e.id)},label:large?e.label:undefined,style:{stroke:byEdge.get(e.id)?.mode==='gemini'?'#a3c8b0':'#698074',strokeWidth:1.2,strokeDasharray:byEdge.get(e.id)?.mode==='local'?'4 5':undefined},labelStyle:{fill:'#d7e4d8',fontSize:9},labelBgStyle:{fill:'#233a2e',fillOpacity:.95},interactionWidth:18,focusable:true,ariaLabel:`${e.source} ${e.label} ${e.target}`}))};
 },[filtered,large]);
 const [nodes,setNodes,onNodesChange]=useNodesState(layout.nodes),[edges,setEdges,onEdgesChange]=useEdgesState(layout.edges);
 useEffect(()=>{setNodes(layout.nodes);setEdges(layout.edges);setActive(null);},[layout,setNodes,setEdges]);
 useEffect(()=>{if(instance){const frame=requestAnimationFrame(()=>fitView({padding:.16,duration:300}));return()=>cancelAnimationFrame(frame);}},[layout,instance,fitView]);
 const visibleNodes=nodes.map(n=>({...n,style:{...n.style,opacity:active&&!active.nodes.has(n.id)?.2:1}}));
 const visibleEdges=edges.map(e=>({...e,animated:active?.nodes.has(e.source)&&active?.nodes.has(e.target),style:{...e.style,opacity:active&&!(active.nodes.has(e.source)&&active.nodes.has(e.target))?.12:.8}}));
 function chooseNode(node){const item=node.data.item;const neighbors=new Set([node.id]);for(const e of edges)if(e.source===node.id||e.target===node.id){neighbors.add(e.source);neighbors.add(e.target);}setActive({title:item.label,kind:item.type,ids:item.sourceIds,evidence:item.evidence,nodes:neighbors});}
 function chooseEdge(edge){const item=edge.data.item;if(item)setActive({title:`${graph.nodes.find(n=>n.id===item.source)?.label} → ${item.label.replaceAll('_',' ')} → ${graph.nodes.find(n=>n.id===item.target)?.label}`,kind:item.mode==='gemini'?'AI-extracted relationship · verify the quote':'Literal source mention',ids:item.sourceIds,evidence:item.evidence,nodes:new Set([item.source,item.target])});}
 return <div className={`eulerian-canvas ${large?'large':''}`}>
  <ReactFlow nodes={visibleNodes} edges={visibleEdges} nodeTypes={nodeTypes} onNodesChange={onNodesChange} onEdgesChange={onEdgesChange} onInit={setInstance} onNodeClick={(_,n)=>chooseNode(n)} onEdgeClick={(_,e)=>chooseEdge(e)} onPaneClick={()=>setActive(null)} nodesConnectable={false} edgesReconnectable={false} deleteKeyCode={null} fitView minZoom={.12} maxZoom={2.5} colorMode="dark" proOptions={{hideAttribution:true}}>
   <Background color="#577061" gap={22} size={1}/><Controls showInteractive={false}/>{large&&<MiniMap pannable zoomable nodeColor={n=>n.data.color} maskColor="#13291eaa"/>}
   <Panel position="top-left"><div className="graph-identity"><Network size={16}/><strong>EulerianView</strong><span>{filtered.nodes.length} dots · {filtered.edges.length} links</span></div></Panel>
   {large&&<Panel position="top-right"><div className="graph-search"><Search size={14}/><input aria-label="Search graph entities" placeholder="Find a person, project, event…" value={search} onChange={e=>setSearch(e.target.value)}/><select aria-label="Filter graph node type" value={kind} onChange={e=>setKind(e.target.value)}><option>All types</option>{[...new Set(graph.nodes.map(n=>n.type))].sort().map(t=><option key={t}>{t}</option>)}</select></div></Panel>}
   <Panel position="bottom-center"><div className="graph-context-label">{focusIds?.length?<><span>{focusIds.length} evidence records in focus</span><button onClick={onClearFocus}>Show full year <X size={12}/></button></>:<span>Drag dots · scroll to zoom · click a dot or line for evidence</span>}{filtered.total>180&&<strong>Showing 180 of {filtered.total} matching dots. Search to narrow.</strong>}</div></Panel>
  </ReactFlow>
  {!graph.nodes.length&&<div className="graph-empty">Add shareable sources to build your connected graph.</div>}
  {active&&<section className="graph-selection" aria-label="Selected graph evidence"><button aria-label="Clear graph selection" className="graph-selection-close" onClick={()=>setActive(null)}><X size={15}/></button><span>{active.kind}</span><h3>{active.title}</h3><p>{active.ids.length} supporting source{active.ids.length===1?'':'s'}</p><blockquote>{active.evidence[0]?.quote}</blockquote><button onClick={()=>onEvidence(active.ids,active.title,active.evidence)}>Read original evidence →</button></section>}
 </div>;
}
export default function EulerianGraph(props){return <ReactFlowProvider><Canvas {...props}/></ReactFlowProvider>;}
