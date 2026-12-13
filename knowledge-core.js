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

/* Phase XXV : simulation pure, aucune écriture. */
const MRKnowledgeImport=(()=>{
 const norm=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
 function simulate(p,inv){
 if(!p||p.format!=='mon-ressenti-knowledge-package'||p.schemaVersion!==1)throw Error('Format de connaissances non reconnu');
 for(const k of ['notions','resources','associations','libraries'])if(!Array.isArray(p[k])||p[k].length>100000||p[k].some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Liste invalide : '+k);
 const index=(a,key)=>{const m=new Map();for(const x of a){if(typeof x[key]!=='string'||!x[key].trim()||m.has(x[key]))throw Error('Identifiant absent ou en double : '+x[key]);m.set(x[key],x);}return m;};
 const ns=index(p.notions,'id'),rs=index(p.resources,'id'),live=index(inv.terms,'id'),lr=index(inv.resources,'id');
 const names=new Map();for(const t of inv.terms){for(const n of [t.name,t.commonName,...String(t.synonyms||'').split(';')]){const k=norm(n);if(k){if(!names.has(k))names.set(k,new Set());names.get(k).add(t.id);}}}
 const counts={existing:0,newCandidates:0,conflicts:0,resourceMatches:0,resourceReview:0,validAssociations:0,invalidAssociations:0,duplicateAssociations:0};const issues=[],notions=[],resources=[],associations=[],seen=new Set();
 for(const n of ns.values()){if(typeof n.name!=='string'||!norm(n.name))throw Error('Intitulé absent : '+n.id);const matches=[...(names.get(norm(n.name))||[])];let status;if(live.has(n.id)&&norm(live.get(n.id).name)===norm(n.name)){status='existing';}else if(live.has(n.id)||matches.length||!n.id.startsWith('PROP-')){status='conflicts';issues.push({type:'notion',id:n.id,matches});}else status='newCandidates';counts[status]++;notions.push({id:n.id,status,matches});}
 for(const r of rs.values()){const t=lr.get(r.existingId);const status=t&&norm(t.name)===norm(r.title)?'resourceMatches':'resourceReview';counts[status]++;resources.push({id:r.id,status,existingId:t?.id||null});}
 for(const a of p.associations){const key=JSON.stringify([a.resourceId,a.category,a.notionId]);let status;if(!rs.has(a.resourceId)||!ns.has(a.notionId)||!['Catalogue','Pathologie','Atlas'].includes(a.category)){status='invalidAssociations';issues.push({type:'association',...a});}else if(seen.has(key))status='duplicateAssociations';else status='validAssociations';seen.add(key);counts[status]++;associations.push({resourceId:a.resourceId,notionId:a.notionId,category:a.category,status});}
 const summary=`Simulation terminée — aucune donnée modifiée.\nNotions existantes : ${counts.existing}\nNouvelles candidates : ${counts.newCandidates}\nConflits à examiner : ${counts.conflicts}\nRessources rapprochées par ID et titre : ${counts.resourceMatches}\nRessources à vérifier : ${counts.resourceReview}\nAssociations avec références valides : ${counts.validAssociations}\nAssociations invalides : ${counts.invalidAssociations}\nAssociations répétées : ${counts.duplicateAssociations}\nIntitulés de bibliothèques à examiner : ${p.libraries.length}\nRapport JSON préparé. Aucune validation scientifique ni importation.`;
 return {format:'mon-ressenti-knowledge-simulation',schemaVersion:1,counts,summary,issues,notions,resources,associations};
 }return Object.freeze({simulate});})();
