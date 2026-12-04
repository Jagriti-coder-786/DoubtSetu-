// Topic groups are sourced from generated topic metadata; parent links are optional.
export function conceptTree(items,title='Concept map'){
 const root={id:'root',label:title,children:[]};const groups=new Map();
 items.forEach((item,i)=>{const key=String(item.topicId||item.topic||'general');if(!groups.has(key)){const g={id:`group:${groups.size}`,label:item.topic||'Concepts',children:[],nodes:[]};groups.set(key,g);root.children.push(g);}groups.get(key).nodes.push({id:`item:${i}`,label:String(item.title||'Concept'),item,children:[]});});
 for(const group of groups.values()){
 const byTitle=new Map(group.nodes.map(n=>[n.label.trim().toLowerCase(),n]));const parent=new Map();for(const node of group.nodes){const p=byTitle.get(String(node.item.parent||'').trim().toLowerCase());if(p&&p!==node)parent.set(node,p);}
 const cyclic=new Set();for(const node of group.nodes){const seen=new Set([node]);let p=parent.get(node);while(p&&!seen.has(p)){seen.add(p);p=parent.get(p);}if(p)cyclic.add(node);}for(const node of cyclic)parent.delete(node);
 for(const n of group.nodes)(parent.get(n)||group).children.push(n);delete group.nodes;}
 return root;
}
export function layoutTree(root,closed=new Set()){
 const nodes=[],edges=[];let row=0,maxDepth=0;function walk(n,depth){maxDepth=Math.max(maxDepth,depth);const record={...n,x:16+depth*290,y:0};nodes.push(record);const children=closed.has(n.id)?[]:n.children;const placed=children.map(c=>walk(c,depth+1));record.y=placed.length?(placed[0].y+placed.at(-1).y)/2:16+row++*76;for(const to of placed)edges.push({from:record,to});return record;}walk(root,0);return {nodes,edges,width:Math.max(252,32+maxDepth*290+220),height:Math.max(90,row*76+16)};
}
