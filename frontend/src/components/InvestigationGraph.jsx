import { useMemo, useState } from 'react';
import { ReactFlow, Background, Controls, MiniMap } from '@xyflow/react';
import { Network } from 'lucide-react';
import '@xyflow/react/dist/style.css';

const groups=Object.entries;
export default function InvestigationGraph({entities={},relationships=[],t}){
 const [selected,setSelected]=useState(null);
 const nodes=useMemo(()=>groups(entities||{}).flatMap(([type,values])=>(Array.isArray(values)?values:[]).map((raw,i)=>{const value=typeof raw==='string'?raw:raw?.value??raw?.identifier;if(!value)return null;return{id:`${type}-${value}`,type:'default',position:{x:(i%3)*240,y:Math.floor(i/3)*125},data:{label:`${type.replace(/([A-Z])/g,' $1')}\n${value}`,entityType:type,value,raw},className:raw?.risk?'flow-danger':''}}).filter(Boolean)),[entities]);
 const edges=useMemo(()=> (Array.isArray(relationships)?relationships:[]).flatMap((r,i)=>{const source=r.source??r.from,target=r.target??r.to;if(!source||!target||!r.evidence)return[];const nodeId=(x)=>nodes.find(n=>n.data.value===x||n.id===x)?.id;if(!nodeId(source)||!nodeId(target))return[];return[{id:`relationship-${i}`,source:nodeId(source),target:nodeId(target),label:r.label??r.type??'Observed association',data:r,animated:false}]}),[relationships,nodes]);
 if(!nodes.length)return <div className="empty-state"><Network/><b>{t.noEntities}</b><p>{t.noRelationships}</p></div>;
 return <div className="graph-layout"><div className="graph-wrap"><ReactFlow nodes={nodes} edges={edges} fitView onNodeClick={(_,n)=>setSelected(n)} onEdgeClick={(_,e)=>setSelected({data:{...e.data,edge:true}})} proOptions={{hideAttribution:true}}><Background color="#34313c" gap={24}/><Controls/><MiniMap nodeColor={n=>n.className?'#e21d48':'#4d4a57'}/></ReactFlow><div className="graph-legend"><b>{t.graph}</b><span><i/> {t.entities}</span><span>Edges only show backend relationships with evidence.</span></div></div>{selected&&<aside className="graph-details"><button onClick={()=>setSelected(null)}>×</button><b>{selected.data.edge?(selected.data.label||t.relationshipEvidence):selected.data.entityType}</b><p>{selected.data.edge?selected.data.evidence:selected.data.value}</p></aside>}</div>
}
