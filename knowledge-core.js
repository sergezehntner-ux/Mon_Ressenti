/* Mon Ressenti – moteur relationnel, schéma 1. Aucun ajout automatique. */
const MRKnowledge = (()=>{
 const types=Object.freeze({partie:['Est une partie de','Comprend'],specialisation:['Est une spécialisation de','Possède comme spécialisation'],innerve:['Innerve','Est innervé par'],irrigue:['Irrigue','Est irrigué par'],regule:['Régule','Est régulé par'],participe:['Participe à','Fait intervenir'],active:['Active','Est activé par'],inhibe:['Inhibe','Est inhibé par'],cause_possible:['Peut provoquer','Peut résulter de'],manifestation:['Peut se manifester par','Peut être une manifestation de'],cible:['Cible','Est ciblé par'],interaction:['Interagit avec','Interagit avec'],synonyme:['Est synonyme de','Est synonyme de']});
 const symmetric=new Set(['interaction','synonyme']);
 const empty=()=>({schemaVersion:1,relations:[]});
 const key=r=>JSON.stringify([r.type,...(symmetric.has(r.type)?[r.from,r.to].sort():[r.from,r.to]),r.context||'']);
 function validate(graph,terms,resources){
  if(!graph||graph.schemaVersion!==1||!Array.isArray(graph.relations))throw Error('Schéma relationnel invalide');
  const ids=new Set(terms.map(t=>t.id)), sources=new Set(resources.map(t=>t.id)), seen=new Set(), keys=new Set();
  for(const r of graph.relations){if(!r||typeof r.id!=='string'||!r.id||seen.has(r.id)||!Object.hasOwn(types,r.type)||!ids.has(r.from)||!ids.has(r.to)||r.from===r.to||typeof r.context!=='string'||typeof r.statement!=='string'||!r.statement.trim()||!['CE','OC','MP','HS','RD','QO'].includes(r.nature)||!['non évaluée','élevée','modérée','faible','très faible','non applicable'].includes(r.certainty)||!['proposée','validée','rejetée','à réviser'].includes(r.status)||!Array.isArray(r.sources)||new Set(r.sources).size!==r.sources.length||r.sources.some(s=>!sources.has(s))||(r.status==='validée'&&!r.sources.length)||keys.has(key(r)))throw Error('Relation invalide ou en double : '+(r?.id||'?'));seen.add(r.id);keys.add(key(r));}
  return graph;
 }
 function neighbors(graph,id){return graph.relations.filter(r=>r.from===id||r.to===id).map(r=>({...r,target:r.from===id?r.to:r.from,label:types[r.type][r.from===id?0:1]}));}
 function add(graph,relation,terms,resources){return validate({schemaVersion:1,relations:[...graph.relations,relation]},terms,resources);}
 return Object.freeze({types,empty,validate,neighbors,add});
})();
