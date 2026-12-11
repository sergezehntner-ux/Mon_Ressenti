// Mon Ressenti v0.4.3
'use strict';
const MR_REHAB_TYPE='Rééducation de la hyposensibilité';
function mrIsLegacyRehabGroup(name){return String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim()==='reeducation de la hyposensibilite';}
const DB='mon-ressenti-sz', STORE='records', VER=1;let section='pain',db,page='home',editing=null,filter='all',returnPage='home',returnScroll=0,formData=[],journalQuery='',journalDate='';const $=s=>document.querySelector(s);const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const nowLocal=()=>{let d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};const dateLocal=()=>nowLocal().slice(0,10);const fmt=d=>new Date(d+'T12:00:00').toLocaleDateString('fr-CH',{day:'numeric',month:'short',year:'numeric'});const intensity=['Brûlure','Picotements','Décharges électriques','Tranchant','Élancement','Pression','Engourdissement','Autre'];const aggrav=['Toucher léger / tissu','Mouvement','Activité','Voiture','Stress','Froid','Chaleur'];const relief=['Repos','Sommeil','Froid','Chaleur','Médicament','Distraction','Autre'];const activities=['Préparer un repas','Tâches ménagères','Sortir','Voir des proches','Activité agréable','Travail / bénévolat','Repos','Sommeil paisible'];
function openDB(){return new Promise((ok,no)=>{let r=indexedDB.open(DB,VER);r.onupgradeneeded=()=>{let s=r.result.createObjectStore(STORE,{keyPath:'id'});s.createIndex('when','when')};r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}function tx(mode,cb){return new Promise((ok,no)=>{let t=db.transaction(STORE,mode),s=t.objectStore(STORE);let r=cb(s);r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);t.onerror=()=>no(t.error)})}const all=()=>tx('readonly',s=>s.getAll());const get=id=>tx('readonly',s=>s.get(id));const put=v=>tx('readwrite',s=>s.put(v));const del=id=>tx('readwrite',s=>s.delete(id));const uid=()=>crypto.randomUUID?crypto.randomUUID():'mr-'+Date.now()+'-'+Math.random().toString(36).slice(2);const avg=a=>a.length?(a.reduce((s,n)=>s+n,0)/a.length).toFixed(1):'—';function heading(t,sub=''){return `<h1>${t}</h1>${sub?`<p class="muted">${sub}</p>`:''}`};function buttons(page){document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===(['stats','library','settings'].includes(page)?page:'home')))}
const mrCaseKey='mr-cases-v1';let caseId='';
const mrNameCompare=(a,b)=>String(a||'').localeCompare(String(b||''),'fr',{sensitivity:'base'});
const mrDateName=(a,b)=>String(b.date||b.when||b.start||'').slice(0,10).localeCompare(String(a.date||a.when||a.start||'').slice(0,10))||mrNameCompare(a.title||a.name||a.type,b.title||b.name||b.type);
const mrCases=()=>JSON.parse(localStorage.getItem(mrCaseKey)||'[]');
const mrSaveCases=a=>localStorage.setItem(mrCaseKey,JSON.stringify(a));
function mrDefaultCase(sec){const id='legacy-'+sec;let a=mrCases();if(!a.some(c=>c.id===id)){a.push({id,section:sec,name:sec==='crps'?'CRPS — Main droite':'Douleurs — Historique',location:sec==='crps'?'Main droite':'',state:'Actif'});mrSaveCases(a)}return id;}
const mrNeedsMigration=r=>!r.section||r.section==='legacy'||!r.caseId||!mrCases().some(c=>c.id===r.caseId&&c.section===r.section);
function mrAssignSection(r){if(!mrNeedsMigration(r))return r;const sec=r.section==='pain'?'pain':'crps';return {...r,section:sec,caseId:mrDefaultCase(sec)}}
const mrCaseName=()=>mrCases().find(c=>c.id===caseId)?.name||sectionName();
function mrCaseOptions(selected){return mrCases().sort(mrDateName).map(c=>`<option value="${esc(c.id)}" ${c.id===selected?'selected':''}>${esc(c.name)} · ${c.section==='crps'?'CRPS/SDRC':'Douleurs'}</option>`).join('')}
function mrCaseList(){return heading(sectionName())+`<div class="actions"><button class="button" id="mr-case-add">＋ Nouveau cas</button></div><div class="card">${mrCases().filter(c=>c.section===section).sort(mrDateName).map(c=>`<div class="actions"><button class="button secondary" data-case="${esc(c.id)}">${esc(c.name)} · ${esc(c.state||'Actif')}</button><button class="button secondary" data-case-edit="${esc(c.id)}">Modifier</button></div>`).join('')||'Aucun cas.'}</div><dialog id="mr-case-dialog" class="mr-therapy-dialog"></dialog>`}
function mrOpenCase(old={}){const d=$('#mr-case-dialog');d.innerHTML=`<form><h2>${old.id?'Modifier':'Nouveau cas'}</h2><label>Nom<input name="name" required value="${esc(old.name||'')}"></label><label>Localisation<input name="location" value="${esc(old.location||'')}"></label><label>Premiers symptômes<input name="start" type="date" value="${esc(old.start||'')}"></label><label>État<select name="state">${['Actif','Inactif'].map(v=>`<option ${v===old.state?'selected':''}>${v}</option>`).join('')}</select></label><label>Maquettes associées (choix multiples)<select name="templates" multiple size="4">${['Main droite palmaire','Main droite dorsale','Main gauche palmaire','Main gauche dorsale','Bras','Pied','Jambe','Corps'].map(v=>`<option ${old.templates?.includes(v)?'selected':''}>${v}</option>`).join('')}</select></label><label>Remarques<textarea name="note">${esc(old.note||'')}</textarea></label><div class="actions"><button class="button">Enregistrer</button><button type="button" class="button secondary" id="mr-case-cancel">Annuler</button></div></form>`;d.querySelector('form').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),v={...old,...Object.fromEntries(f),templates:f.getAll('templates'),id:old.id||uid(),section};mrSaveCases([...mrCases().filter(c=>c.id!==v.id),v]);d.close();show('cases')};$('#mr-case-cancel').onclick=()=>d.close();d.showModal()}

function mrMigrateSections(){return new Promise((resolve,reject)=>{
 const t=db.transaction(STORE,'readwrite'),s=t.objectStore(STORE),q=s.openCursor();
 t.oncomplete=()=>resolve();t.onabort=()=>reject(t.error);t.onerror=()=>reject(t.error);
 q.onsuccess=()=>{const c=q.result;if(!c)return;if(mrNeedsMigration(c.value))c.update(mrAssignSection(c.value));c.continue();};
});}
const sectionName=()=>section==='crps'?'CRPS/SDRC':'Douleurs';
const sectionRecords=d=>d.filter(r=>mrAssignSection(r).section===section&&mrAssignSection(r).caseId===caseId);
let mrAnalysisCase="";let mrNavIndex=0,mrNavReady=false,mrRestoring=false,mrDirty=false;
function mrSnapshot(){return {mr:true,index:mrNavIndex,page,section,caseId,editing,filter,journalQuery,journalDate,scroll:window.scrollY};}
function mrRemember(){if(mrNavReady&&!mrRestoring)history.replaceState(mrSnapshot(),'');}
function mrCanLeave(){return !mrDirty||confirm('Quitter sans enregistrer les modifications ?');}
function mrBack(force=false){if(!force&&!mrCanLeave())return;mrDirty=false;if(mrNavIndex>0)history.back();else if(page!=='home')show('home');}
function mrNavigate(p,change=()=>{}){if(!mrCanLeave())return;mrRemember();mrDirty=false;change();return show(p,true);}
window.addEventListener('popstate',async e=>{const st=e.state;if(!st?.mr)return;if(mrReportSaved){mrNavIndex=st.index;window.MonRessentiReturnToApp(true);return;}if(st.report){history.back();return;}if(!mrCanLeave()){history.go(mrNavIndex-st.index);return;}mrDirty=false;mrRestoring=true;mrNavIndex=st.index;({section,caseId,editing,filter,journalQuery,journalDate}=st);window.nextType=st.nextType||null;try{await show(st.page);requestAnimationFrame(()=>window.scrollTo(0,st.scroll||0));}finally{mrRestoring=false;}});
async function show(p,push=false){const nextType=window.nextType;page=p;if(!mrNavReady){mrNavReady=true;history.replaceState(mrSnapshot(),'');}else if(push){mrNavIndex++;history.pushState({...mrSnapshot(),scroll:0,nextType},'');}buttons(p);let full=await all();full.sort((a,b)=>b.when.localeCompare(a.when));let data=['home','stats','settings'].includes(p)?full:sectionRecords(full);if(p==='stats'&&mrAnalysisCase)data=data.filter(r=>r.caseId===mrAnalysisCase);formData=data;let html=p==='library'?libPage():p==='home'?home(full):p==='cases'?mrCaseList():p==='section'?sectionHome(data):p==='journal'?journal(data):p==='stats'?`<div class="field"><label>Cas pour les analyses</label><select id="mr-analysis-case"><option value="">Tous les cas</option>${mrCaseOptions(mrAnalysisCase)}</select></div>`+stats(data):p==='settings'?settings():p==='therapy'?therapyPage(data):p==='balance'?balancePage(data):p==='docs'||p==='links'||p==='maps'?sectionPlaceholder(p):form(editing?await get(editing):null);$('#screen').innerHTML=html;wire(data);if(!['home','library'].includes(p)){const back=document.createElement('button');back.className='button secondary mr-page-back';back.textContent='← Retour';back.onclick=()=>mrBack();$('#screen').append(back);}if(p==='new'){const entry=$('#entry');entry?.addEventListener('input',()=>mrDirty=true);entry?.addEventListener('change',()=>mrDirty=true);entry?.addEventListener('click',e=>{if(e.target.closest('#scale,.chip'))mrDirty=true;});}window.scrollTo(0,0)}

function dashboardCards(d){
 const groups=new Map();
 for(const x of d){if(x.type!== 'pain'&&x.type!=='daily')continue;const location=String(x.location||'').trim();const key=x.type==='daily'?'daily':'pain:'+location.toLocaleLowerCase('fr');if(!groups.has(key))groups.set(key,{label:x.type==='daily'?'Bilan quotidien':(location||'Sans localisation'),type:x.type,records:[]});groups.get(key).records.push(x)}
 const cards=[...groups.values()].map(g=>{
  // Chiffre : moyenne de toute la période, sans restriction de date.
  const allScores=g.records.filter(x=>Number.isFinite(x.score)).map(x=>x.score);
  const value=allScores.length?allScores.reduce((a,b)=>a+b,0)/allScores.length:null;
  // Petite tête : évolution d'aujourd'hui par rapport à hier uniquement.
  const today=dateLocal();
  const d=new Date(today+'T12:00:00');d.setDate(d.getDate()-1);
  const yesterday=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
  const todayScores=g.records.filter(x=>x.when.slice(0,10)===today&&Number.isFinite(x.score)).map(x=>x.score);
  const yesterdayScores=g.records.filter(x=>x.when.slice(0,10)===yesterday&&Number.isFinite(x.score)).map(x=>x.score);
  const todayAvg=todayScores.length?todayScores.reduce((a,b)=>a+b,0)/todayScores.length:null;
  const yesterdayAvg=yesterdayScores.length?yesterdayScores.reduce((a,b)=>a+b,0)/yesterdayScores.length:null;
  let symbol='—',trend='Comparaison aujourd’hui / hier indisponible (valeur manquante)';
  if(todayAvg!==null&&yesterdayAvg!==null){
   const delta=todayAvg-yesterdayAvg;
   symbol=Math.abs(delta)<0.000001?'😐':((g.type==='daily'?delta>0:delta<0)?'🙂':'🙁');
   trend=delta>0?'Aujourd’hui : hausse par rapport à hier':delta<0?'Aujourd’hui : baisse par rapport à hier':'Aujourd’hui : stable par rapport à hier';
  }
  return {...g,current:today,value,symbol,trend};
 });
 cards.sort((a,b)=>a.type===b.type?a.label.localeCompare(b.label,'fr'):a.type==='daily'?1:-1);
 if(!cards.length)return '<div class="dashboard-no-cards">Aucun indicateur disponible.</div>';
 return `<div class="dashboard-cards" style="--count:${cards.length}" aria-label="Indicateurs par localisation">${cards.map(c=>`<div class="dashboard-card" title="${esc(c.label)} · Moyenne globale · ${esc(c.trend)}"><span class="dashboard-label">${esc(c.label)}</span><span class="dashboard-value">${c.value===null?'—':c.value.toFixed(1).replace('.',',')}/10 <span class="dashboard-face">${c.symbol}</span></span></div>`).join('')}</div>`
}
function home(d){return `<div class="mr-landing"><div class="mr-doors"><button class="mr-door" data-section="pain"><svg viewBox="0 0 140 130" aria-hidden="true"><circle cx="70" cy="65" r="55" fill="none" stroke="#dc3838" stroke-width="5" opacity="0.18"/><circle cx="70" cy="65" r="45" fill="none" stroke="#dc3838" stroke-width="5" opacity="0.36"/><circle cx="70" cy="65" r="35" fill="none" stroke="#dc3838" stroke-width="5" opacity="0.54"/><circle cx="70" cy="65" r="25" fill="none" stroke="#dc3838" stroke-width="5" opacity="0.72"/><circle cx="70" cy="65" r="15" fill="none" stroke="#dc3838" stroke-width="5" opacity="0.90"/><circle cx="70" cy="65" r="8" fill="#dc3838"/></svg><strong>Douleurs</strong></button><button class="mr-door" data-section="crps"><svg viewBox="0 0 140 130" aria-hidden="true"><path d="M37 113 C56 88 103 45 94 26 C87 8 53 8 46 26 C37 45 84 88 103 113" fill="none" stroke="#d55d13" stroke-width="20"/><path d="M37 113 C56 88 103 45 94 26" fill="none" stroke="#ff8a27" stroke-width="14"/><path d="M46 26 C37 45 84 88 103 113" fill="none" stroke="#ed721a" stroke-width="17"/></svg><strong>CRPS/SDRC</strong></button></div><section class="dashboard-bottom" aria-label="Synthèse des indicateurs">${dashboardCards(d)}</section></div>`}
function sectionHome(d){const entries=d.slice(0,5);return heading(esc(mrCaseName()))+`<div class="card"><h2>Derniers enregistrements</h2>${entries.length?entries.map(x=>item(x,true)).join(''):'<div class="empty">Aucun enregistrement dans cette section.</div>'}</div><div class="mr-section-grid">${[['new','Saisie','pain'],['journal','Journal',''],['balance','Bilan',''],['therapy','Thérapies',''],['maps','Cartographies',''],['docs','Bibliothèque','']].map(([p,t,type])=>`<button class="button secondary" data-go="${p}" data-type="${type}">${t}</button>`).join('')}</div>`}
function therapyPage(d){let rows=d.filter(r=>!['pain','daily'].includes(r.type)).sort(mrDateName);return (section==='crps'?mrExtraPage('therapy'):heading('Thérapies — '+sectionName()))+`<div class="actions"><button class="button" data-go="new" data-type="${MR_REHAB_TYPE}">＋ Séance</button></div><div class="card">${rows.length?rows.map(item).join(''):'Aucune séance.'}</div>`}
function balancePage(d){const today=dateLocal();const periods=[['Jour',0],['Semaine',6],['Mois',29],['Année',364]];return heading('Bilan — '+sectionName())+`<div class="actions"><button class="button" data-go="new" data-type="daily">＋ Bilan du jour</button></div>${periods.map(([label,n])=>{let start=new Date(today+'T12:00:00');start.setDate(start.getDate()-n);let from=start.toISOString().slice(0,10);let rows=d.filter(r=>r.when.slice(0,10)>=from&&r.when.slice(0,10)<=today);return `<div class="card"><h2>${label} · ${n+1} jour(s) glissants</h2>Douleurs : ${avg(rows.filter(r=>r.type==='pain').map(r=>r.score).filter(Number.isFinite))} /10 · Capacités : ${avg(rows.filter(r=>r.type==='daily').map(r=>r.score).filter(Number.isFinite))} /10</div>`}).join('')}`}
function sectionPlaceholder(p){if(p==='docs'||p==='links')return libPage();if(section==='crps'&&['maps','docs'].includes(p))return mrExtraPage(p);return heading(({maps:'Cartographies',docs:'Documentations',links:'Liens'})[p]+' — '+sectionName())+'<div class="card muted">Module prévu pour une prochaine étape.</div>'}

function mrTreatmentSummary(x){
 const d=x.treatmentDetails;if(!d)return '';
 const label={better:'Amélioration',same:'Aucun changement',worse:'Aggravation',unknown:'Non évalué'};
 const lines=['medications','interventions'].flatMap(k=>Object.entries(d[k]||{}).map(([name,v])=>`<div class="original"><b>${k==='medications'?'Médicament':'Intervention'} :</b> ${esc(name)}${v.quantity?' · Quantité : '+esc(v.quantity)+' '+esc(v.unit||'unité(s)'):''}${v.dose?' · Précision : '+esc(v.dose):''} · Effet : ${esc(label[v.effect]||'Non évalué')}</div>`));
 return lines.join('');
}
function item(x){const score=Number.isFinite(x.score)?x.score+'/10':'—',dt=String(x.when||''),date=dt.slice(8,10)+'.'+dt.slice(5,7)+'.'+dt.slice(0,4),hour=/T\d{2}:\d{2}/.test(dt)?' '+dt.slice(11,16):'',label=x.type==='pain'?'Ressenti / douleur':x.type==='daily'?'Bilan quotidien / capacités':x.type,original=x.mmpOriginalFields&&typeof x.mmpOriginalFields==='object'?Object.entries(x.mmpOriginalFields).filter(([k,v])=>v!==null&&v!==undefined&&String(v).trim()).map(([k,v])=>`<div class="original"><b>${esc(k)} :</b> ${esc(v)}</div>`).join(''):'';return `<details class="entry home-entry"><summary class="home-entry-summary" title="Afficher les détails"><span class="home-entry-left"><time>${esc(date+hour)}</time><span class="home-entry-type">${label}</span></span><span class="home-entry-location">${x.type==='pain'?esc(x.location||'—'):'—'}</span><span class="home-entry-score">${score}</span></summary><div class="entry-detail">${x.note?`<p>${esc(x.note)}</p>`:''}${x.source==='mmp'?`<small class="muted">Import MMP · page ${esc(x.mmpPage||'?')} · données d'origine</small>${original}`:''}${x.type===MR_REHAB_TYPE&&x.reeducation?`<div class="mr-rehab-summary">${mrRehabRows(x).map((r,i)=>`<div><b>${i+1}.</b> ${[r.matiere,r.ressentis,r.douleur,r.duree].filter(Boolean).map(esc).join(' · ')||'—'}</div>`).join('')}</div>`:''}${mrTreatmentSummary(x)}<div class="actions compact-actions"><button class="button secondary" data-edit="${esc(x.id)}">Modifier</button><button class="button secondary" data-transfer="${esc(x.id)}">Transférer vers ${mrAssignSection(x).section==='crps'?'Douleurs':'CRPS/SDRC'}</button><button class="button secondary" data-delete="${esc(x.id)}">Supprimer</button></div></div></details>`}
// Recherche dans tous les champs, y compris les données MMP d'origine.
// Les accents et les apostrophes typographiques n'influencent pas la recherche.
function mrSearchNorm(v){return String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[’‘`]/g,"'").toLocaleLowerCase('fr')}
function mrJournalResults(d){
 const q=mrSearchNorm(journalQuery.trim());
 return d.filter(x=>(filter==='all'||x.type===filter)&&(!journalDate||String(x.when||'').slice(0,10)===journalDate)&&(!q||mrSearchNorm(JSON.stringify(x)).includes(q)));
}
function journal(d){
 const f=mrJournalResults(d);
 return heading('Journal',`<span id="journal-count">${f.length} résultat(s) sur ${d.length} enregistrements</span> · toucher une ligne pour les détails`)+`<div class="card journal-card"><div class="journal-filter"><label for="filter">Afficher</label><select id="filter"><option value="all">Tout</option><option value="pain" ${filter==='pain'?'selected':''}>Ressentis</option><option value="daily" ${filter==='daily'?'selected':''}>Bilans quotidiens</option><option value="${MR_REHAB_TYPE}" ${filter===MR_REHAB_TYPE?'selected':''}>Rééducation</option></select></div><div class="mr-journal-search-row"><div><label class="mr-sr-only" for="journal-search">Terme</label><input id="journal-search" type="search" autocomplete="off" placeholder="Terme…" value="${esc(journalQuery)}"></div><div><label class="mr-sr-only" for="journal-date">Date</label><input id="journal-date" type="date" value="${esc(journalDate)}"></div></div><div id="journal-results">${f.length?f.map(item).join(''):'<div class="empty">Aucun enregistrement correspondant.</div>'}</div></div>`;
}
function mrUpdateJournal(d){
 const found=mrJournalResults(d),target=$('#journal-results'),count=$('#journal-count');
 if(!target)return;
 if(count)count.textContent=`${found.length} résultat(s) sur ${d.length} enregistrements`;
 target.innerHTML=found.length?found.map(item).join(''):'<div class="empty">Aucun enregistrement correspondant.</div>';
 mrWireTransfers(target);
 target.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>mrNavigate('new',()=>{editing=b.dataset.edit;}));
 target.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Supprimer définitivement cette entrée ?')){await del(b.dataset.delete);show('journal')}});
}

// Tableau de bord : les trois valeurs les plus fréquentes sur toutes les séances.
function mrRehabTopThree(records,key){
 const counts=new Map();
 for(const record of records)for(const row of mrRehabRows(record)){
  const value=String(row?.[key]??'').trim();
  if(!value)continue;
  counts.set(value,(counts.get(value)||0)+1);
 }
 return [...counts].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0],'fr')).slice(0,3);
}
function mrRehabSummaryBlock(records,key,title){
 const top=mrRehabTopThree(records,key);
 return `<section class="mr-rehab-summary-block"><h3>${esc(title)}</h3>${top.length?top.map(([value,count])=>`<div class="mr-rehab-summary-line"><span>${esc(value)}</span><b>${count}</b></div>`).join(''):'<p class="mr-rehab-summary-empty">Aucune donnée</p>'}</section>`;
}
function stats(d){
 let p=d.filter(x=>x.type==='pain'),q=d.filter(x=>x.type==='daily'),rehab=d.filter(x=>x.type===MR_REHAB_TYPE);
 let buckets=Array.from({length:11},(_,i)=>({n:i,c:p.filter(x=>x.score===i).length}));
 let max=Math.max(1,...buckets.map(x=>x.c));
 return `<div class="mr-analysis-compact"><div class="mr-analysis-top"><h1>Analyses</h1><span>Indicateurs descriptifs · ${p.length+q.length} saisies</span></div>
 <div class="mr-metrics"><div class="mr-metric"><span>Douleur moyenne</span><strong>${avg(p.map(x=>x.score).filter(Number.isFinite))}</strong><small>${p.length} observations</small></div><div class="mr-metric"><span>Capacité moyenne</span><strong>${avg(q.map(x=>x.score).filter(Number.isFinite))}</strong><small>${q.length} bilans</small></div></div>
 <div class="mr-analysis-chart"><h2>Répartition des intensités <small>Intensité 0–10 · nombre d’observations</small></h2>
 <div class="mr-compact-bars">${buckets.map(b=>`<div class="mr-bar-col"><b>${b.c||''}</b><div class="mr-bar-track"><i style="height:${100*b.c/max}%"></i></div><small>${b.n}</small></div>`).join('')}</div></div>
 <div class="card mr-rehab-analysis"><h2>Rééducation de la hyposensibilité</h2><p class="mr-rehab-summary-intro">Résumé des 3 valeurs les plus fréquentes de ${rehab.length} séance(s) · ${rehab.reduce((n,r)=>n+mrRehabRows(r).filter(row=>['matiere','ressentis','douleur','duree'].some(k=>String(row?.[k]??'').trim())).length,0)} exercices</p><div class="mr-rehab-summary-grid">${mrRehabSummaryBlock(rehab,'douleur','Douleurs')}${mrRehabSummaryBlock(rehab,'duree','Durées')}${mrRehabSummaryBlock(rehab,'matiere','Matières')}${mrRehabSummaryBlock(rehab,'ressentis','Ressentis')}</div></div><div class="mr-period-picker"><strong>Période des rapports</strong><select id="mr-period-choice"><option value="all">Depuis le début</option><option value="previous">Mois passé</option><option value="three">Trois derniers mois</option><option value="custom">Du… au…</option></select><label>Du <input type="date" id="mr-period-from"></label><label>Au <input type="date" id="mr-period-to"></label></div><div class="mr-analysis-report"><div class="actions mr-report-buttons"><button class="button" data-report-mode="cover">Analyses des<br>enregistrements</button><button class="button secondary" data-report-mode="detail">Synthèse et<br>statistiques</button><button class="button secondary" data-report-mode="all">Analyses et<br>statistiques</button><button class="button secondary" type="button" id="mr-therapy-report">Rapport des<br>thérapies</button></div></div>
 <dialog id="mr-therapy-dialog" class="mr-therapy-dialog"><form method="dialog"><h2>Rapport des thérapies</h2><div class="field"><label for="mr-therapy-type">Choisir la thérapie</label><select id="mr-therapy-type"></select></div><div class="field"><label for="mr-therapy-period">Période</label><select id="mr-therapy-period"><option value="all">Depuis le début</option><option value="previous">Mois passé</option><option value="three">Trois derniers mois</option><option value="custom">Période personnalisée</option></select></div><div id="mr-therapy-dates" hidden><div class="field"><label>Du <input type="date" id="mr-therapy-from"></label></div><div class="field"><label>Au <input type="date" id="mr-therapy-to"></label></div></div><div class="actions"><button class="button" type="button" id="mr-therapy-generate">Afficher le rapport</button><button class="button secondary" value="cancel">Annuler</button></div></form></dialog><p class="mr-analysis-disclaimer">Une association statistique ne démontre pas une relation de cause à effet.</p></div>`;
}

// Groupes à deux niveaux : libellés historiques conservés, aucune migration destructive.
// Catalogue de référence harmonisé le 15.10.2026.
const MR_LOCATIONS=["Abdomen", "Articulations", "Bras", "Bras (droit)", "Bras (gauche)", "Cou", "Dos", "Dos (basse)", "Dos (haute)", "Dos (moyenne)", "Épaule (droite)", "Épaule (gauche)", "Épaules", "Genou (droit)", "Genou (gauche)", "Genoux", "Hanche (droite)", "Hanche (gauche)", "Hanches", "Jambe (droite)", "Jambe (gauche)", "Jambes", "Main (droite)", "Main (gauche)", "Mains", "Pelvis", "Pied (droit)", "Pied (gauche)", "Pieds", "Poignée (droite)", "Poignée (gauche)", "Poitrine", "Testicules", "Tête", "Tête (droite)", "Tête (gauche)"];
const MR_GROUPS={
 locations:{title:"Endroits — localisation de la douleur",key:"locations",options:MR_LOCATIONS},
 symptoms:{title:"Autres symptômes associés",key:"symptoms",options:["Anxiété", "Cauchemar", "Confusion mentale", "Constipation", "Démangeaisons", "Dépression", "Déshydratation", "Diarrhée", "Évanouissement", "Fièvre", "Gonflement de la main", "Grande fatigue", "Hallucination", "Insomnie", "Léthargie", "Maux de tête", "Maux des yeux", "Nausée", "Perte de Conscience", "Pouls Irrégulier", "Respiration irrégulière", "Saignement", "Sautes humeur", "Sentiment de gant serré", "Somnolence", "Vertiges", "Vomissement"]},
 features:{title:"Caractéristiques",key:"features",options:["Ardeur", "Brûlures", "Crampes", "Décharges électriques", "Douloureuse", "Élancements", "Engourdissementa", "Fourmillements", "Froid intense", "Froid intérieur", "Lourdeur", "Martèlement", "Picotements", "Pincement", "Pression", "Rigidité", "Sourde", "Tirante", "Tranchante"]},
 aggravating:{title:"Facteurs aggravants",key:"aggravating",options:["Climat", "Danse", "Défécation", "Ergothérapie", "Être assis", "Être debout", "Exercice", "Fumer", "Humeur négative", "Hypoglycémie", "Inactivité", "Manque de sommeil", "Marcher", "Nourriture", "Physiothérapie", "Sommeil", "Stress", "Tâche ménagère/cuisiner", "TENS (Neurostimulation électrique transcutanée)", "Toucher léger / Contact avec du tissu", "Travaux administratifs", "Travaux manuels", "Uriner", "Voiture"]},
 interventions:{title:"Interventions",key:"interventions",options:["Chaleur", "Défécation", "Distraction", "Étirage", "Exercice", "Glace", "Inactivité", "Massage", "Nourriture", "Parler avec des personnes", "Physiothérapie", "Rafraîchissement par eau froide", "Reposer", "Repositionnement", "Sommeil", "Uriner"]},
 activities:{title:"Activités significatives",key:"tags",options:["Aller au lit et en sortir par moi-même", "Consultation médicale", "Faire du shopping", "J'ai appris quelque chose de nouveau", "J'ai approfondi ma vie spirituelle", "J'ai assisté à un événement communautaire / groupe de soutien", "J'ai communiqué avec des personnes encourageantes en ligne ou par texto", "J'ai dormi paisiblement", "J'ai fait de l'exercice", "J'ai fait une activité agréable", "J'ai passé du temps avec mes amis ou ma famille", "J'ai passé du temps avec mon animal de compagnie", "J'ai préparé un repas", "J'ai pris un bain / une douche", "J'ai travaillé / étudié / fait du bénévolat", "Je me suis amusé(e) dehors", "Je me suis reposé(e) et détendu(e)", "Session ergothérapie", "Tâches ménagères"]},
 environment:{title:"Environnement",key:"environment",options:["Consultation médicale", "Danse", "École", "Ergothérapie", "Être dehors", "Faire du shopping", "Lit", "Maison", "Restaurant/Sortie", "Travail", "Voiture"]},
 medications:{title:'Médicaments',key:'medications',options:[]}
};

const mrSort=arr=>[...new Set(arr.filter(Boolean))].sort((x,y)=>x.localeCompare(y,'fr',{sensitivity:'base'}));
// Lecture seule des champs historiques MMP : leurs intitulés sont conservés tels quels.
const MR_LEGACY_FIELDS={locations:['Endroit','Endroits'],symptoms:['Autres symptômes associés'],features:['Caractéristiques'],aggravating:['Facteurs Aggravants'],medications:['Médicaments'],interventions:['Interventions'],environment:['Environnements','Environnement'],tags:['Activités Significatives','Activités significatives']};
// v0.4.3 : retrouver les valeurs des enregistrements MMP sans modifier les données.
// La clé d'affichage « activities » correspond à la clé de stockage « tags ».
function mrHistoricalValues(r,key){
 const values=[];
 const add=v=>{if(Array.isArray(v))v.forEach(add);else if(typeof v==='string'&&v.trim())v.split(/[,;\n]+/).forEach(part=>{if(part.trim())values.push(part.trim())})};
 const norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
 const actualKey=key==='activities'?'tags':key;
 add(r[actualKey]);
 if(key==='activities')add(r.activities); // compatibilité avec les anciennes sauvegardes
 if(key==='locations')add(r.location);
 const original=r.mmpOriginalFields||{};
 const known=(MR_LEGACY_FIELDS[actualKey]||[]).map(norm);
 const isMedication=v=>/\d\s*(?:mg|mcg|µg|ml|g)\b|\b(?:comprim[eé]s?|g[eé]lules?|injection|patch(?:s)?|parac[eé]tamol|ibuprof[eè]ne|neurodol|dafalgan)\b/i.test(v);
 for(const [field,value] of Object.entries(original)){
  const f=norm(field);
  if(known.includes(f)||(key==='activities'&&f.startsWith('activitessignificativ'))||
     (key==='medications'&&/^(medicaments|traitementsmedicamenteux|prisesmedicamenteuses)/.test(f))){add(value);continue}
  if((key==='medications'||key==='interventions')&&/^(facteursinefficaces|facteurssoulageants)$/.test(f)){
   const items=[];
   const collect=v=>{if(Array.isArray(v))v.forEach(collect);else if(typeof v==='string')v.split(/[,;\n]+/).forEach(x=>{if(x.trim())items.push(x.trim())})};
   collect(value);
   for(const item of items)if(key==='medications'?isMedication(item):!isMedication(item))add(item);
  }
 }
 // Les interventions non médicamenteuses de MMP sont aussi stockées dans « relieving ».
 if(key==='interventions'){
  const items=[];
  const collect=v=>{if(Array.isArray(v))v.forEach(collect);else if(typeof v==='string')v.split(/[,;\n]+/).forEach(x=>{if(x.trim())items.push(x.trim())})};
  collect(r.relieving);
  for(const item of items)if(!isMedication(item))add(item);
 }
 return values;
}

function mrGroupHtml(key,selected=[],details={}){
 const g=MR_GROUPS[key],used=mrSort(formData.flatMap(r=>mrHistoricalValues(r,key)).concat(selected||[]));
 const proposals=mrSort(g.options.filter(x=>!used.includes(x)));
 return `<details class="mr-factor" data-factor="${key}"><summary>${esc(g.title)} <small class="mr-count">${selected.length?'('+selected.length+')':''}</small></summary><div class="mr-factor-body"><div class="mr-factor-primary"><p class="muted">Déjà utilisés</p>${used.map(v=>mrChoice(v,selected)+(key==='medications'||key==='interventions'?mrEffectHtml(key,v,details):'')).join('')}<button type="button" class="button secondary mr-more">Autre…</button><button type="button" class="button secondary mr-close">Retour</button></div><div class="mr-factor-secondary" hidden><p class="muted">Autres propositions</p>${proposals.map(v=>mrChoice(v,selected)+(key==='medications'||key==='interventions'?mrEffectHtml(key,v,details):'')).join('')}<button type="button" class="button secondary mr-add">Autre…</button><button type="button" class="button secondary mr-back">Retour</button></div><div class="mr-factor-new" hidden><label>Nouvelle valeur <input class="mr-new-input" maxlength="120" placeholder="Nouvelle proposition"></label><button type="button" class="button mr-confirm">Ajouter</button><button type="button" class="button secondary mr-new-back">Retour</button></div></div></details>`;
}
// Effets déclarés : ne pas confondre utilisation, efficacité et absence d'évaluation.
const MR_EFFECTS=[['unknown','Non évalué'],['better','Amélioration'],['same','Aucun changement'],['worse','Aggravation']];
function mrEffectHtml(key,value,details={}){
 const info=details?.[value]||{};
 return `<div class="mr-effect-detail" data-effect-for="${esc(value)}" ${details?.[value]?'':'hidden'}><div class="mr-effect-heading">${esc(value)} — résultat observé</div>${key==='medications'?`<div class="mr-med-quantity"><label>Quantité prise <input class="mr-quantity" type="number" min="0" step="any" inputmode="decimal" value="${esc(info.quantity??'')}" placeholder="Ex. 2"></label><label>Unité <select class="mr-unit">${["autre", "comprimé(s)", "dose(s)", "dragée(s)", "gélule(s)", "goutte(s)", "ml", "patch(s)", "sachet(s)"].map(u=>`<option value="${u}" ${(info.unit||'comprimé(s)')===u?'selected':''}>${u}</option>`).join('')}</select></label></div><label>Précision (facultatif) <input class="mr-dose" value="${esc(info.dose||'')}" maxlength="80" placeholder="Ex. prise fractionnée"></label>`:''}<label>Effet ressenti <select class="mr-effect-select">${MR_EFFECTS.map(([v,label])=>`<option value="${v}" ${info.effect===v?'selected':''}>${label}</option>`).join('')}</select></label></div>`;
}
function mrChoice(v,selected){return `<label class="mr-choice"><input type="checkbox" value="${esc(v)}" ${selected.includes(v)?'checked':''}> ${esc(v)}</label>`}
function mrMomentHtml(moment={}){return `<details class="mr-factor"><summary>Moment — évolution dans la journée</summary><div class="mr-moment"><div class="mr-moment-header"><span>Période</span><span>Constante</span><span>Intermittente</span><span>Aiguë</span></div>${['Matin','Midi','Soir','Nuit'].map(p=>`<div class="mr-moment-row"><strong>${p}</strong>${['Constante','Intermittente','Aiguë'].map(t=>`<label title="${p} : ${t}"><input type="checkbox" data-period="${p}" value="${t}" ${(moment[p]||[]).includes(t)?'checked':''}><span class="sr-only">${p} ${t}</span></label>`).join('')}</div>`).join('')}</div></details>`}
function mrExtraHtml(x){
 const old=x||{},groups=Object.keys(MR_GROUPS);
 const customs=mrSort([...formData.flatMap(r=>Object.keys(r.customGroups||{})),...Object.keys(old.customGroups||{})]).filter(k=>!mrIsLegacyRehabGroup(k));
 return `<div class="mr-factor-list">${mrGroupHtml('locations',old.locations|| (old.location?[old.location]:[]))}${groups.filter(k=>!['locations','medications','interventions','environment'].includes(k)).map(k=>mrGroupHtml(k,old[k]||[])).join('')}${mrGroupHtml('medications',old.medications||[],old.treatmentDetails?.medications||{})}${mrGroupHtml('interventions',old.interventions||[],old.treatmentDetails?.interventions||{})}${mrMomentHtml(old.moment||{})}${mrGroupHtml('environment',old.environment||[])}<div id="mr-custom-groups">${customs.map(k=>mrCustomHtml(k,old.customGroups?.[k]||[])).join('')}</div><div class="mr-factor"><button type="button" class="button secondary" id="mr-add-group">Autres… (ajouter un groupe)</button></div></div>`;
}
function mrCustomHtml(name,selected=[]){const used=mrSort(formData.flatMap(r=>r.customGroups?.[name]||[]).concat(selected));return `<details class="mr-factor" data-custom="${esc(name)}"><summary>${esc(name)}</summary><div class="mr-factor-body"><div class="mr-factor-primary"><p class="muted">Déjà utilisés</p>${used.map(v=>mrChoice(v,selected)).join('')}<button type="button" class="button secondary mr-more">Autre…</button><button type="button" class="button secondary mr-close">Retour</button></div><div class="mr-factor-secondary" hidden><button type="button" class="button secondary mr-add">Autre…</button><button type="button" class="button secondary mr-back">Retour</button></div><div class="mr-factor-new" hidden><label>Nouvelle valeur <input class="mr-new-input" maxlength="120"></label><button type="button" class="button mr-confirm">Ajouter</button><button type="button" class="button secondary mr-new-back">Retour</button></div></div></details>`}
function mrWire(){
 document.querySelectorAll('.mr-factor').forEach(g=>{
  const primary=g.querySelector('.mr-factor-primary'),secondary=g.querySelector('.mr-factor-secondary'),creation=g.querySelector('.mr-factor-new');if(!primary)return;
  const switchTo=(s)=>{primary.hidden=s!=='primary';secondary.hidden=s!=='secondary';creation.hidden=s!=='new'};g.addEventListener('toggle',()=>{if(!g.open)switchTo('primary')});
  g.querySelector('.mr-more').onclick=()=>switchTo('secondary');g.querySelector('.mr-close').onclick=()=>{g.open=false;switchTo('primary')};g.querySelector('.mr-back').onclick=()=>{g.open=false;switchTo('primary')};g.querySelector('.mr-add').onclick=()=>{switchTo('new');g.querySelector('.mr-new-input').focus()};g.querySelector('.mr-new-back').onclick=()=>{g.open=false;switchTo('primary')};
  if(['medications','interventions'].includes(g.dataset.factor)){
   const sync=()=>g.querySelectorAll('.mr-choice input').forEach(c=>{const box=c.closest('.mr-choice').nextElementSibling;if(box?.classList.contains('mr-effect-detail'))box.hidden=!c.checked});
   g.addEventListener('change',e=>{if(e.target.matches('.mr-choice input'))sync()});sync();
  }
  g.querySelector('.mr-confirm').onclick=()=>{const i=g.querySelector('.mr-new-input'),value=i.value.trim();if(!value)return;const existing=[...g.querySelectorAll('.mr-choice input')].find(el=>el.value.toLocaleLowerCase('fr')===value.toLocaleLowerCase('fr'));if(existing){existing.checked=true;switchTo('primary');g.open=false;return}const el=document.createElement('label');el.className='mr-choice';const check=document.createElement('input');check.type='checkbox';check.value=value;check.checked=true;el.append(check,document.createTextNode(' '+value));primary.insertBefore(el,g.querySelector('.mr-more'));
  if(['medications','interventions'].includes(g.dataset.factor)){const template=document.createElement('div');template.innerHTML=mrEffectHtml(g.dataset.factor,value);const detail=template.firstElementChild;detail.hidden=false;primary.insertBefore(detail,g.querySelector('.mr-more'))}i.value='';switchTo('primary');g.open=false};
 });
 const add=document.getElementById('mr-add-group');if(add)add.onclick=()=>{const n=prompt('Nom du nouveau groupe :')?.trim();if(!n)return;const container=document.getElementById('mr-custom-groups');if([...container.querySelectorAll('[data-custom]')].some(g=>g.dataset.custom.toLocaleLowerCase('fr')===n.toLocaleLowerCase('fr')))return alert('Ce groupe existe déjà.');container.insertAdjacentHTML('beforeend',mrCustomHtml(n));mrWire()};
}

function chips(name,opts,values=[]){return `<div class="chips" data-chips="${name}">${opts.map(o=>`<button type="button" class="chip ${values.includes(o)?'sel':''}" data-val="${esc(o)}" aria-pressed="${values.includes(o)}">${esc(o)}</button>`).join('')}</div>`}function scale(score){return `<div class="scale" id="scale">${Array.from({length:11},(_,i)=>`<button type="button" data-score="${i}" class="${score===i?'sel':''}" aria-pressed="${score===i}">${i}</button>`).join('')}</div>`}function mrRehabRows(record){
 const raw=record?.reeducation?.exercices;
 return Array.isArray(raw)?Array.from({length:3},(_,i)=>({...raw[i]})):Array.from({length:3},(_,i)=>i===0?{...record?.reeducation}:{});
}
function mrRehabHtml(x){
 const rows=mrRehabRows(x);
 const fields=[['matiere','Matière'],['ressentis','Ressentis'],['douleur','Douleur']];
 const options=Object.fromEntries(fields.map(([key])=>[key,mrSort(formData.filter(r=>r.type===MR_REHAB_TYPE).flatMap(r=>mrRehabRows(r).map(e=>e[key])).filter(Boolean))]));
 return `<div class="mr-rehab-three">${rows.map((row,i)=>`<fieldset class="mr-rehab-column"><legend>Exercice ${i+1}</legend>${fields.map(([key,label])=>`<div class="field"><label for="mr-rehab-${i}-${key}">${label}</label><div class="mr-rehab-picker"><input id="mr-rehab-${i}-${key}" data-rehab-field="${key}" maxlength="160" autocomplete="off" value="${esc(row[key]||'')}" placeholder="Choisir ou écrire…"><button type="button" class="mr-rehab-open" aria-label="Afficher les choix ${label}" aria-expanded="false">▾</button><div class="mr-rehab-menu" hidden>${options[key].map(v=>`<button type="button" class="mr-rehab-option" data-value="${esc(v)}">${esc(v)}</button>`).join('')}</div></div></div>`).join('')}<div class="field"><label for="mr-rehab-${i}-duree">Durée</label><select id="mr-rehab-${i}-duree"><option value="">— Choisir —</option>${['0 min.','<5 min.','>5 min.'].map(v=>`<option value="${esc(v)}" ${row.duree===v?'selected':''}>${esc(v)}</option>`).join('')}</select></div></fieldset>`).join('')}</div>`;
}

function form(x){let type=x?.type||window.nextType||'pain';window.nextType=null;const types=[['pain','Ressenti / douleur'],['daily','Bilan quotidien / capacités'],[MR_REHAB_TYPE,MR_REHAB_TYPE],...[...new Set(formData.map(r=>r.type).filter(t=>t!=='pain'&&t!=='daily'&&t!==MR_REHAB_TYPE))].sort((a,b)=>a.localeCompare(b,'fr')).map(t=>[t,t])];if(!types.some(([v])=>v===type))types.push([type,type]);const locations=mrSort([...MR_LOCATIONS,...formData.map(r=>String(r.location||'').trim()).filter(Boolean)]);const custom=type!=='pain'&&type!=='daily';const painLike=type!=='daily';const rehab=type===MR_REHAB_TYPE;return `<div class="mr-entry-heading"><h1>${x?'Modifier une entrée':'Nouvelle saisie'}</h1><span>Rapide d’abord, détails seulement si tu le souhaites.</span></div><form id="entry" class="card"><div class="field"><label for="mr-section-choice">Cas</label><select required id="mr-section-choice">${mrCaseOptions(x?mrAssignSection(x).caseId:caseId)}</select></div><div class="mr-entry-top"><div class="field"><label for="type">Type d’enregistrement</label><select id="type">${types.map(([v,l])=>`<option value="${esc(v)}" ${v===type?'selected':''}>${esc(l)}</option>`).join('')}<option value="__other__">Autre…</option></select><input id="type-other" type="text" maxlength="100" placeholder="Nouveau type d’enregistrement" hidden></div><div class="field"><label for="when">${painLike?'Date et heure':'Date'}</label><input id="when" type="${painLike?'datetime-local':'date'}" required value="${esc(x?.when||(painLike?nowLocal():dateLocal()))}"></div></div>${rehab?mrRehabHtml(x):`<div class="field mr-score-field"><label>${painLike?'Intensité du ressenti':'Capacité fonctionnelle'}</label>${x?.score===null?'<p class="muted">Score non renseigné dans MMP. Choisis une valeur seulement si tu souhaites le compléter.</p>':''}${scale(x?.score===null?null:x?.score??5)}</div>${painLike?`${mrExtraHtml(x)}`:`<div class="mr-factor-list">${mrGroupHtml('activities',x?.tags||[])}</div>`}`}<div class="field"><label for="note">Remarques (facultatif)</label><textarea id="note" placeholder="Ce que je souhaite retenir…">${esc(x?.note||'')}</textarea></div><div class="actions"><button class="button" type="submit">Enregistrer</button><button class="button secondary" type="button" id="cancel-edit">Annuler</button></div></form>`}
// Gestion collective V60 : mêmes sources historiques que « Déjà utilisés ».
// Ne modifie ni les notes libres ni les métadonnées de provenance.
function mrFactorValues(data,key){return mrSort(data.flatMap(r=>mrHistoricalValues(r,key)).concat(MR_GROUPS[key].options))}
function mrReplaceFactor(record,key,source,target){
 const r={...record};let changed=false;
 const norm=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
 const actualKey=key==='activities'?'tags':key;
 const known=(MR_LEGACY_FIELDS[actualKey]||[]).map(norm);
 const isMedication=v=>/\d\s*(?:mg|mcg|µg|ml|g)\b|\b(?:comprim[eé]s?|g[eé]lules?|injection|patch(?:s)?|parac[eé]tamol|ibuprof[eè]ne|neurodol|dafalgan)\b/i.test(v);
 const replaceValue=v=>{
  if(Array.isArray(v)){
   let out=v.map(item=>replaceValue(item)).filter(item=>item!==null&&item!=='');
   return [...new Set(out)];
  }
  if(typeof v!=='string')return v;
  // Même découpage que la liste historique, mais préserve les séparateurs
  // lorsque le facteur ne se trouve pas dans cette chaîne.
  const parts=v.split(/([,;\n]+)/);
  if(!parts.some(part=>part.trim()===source))return v;
  changed=true;
  return parts.map(part=>part.trim()===source?(target||''):part).join('')
   .split(/[,;\n]+/).map(part=>part.trim()).filter(Boolean).join('; ');
 };
 const replaceProperty=(obj,prop)=>{
  if(!Object.prototype.hasOwnProperty.call(obj,prop))return;
  obj[prop]=replaceValue(obj[prop]);
 };
 replaceProperty(r,actualKey);
 if(key==='activities')replaceProperty(r,'activities');
 if(key==='locations'&&r.location===source){r.location=target||'';changed=true}
 if(key==='interventions')replaceProperty(r,'relieving');
 if(r.mmpOriginalFields&&typeof r.mmpOriginalFields==='object'&&!Array.isArray(r.mmpOriginalFields)){
  const original={...r.mmpOriginalFields};
  for(const [field,value] of Object.entries(original)){
   const f=norm(field);
   let eligible=known.includes(f)||
    (key==='activities'&&f.startsWith('activitessignificativ'))||
    (key==='medications'&&/^(medicaments|traitementsmedicamenteux|prisesmedicamenteuses)/.test(f));
   if(!eligible&&(key==='medications'||key==='interventions')&&/^(facteursinefficaces|facteurssoulageants)$/.test(f)){
    // Les deux catégories partagent ces champs MMP ; modifier uniquement
    // les termes de la catégorie affichée.
    eligible=(key==='medications'?isMedication(source):!isMedication(source));
   }
   if(eligible)original[field]=replaceValue(value);
  }
  if(changed)r.mmpOriginalFields=original;
 }
 if(changed){
  // Détails d'efficacité liés au libellé, lorsqu'ils existent.
  if((key==='medications'||key==='interventions')&&r.treatmentDetails?.[key]){
   const treatmentDetails={...r.treatmentDetails},details={...treatmentDetails[key]};
   if(Object.prototype.hasOwnProperty.call(details,source)){
    if(target&&!Object.prototype.hasOwnProperty.call(details,target))details[target]=details[source];
    delete details[source];
    treatmentDetails[key]=details;r.treatmentDetails=treatmentDetails;
   }
  }
  r.updatedAt=new Date().toISOString();
 }
 return {record:r,changed};
}
function mrWireFactorManager(data){
 const group=$('#factor-group'),source=$('#factor-source'),action=$('#factor-action'),wrap=$('#factor-target-wrap'),feedback=$('#factor-feedback');if(!group)return;
 const fill=()=>{const values=mrSort(data.flatMap(r=>mrHistoricalValues(r,group.value)));source.innerHTML=values.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');updateTarget()};
 const updateTarget=()=>{
  wrap.hidden=action.value==='delete';
  if(action.value==='rename'){
   wrap.innerHTML='<label for="factor-new-name">Nouveau nom</label><input id="factor-new-name" maxlength="120" placeholder="Nouveau nom du facteur">';
  }else{
   wrap.innerHTML='<label for="factor-target">Facteur de destination</label><select id="factor-target"></select>';
   const t=$('#factor-target');
   t.innerHTML=mrFactorValues(data,group.value).filter(v=>v!==source.value).map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('');
  }
 };
 group.onchange=fill;source.onchange=updateTarget;action.onchange=updateTarget;fill();
 $('#factor-apply').onclick=async()=>{
  const key=group.value,old=source.value,mode=action.value,dest=mode==='delete'?null:mode==='rename'?($('#factor-new-name')?.value||'').trim():$('#factor-target')?.value;
  if(!old)return alert('Choisis un facteur.');
  if(mode!=='delete'&&(!dest||dest===old))return alert('Choisis un autre nom ou une destination.');
  const modifications=data.map(r=>mrReplaceFactor(r,key,old,dest));
  const affected=modifications.filter(x=>x.changed);
  if(!affected.length)return alert('Ce facteur n’est présent dans aucun champ modifiable. Aucun changement effectué.');
  const verb=mode==='delete'?'Supprimer':mode==='rename'?'Renommer':'Fusionner';
  if(!confirm(`${verb} « ${old} » ${dest?'vers « '+dest+' » ':''} dans ${affected.length} enregistrement(s) ? Une sauvegarde complète sera téléchargée avant modification.`))return;
  download('Mon_Ressenti_avant_correction_'+dateLocal()+'.json',JSON.stringify({format:'mon-ressenti',schemaVersion:1,exportedAt:new Date().toISOString(),records:data},null,2),'application/json');
  const t=db.transaction(STORE,'readwrite'),store=t.objectStore(STORE);
  affected.forEach(x=>store.put(x.record));
  try{
   await new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)});
   feedback.textContent=`${affected.length} enregistrement(s) mis à jour. Sauvegarde préalable téléchargée.`;
   setTimeout(()=>show('settings'),600);
  }catch(e){alert('Modification interrompue : '+e.message)}
 };
}
function settings(){return heading('Réglages','Profil, sauvegardes et importations.')+`<div class="card"><h2>Profil</h2><p class="muted">Informations reprises dans les trois rapports. Enregistrement local.</p><div class="mr-profile-fields"><label>Prénom<input id="mr-profile-firstName" type="text" value="${esc(localStorage.getItem('mr-report-firstName')||'')}"></label><label>Nom<input id="mr-profile-lastName" type="text" value="${esc(localStorage.getItem('mr-report-lastName')||'')}"></label><label>Date de naissance<input id="mr-profile-dob" type="date" value="${esc(localStorage.getItem('mr-report-dob')||'')}"></label><label>Date des premiers symptômes<input id="mr-profile-onset" type="date" value="${esc(localStorage.getItem('mr-report-onset')||'')}"></label><label>Localisation initiale<input id="mr-profile-initialLocation" type="text" value="${esc(localStorage.getItem('mr-report-initialLocation')||'')}"></label><label>Date du diagnostic<input id="mr-profile-diagnosisDate" type="date" value="${esc(localStorage.getItem('mr-report-diagnosisDate')||'')}"></label><label>Syndrome / diagnostic déclaré<input id="mr-profile-syndrome" type="text" value="${esc(localStorage.getItem('mr-report-syndrome')||'')}"></label></div><button type="button" class="button" id="mr-profile-save">Enregistrer le profil</button><span id="mr-profile-feedback" class="muted"></span></div><div class="card"><h2>Sauvegarder et restaurer</h2><p class="muted">Sauvegarde complète JSON. La restauration fusionne par identifiant.</p><div class="actions"><button class="button" id="backup">Sauvegarder JSON</button><button class="button secondary" id="csv">Exporter CSV</button><label class="button secondary" for="restore">Importer JSON</label><input type="file" id="restore" accept=".json,application/json" hidden></div></div><div class="card"><h2>Migration MMP · transfert définitif</h2><p>Importer le fichier JSON privé préparé à partir du rapport complet du 13.10.2026. Aucun document n’est envoyé à GitHub.</p><label class="button" for="mmpfile">Choisir le fichier MMP JSON</label><input type="file" id="mmpfile" accept=".json,application/json" hidden><div id="mmp-preview" class="footnote"></div><p class="footnote">Les heures MMP disponibles sont conservées. Les notes des bilans non encore extraites du PDF restent inconnues. Les champs originaux sont conservés.</p><button class="button secondary" id="mmpclear">Effacer uniquement les imports MMP</button></div><div class="card"><h2>Nettoyage de la rééducation</h2><p class="muted">Supprimer l’ancien groupe de cases « Rééducation de la hyposensibilité » créé dans les facteurs de douleur, sans supprimer les autres groupes ni les enregistrements. Une sauvegarde JSON est téléchargée avant toute modification.</p><button type="button" class="button secondary" id="mr-rehab-clean">Nettoyer les anciens champs</button></div><div class="card"><h2>Gestion des facteurs</h2><p class="muted">Renommer, fusionner ou supprimer un terme dans tous les enregistrements. Une sauvegarde JSON est téléchargée avant toute modification.</p><label for="factor-group">Groupe</label><select id="factor-group">${Object.entries(MR_GROUPS).map(([k,g])=>`<option value="${k}">${esc(g.title)}</option>`).join('')}</select><label for="factor-source">Facteur à modifier</label><select id="factor-source"></select><label for="factor-action">Opération</label><select id="factor-action"><option value="merge">Fusionner avec un autre facteur</option><option value="rename">Renommer</option><option value="delete">Supprimer le facteur</option></select><div id="factor-target-wrap"><label for="factor-target">Facteur de destination</label><select id="factor-target"></select></div><button class="button" type="button" id="factor-apply">Appliquer aux enregistrements</button><p class="muted" id="factor-feedback"></p></div><div class="card"><h2>À propos</h2><p>Mon Ressenti · Observer pour comprendre. Comprendre pour agir. Agir pour mieux vivre. · v0.4.3</p><p class="muted">Journal personnel, pas une application médicale. Stockage local.</p></div>`}
function download(filename,content,mime){let a=document.createElement('a'),url=URL.createObjectURL(new Blob([content],{type:mime}));a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)}function csvEscape(x){return '"'+String(x??'').replace(/"/g,'""')+'"'}

// Rapport v0.4.3 : l'application reste en mémoire, avec ses événements et sa base locale.
let mrReportSaved=null;
window.MonRessentiShowReport=function(html){
  if(mrReportSaved)return;
  mrRemember();history.pushState({...mrSnapshot(),index:++mrNavIndex,report:true},'');
  const doc=new DOMParser().parseFromString(html,'text/html');
  const styles=[...doc.querySelectorAll('style')];
  const original=document.createDocumentFragment();
  while(document.body.firstChild)original.appendChild(document.body.firstChild);
  const reportStyle=document.createElement('style');
  reportStyle.textContent=styles.map(s=>s.textContent).join('\n');
  document.head.appendChild(reportStyle);
  const title=document.title;
  mrReportSaved={original,reportStyle,title};
  while(doc.body.firstChild)document.body.appendChild(doc.body.firstChild);
  document.body.dataset.mrReportMode=doc.body.dataset.mrReportMode||'all';
  // v0.4.3 : pagination réelle, exécutée AVANT l'impression.
  // Les scripts intégrés dans un document DOMParser ne sont pas exécutés lors du transfert.
  (function(){
 function paginate(){
  const old=[...document.querySelectorAll('article.sheet')];
  if(!old.length)return;
  const footer=old[0].querySelector('.report-foot');if(!footer)return;
  const blocks=[];
  for(const page of old){
   for(const child of [...page.children]){
    if(child.classList.contains('report-foot'))continue;
    if(child.classList.contains('mr-analysis-page')){
     const intro=document.createElement('section');intro.className='section mr-analysis-page';
     for(const item of [...child.children]){
      if(item.classList.contains('mr-analysis-item')){
       if(intro.children.length){blocks.push(intro.cloneNode(true));intro.replaceChildren()}
       const wrapper=document.createElement('section');wrapper.className='section mr-analysis-page';wrapper.appendChild(item);blocks.push(wrapper);
      }else intro.appendChild(item);
     }
     if(intro.children.length)blocks.push(intro);
    }else blocks.push(child);
   }
  }
  const parent=old[0].parentNode;
  const marker=document.createComment('pagination');parent.insertBefore(marker,old[0]);
  old.forEach(p=>p.remove());
  let pages=[],page;
  function addPage(){
   page=document.createElement('article');page.className='sheet'+(pages.length?' second':'');
   page.appendChild(footer.cloneNode(true));
   parent.insertBefore(page,marker);pages.push(page);return page;
  }
  function fits(){
   const foot=page.querySelector('.report-foot');
   const contents=[...page.children].filter(n=>n!==foot);
   if(!contents.length)return true;
   return contents[contents.length-1].getBoundingClientRect().bottom <= foot.getBoundingClientRect().top-12;
  }
  function append(block){
   page.insertBefore(block,page.querySelector('.report-foot'));
   if(fits())return;
   block.remove();
   // Ne jamais déplacer une rubrique déjà remplie ou renverser l'ordre des paragraphes.
   if(page.children.length>1)addPage();
   page.insertBefore(block,page.querySelector('.report-foot'));
   if(fits())return;
   // Pour un tableau plus haut qu'une page, séparer uniquement à une frontière de ligne.
   const table=block.querySelector('table');let tbody=table?.querySelector('tbody');
   if(!tbody||tbody.rows.length<2)return;
   const allRows=[...tbody.rows].map(row=>row.cloneNode(true));
   tbody.replaceChildren();
   let index=0;
   while(index<allRows.length){
    const row=allRows[index].cloneNode(true);
    tbody.appendChild(row);
    if(fits()){index++;continue;}
    row.remove();
    if(tbody.rows.length===0){
     // Une ligne isolée trop haute doit rester visible, jamais supprimée.
     tbody.appendChild(allRows[index].cloneNode(true));index++;
    }
    if(index<allRows.length){
     addPage();
     const continuation=block.cloneNode(true);
     continuation.querySelector('tbody').replaceChildren();
     page.insertBefore(continuation,page.querySelector('.report-foot'));
     block=continuation;
     tbody=continuation.querySelector('tbody');
    }
   }
  }
  addPage();
  for(const block of blocks)append(block);
  marker.remove();
  const reportType=({cover:'Analyses des enregistrements',detail:'Synthèse et statistiques',all:'Analyses et statistiques'}[document.body.dataset.mrReportMode]||'Analyses et statistiques');
  pages.forEach((p,i)=>{const spans=p.querySelectorAll('.report-foot span');if(spans[1]){spans[1].replaceChildren();const label=document.createElement('strong');label.textContent=reportType;spans[1].append(label,document.createElement('br'),document.createTextNode('Page '+(i+1)+' / '+pages.length));}});
 }
 paginate();
  })();
  const now=new Date();
  const pad=n=>String(n).padStart(2,'0');
  const stamp=`${now.getFullYear()}-${pad(now.getMonth()+1)}-${pad(now.getDate())}_${pad(now.getHours())}-${pad(now.getMinutes())}`;
  const mode=doc.body.getAttribute('data-mr-report-mode');
  const suffix=({cover:'Garde',detail:'Rapport',all:'Ensemble'})[mode]||'Ensemble';
  // Le rapport de thérapie fournit son titre descriptif dans son document HTML.
  // Conserver ce titre lors du transfert dans la page active, sinon le nom
  // générique MR_Ensemble remplace celui proposé au dialogue PDF.
  document.title=mode==='therapy'&&doc.title ? `${stamp}_${doc.title}` : `${stamp}_MR_${suffix}`;
  // Diagnostic local, sans stockage ni transfert de données.
  const printButton=document.getElementById('report-print');
  if(printButton){
    printButton.removeAttribute('onclick');
    printButton.addEventListener('click',function(e){
      e.preventDefault();
      const lines=[];
      const stamp=()=>new Date().toLocaleTimeString('fr-CH');
      const add=(v)=>{lines.push(stamp()+' — '+v);showResult();};
      const showResult=()=>{
        let panel=document.getElementById('mr-print-diagnostic');
        if(!panel){
          panel=document.createElement('div');panel.id='mr-print-diagnostic';
          panel.style.cssText='position:fixed;z-index:2147483647;bottom:12px;left:12px;right:12px;background:#fff;color:#123;padding:14px;border:3px solid #187a85;border-radius:10px;box-shadow:0 2px 25px #0006;font:15px system-ui;max-height:55vh;overflow:auto';
          panel.innerHTML='<strong>Diagnostic impression · v0.4.3</strong><p style="font-size:12px">Test indépendant du rapport : une page de texte neutre, sans donnée personnelle.</p><pre id="mr-print-log" style="white-space:pre-wrap;font:13px system-ui"></pre><button type="button" id="mr-print-minimal" style="padding:9px;margin-right:8px">Tester impression simple</button><button type="button" id="mr-print-dismiss" style="padding:9px">Fermer le diagnostic</button>';
          panel.querySelector('#mr-print-minimal').onclick=()=>{
            add('Test simple : clic reçu, création d’une feuille neutre');
            // Conserve les deux feuilles et le rapport : seul le rendu imprimé est temporairement remplacé.
            const test=document.createElement('div');test.id='mr-print-minimal-sheet';
            test.textContent='TEST IMPRESSION — MON RESSENTI v0.4.3';
            test.style.cssText='display:none';
            const css=document.createElement('style');
            css.textContent='@media print{body > :not(#mr-print-minimal-sheet){display:none!important}#mr-print-minimal-sheet{display:block!important;position:static!important;font:22px Arial,sans-serif!important;margin:20mm!important;color:#000!important}}';
            document.head.appendChild(css);document.body.appendChild(test);
            let done=false;
            const cleanup=()=>{if(done)return;done=true;css.remove();test.remove();};
            window.addEventListener('afterprint',()=>{add('Test simple : afterprint reçu');cleanup();},{once:true});
            try{add('Test simple : appel direct de window.print()');window.print();add('Test simple : window.print() terminé');}
            catch(err){add('Test simple : erreur '+err.message);}
            setTimeout(()=>{cleanup();add('Test simple : contrôle terminé (aperçu visible ou non ?)');},3000);
          };
          document.body.appendChild(panel);
          panel.querySelector('#mr-print-dismiss').onclick=()=>panel.remove();
        }
        panel.querySelector('#mr-print-log').textContent=lines.join('\n');
      };
      add('Clic reçu sur le bouton du rapport');
      add('window.print : '+typeof window.print);
      add('Contexte : '+(window.matchMedia('(display-mode: standalone)').matches?'PWA autonome':'navigateur / autre'));
      add('Document : '+document.readyState+' ; feuilles A4 : '+document.querySelectorAll('.sheet').length);
      let before=false,after=false;
      const onBefore=()=>{before=true;add('Événement beforeprint reçu');};
      const onAfter=()=>{after=true;add('Événement afterprint reçu');};
      window.addEventListener('beforeprint',onBefore,{once:true});
      window.addEventListener('afterprint',onAfter,{once:true});
      try{add('Appel de window.print()');window.print();add('window.print() a rendu la main');}
      catch(err){add('ERREUR : '+err.name+' : '+err.message);}
      setTimeout(()=>add('Après 2 secondes : beforeprint='+before+' ; afterprint='+after),2000);
    });
  }
  const close=document.getElementById('report-close');
  if(close)close.addEventListener('click',e=>{e.preventDefault();window.MonRessentiReturnToApp();});
  window.scrollTo(0,0);
};
window.MonRessentiReturnToApp=function(fromHistory=false){
  if(mrReportSaved&&!fromHistory){history.back();return;}
  const saved=mrReportSaved;
  if(!saved){window.location.href='./index.html';return;}
  document.body.replaceChildren();
  document.body.appendChild(saved.original);
  saved.reportStyle.remove();
  document.title=saved.title;
  delete document.body.dataset.mrReportMode;
  mrReportSaved=null;
  window.scrollTo(0,0);
};

function mrWireTransfers(root=document){root.querySelectorAll('[data-transfer]').forEach(b=>b.onclick=async()=>{const r=await get(b.dataset.transfer);if(!r)return;const choices=mrCases().filter(c=>c.id!==r.caseId);if(!choices.length)return alert('Créer d’abord un autre cas.');const d=document.createElement('dialog');d.innerHTML=`<form><h2>Transférer vers un cas</h2><select required>${choices.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('')}</select><div class="actions"><button class="button">Transférer</button><button type="button" class="button secondary">Annuler</button></div></form>`;document.body.append(d);d.onclose=()=>d.remove();d.querySelector('[type=button]').onclick=()=>d.close();d.querySelector('form').onsubmit=async e=>{e.preventDefault();const c=choices.find(c=>c.id===d.querySelector('select').value);if(!c)return;await put({...r,section:c.section,caseId:c.id});d.close();show(page)};d.showModal()})}
function wire(data){
 if(section==='crps'&&['docs','maps','therapy'].includes(page))mrWireExtra(page);if(['docs','links','library'].includes(page))libWire();
 mrWireTransfers();
 if($('#mr-analysis-case'))$('#mr-analysis-case').onchange=e=>{mrAnalysisCase=e.target.value;show('stats')};
 if($('#mr-case-add'))$('#mr-case-add').onclick=()=>mrOpenCase();
 document.querySelectorAll('[data-case-edit]').forEach(b=>b.onclick=()=>mrOpenCase(mrCases().find(c=>c.id===b.dataset.caseEdit)));
 document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>mrNavigate('section',()=>{caseId=b.dataset.case;editing=null;filter='all';journalQuery='';journalDate='';}));
 document.querySelectorAll("[data-section]").forEach(b=>b.onclick=()=>mrNavigate("cases",()=>{section=b.dataset.section;caseId="";editing=null;filter="all";journalQuery="";journalDate="";}));
  mrWire();
  const rootTest=document.getElementById('print-root-test');
  if(rootTest)rootTest.onclick=()=>{
    const result=document.getElementById('print-root-result');
    const lines=[];
    const log=t=>{lines.push(new Date().toLocaleTimeString('fr-CH')+' — '+t);result.textContent=lines.join('\n');result.style.whiteSpace='pre-line';};
    log('Clic reçu dans Réglages');
    log('Contexte : '+(window.matchMedia('(display-mode: standalone)').matches?'PWA autonome':'navigateur / autre'));
    log('window.print : '+typeof window.print);
    let before=false,after=false;
    window.addEventListener('beforeprint',()=>{before=true;log('beforeprint reçu')},{once:true});
    window.addEventListener('afterprint',()=>{after=true;log('afterprint reçu')},{once:true});
    // Ne remplace ni la page ni le rapport : le CSS print temporaire masque
    // le reste de l'application et affiche uniquement une phrase neutre.
    const test=document.createElement('div');test.id='mr-root-print-test';
    test.textContent='Test impression Mon Ressenti v0.4.3 — page neutre.';
    const style=document.createElement('style');
    style.textContent='@media screen {#mr-root-print-test{display:none}} @media print {body > *:not(#mr-root-print-test){display:none!important} #mr-root-print-test{display:block!important;position:static!important;color:black!important;background:white!important;font:18pt Arial,sans-serif!important;padding:20mm!important}}';
    document.body.append(test,style);
    try{log('Appel direct de window.print() depuis Réglages');window.print();log('window.print() a rendu la main');}
    catch(err){log('ERREUR : '+err.name+' : '+err.message);}
    setTimeout(()=>{log('Bilan : beforeprint='+before+' ; afterprint='+after);test.remove();style.remove()},2500);
  };
  const cacheCheck=document.getElementById('cache-check');
  if(cacheCheck)cacheCheck.onclick=async()=>{
    const result=document.getElementById('cache-result');
    cacheCheck.disabled=true;
    result.textContent='Vérification des fichiers en ligne…';
    try{
      // Les données IndexedDB et localStorage ne sont jamais touchées.
      if(!navigator.onLine)throw Error('Appareil hors connexion. Réessaie avec Internet.');
      const paths=['./index.html','./app.js','./report.js','./sw.js'];
      for(const path of paths){
        const response=await fetch(path+'?diagnostic=0.4.3-'+Date.now(),{cache:'no-store'});
        if(!response.ok)throw Error(path+' : HTTP '+response.status);
        const content=await response.text();
        if(!content.includes('0.4.3'))throw Error(path+' : le serveur ne fournit pas la v0.4.3');
      }
      result.textContent='Les quatre fichiers v0.4.3 sont accessibles. Actualisation du cache…';
      if('caches' in window){
        const names=await caches.keys();
        await Promise.all(names.filter(name=>name.startsWith('mon-ressenti-')).map(name=>caches.delete(name)));
      }
      if('serviceWorker' in navigator){
        const registration=await navigator.serviceWorker.getRegistration();
        if(registration)await registration.update();
      }
      // Rechargement après contrôle réseau ; aucune suppression de données personnelles.
      location.replace('./index.html?actualisation=0.4.3-'+Date.now());
    }catch(error){
      result.textContent='Actualisation interrompue : '+error.message+'. Aucune donnée personnelle modifiée.';
      cacheCheck.disabled=false;
    }
  };
const rehabClean=document.getElementById('mr-rehab-clean');if(rehabClean)rehabClean.onclick=async()=>{const original=await all();const entries=original.filter(r=>r.customGroups&&Object.keys(r.customGroups).some(mrIsLegacyRehabGroup));if(!entries.length)return alert('Aucun ancien groupe de rééducation à effacer.');if(!confirm(`Supprimer uniquement le groupe « Rééducation de la hyposensibilité » et ses anciennes cases dans ${entries.length} enregistrement(s) ? Tous les autres champs seront conservés.`))return;download('Mon_Ressenti_avant_nettoyage_'+dateLocal()+'.json',JSON.stringify({format:'mon-ressenti',schemaVersion:1,exportedAt:new Date().toISOString(),records:original},null,2),'application/json');for(const r of entries){const updated={...r,customGroups:{...r.customGroups}};for(const key of Object.keys(updated.customGroups))if(mrIsLegacyRehabGroup(key))delete updated.customGroups[key];await put(updated)}alert(`Ancien groupe supprimé dans ${entries.length} enregistrement(s). Les autres données ont été conservées.`);show('settings')};const profileSave=document.getElementById('mr-profile-save');if(profileSave)profileSave.onclick=()=>{for(const key of ['firstName','lastName','dob','onset','initialLocation','diagnosisDate','syndrome'])localStorage.setItem('mr-report-'+key,document.getElementById('mr-profile-'+key)?.value.trim()||'');document.getElementById('mr-profile-feedback').textContent=' Profil enregistré.';};const periodChoice=document.getElementById('mr-period-choice');if(periodChoice){periodChoice.value=localStorage.getItem('mr-period-choice')||'all';const dateFrom=document.getElementById('mr-period-from'),dateTo=document.getElementById('mr-period-to');dateFrom.value=localStorage.getItem('mr-period-from')||'';dateTo.value=localStorage.getItem('mr-period-to')||'';const refresh=()=>{const custom=periodChoice.value==='custom';dateFrom.closest('label').hidden=!custom;dateTo.closest('label').hidden=!custom;};periodChoice.onchange=()=>{localStorage.setItem('mr-period-choice',periodChoice.value);refresh();};dateFrom.onchange=()=>localStorage.setItem('mr-period-from',dateFrom.value);dateTo.onchange=()=>localStorage.setItem('mr-period-to',dateTo.value);refresh();}const therapyOpen=document.getElementById('mr-therapy-report');if(therapyOpen){const dlg=document.getElementById('mr-therapy-dialog'),select=document.getElementById('mr-therapy-type'),period=document.getElementById('mr-therapy-period'),dates=document.getElementById('mr-therapy-dates');const candidates=[...new Set(data.map(r=>r.type).filter(t=>t&&t!=='pain'&&t!=='daily'))].sort((a,b)=>a.localeCompare(b,'fr'));select.innerHTML=candidates.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('');therapyOpen.onclick=()=>{if(!candidates.length)return alert('Aucune thérapie enregistrée.');dlg.showModal();};period.onchange=()=>dates.hidden=period.value!=='custom';document.getElementById('mr-therapy-generate').onclick=()=>{const type=select.value;if(!type)return;const today=dateLocal();let begin='',end=today,label='Depuis le début';if(period.value==='previous'){const d=new Date(today+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()-1);begin=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),'01'].join('-');d.setMonth(d.getMonth()+1);d.setDate(0);end=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');label='Mois passé';}else if(period.value==='three'){const d=new Date(today+'T12:00:00');d.setMonth(d.getMonth()-3);begin=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');label='Trois derniers mois';}else if(period.value==='custom'){begin=document.getElementById('mr-therapy-from').value;end=document.getElementById('mr-therapy-to').value;if(!begin||!end||begin>end)return alert('Choisis deux dates valides, dans l’ordre.');label='Période personnalisée';}const profile={};for(const key of ['firstName','lastName','dob','onset','initialLocation','diagnosisDate','syndrome'])profile[key]=localStorage.getItem('mr-report-'+key)||'';profile.name=[profile.firstName,profile.lastName].filter(Boolean).join(' ');const selected=data.filter(r=>r.type===type&&(!begin||r.when.slice(0,10)>=begin)&&r.when.slice(0,10)<=end);dlg.close();window.MonRessentiShowReport(MonRessentiReport.makeTherapy(selected,{...profile,periodLabel:label,periodFrom:begin,periodTo:end},type));};}document.querySelectorAll('[data-report-mode]').forEach(reportButton=>reportButton.onclick=()=>{const keys=['firstName','lastName','dob','onset','initialLocation','diagnosisDate','syndrome'];let profile={};for(const key of keys)profile[key]=localStorage.getItem('mr-report-'+key)||'';profile.name=[profile.firstName,profile.lastName].filter(Boolean).join(' ');const choice=document.getElementById('mr-period-choice')?.value||'all';const from=document.getElementById('mr-period-from')?.value||'',to=document.getElementById('mr-period-to')?.value||'';const today=dateLocal();let begin='',end=today,label='Depuis le début';if(choice==='previous'){const d=new Date(today+'T12:00:00');d.setDate(1);d.setMonth(d.getMonth()-1);begin=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),'01'].join('-');d.setMonth(d.getMonth()+1);d.setDate(0);end=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');label='Mois passé';}else if(choice==='three'){const d=new Date(today+'T12:00:00');d.setMonth(d.getMonth()-3);begin=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');label='Trois derniers mois';}else if(choice==='custom'){if(!from||!to||from>to){alert('Choisis deux dates valides, dans l’ordre.');return;}begin=from;end=to;label='Période personnalisée';}const selected=data.filter(r=>(!begin||r.when.slice(0,10)>=begin)&&r.when.slice(0,10)<=end);let html=MonRessentiReport.make(selected,{...profile,periodLabel:label,periodFrom:begin,periodTo:end},reportButton.dataset.reportMode);window.MonRessentiShowReport(html);/* Semainier Ma Santé : préparer puis imprimer après rendu */setTimeout(()=>{if(mrReportSaved)window.print()},100)});document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>mrNavigate(b.dataset.go,()=>{editing=null;window.nextType=b.dataset.type||null;}));document.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>mrNavigate('new',()=>{editing=b.dataset.edit;}));document.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{if(confirm('Supprimer définitivement cette entrée ?')){await del(b.dataset.delete);show(page)}});if($('#filter'))$('#filter').onchange=e=>{filter=e.target.value;show('journal')};if($('#journal-search'))$('#journal-search').oninput=e=>{journalQuery=e.target.value;mrUpdateJournal(data)};if($('#journal-date'))$('#journal-date').onchange=e=>{journalDate=e.target.value;mrUpdateJournal(data)};mrWireFactorManager(data);if($('#cancel-edit'))$('#cancel-edit').onclick=()=>mrBack();if($('#location'))$('#location').onchange=e=>{let other=e.target.value==='__other__';$('#location-other').hidden=!other;if(other)$('#location-other').focus()};if($('#type'))$('#type').onchange=e=>{let v=e.target.value;if(v==='__other__'){let i=$('#type-other');i.hidden=false;i.focus();return}editing=null;window.nextType=v;show('new')};document.querySelectorAll('#scale button').forEach(b=>b.onclick=()=>{const was=b.classList.contains('sel');document.querySelectorAll('#scale button').forEach(a=>{const on=a===b&&!was;a.classList.toggle('sel',on);a.setAttribute('aria-pressed',on?'true':'false')})});document.querySelectorAll('.chip').forEach(b=>b.onclick=()=>{b.classList.toggle('sel');b.setAttribute('aria-pressed',b.classList.contains('sel')?'true':'false')});document.querySelectorAll('.mr-rehab-picker').forEach(picker=>{const input=picker.querySelector('input'),toggle=picker.querySelector('.mr-rehab-open'),menu=picker.querySelector('.mr-rehab-menu');const close=()=>{menu.hidden=true;toggle.setAttribute('aria-expanded','false')};const open=()=>{document.querySelectorAll('.mr-rehab-menu').forEach(m=>{if(m!==menu)m.hidden=true});document.querySelectorAll('.mr-rehab-open').forEach(b=>{if(b!==toggle)b.setAttribute('aria-expanded','false')});menu.hidden=false;toggle.setAttribute('aria-expanded','true');filter()};const filter=()=>{const q=input.value.trim().toLocaleLowerCase('fr');let shown=0;menu.querySelectorAll('.mr-rehab-option').forEach(b=>{b.hidden=!!q&&!b.dataset.value.toLocaleLowerCase('fr').includes(q);if(!b.hidden)shown++});menu.hidden=shown===0;toggle.setAttribute('aria-expanded',shown?'true':'false')};toggle.onclick=()=>menu.hidden?open():close();input.oninput=()=>{open();filter()};menu.querySelectorAll('.mr-rehab-option').forEach(b=>b.onclick=()=>{input.value=b.dataset.value;close();input.focus()});input.addEventListener('keydown',e=>{if(e.key==='Escape')close()});});document.addEventListener('pointerdown',e=>{if(!e.target.closest('.mr-rehab-picker'))document.querySelectorAll('.mr-rehab-menu').forEach(m=>{m.hidden=true;m.parentElement.querySelector('.mr-rehab-open')?.setAttribute('aria-expanded','false')})},{once:false});if($('#entry'))$('#entry').onsubmit=async e=>{e.preventDefault();let old=editing?await get(editing):null,type=$('#type').value==='__other__'?$('#type-other').value.trim():$('#type').value,when=$('#when').value,score=$('#scale .sel')&&$('#scale .sel').dataset.score!==''?Number($('#scale .sel').dataset.score):null;if(!when)return alert('Date obligatoire');if(!type||type==='__other__')return alert('Indique un type d’enregistrement');if(type.length>100)return alert('Type trop long');if(type===MR_REHAB_TYPE)score=null;let loc=$('#location')?($('#location').value==='__other__'?$('#location-other').value.trim():$('#location').value.trim()):'';if($('#location')&&$('#location').value==='__other__'&&!loc)return alert('Indique une localisation');let r={...(old||{}),id:old?.id||uid(),type,when,score,location:type!=='daily'?loc:'',note:$('#note').value.trim(),source:old?.source||'manual',createdAt:old?.createdAt||new Date().toISOString(),updatedAt:new Date().toISOString(),...(old?.source==='mmp'?{mmpPage:old.mmpPage,mmpOriginalDate:old.mmpOriginalDate,mmpOriginalFields:old.mmpOriginalFields,mmpStatus:old.mmpStatus}: {})};document.querySelectorAll('[data-chips]').forEach(g=>r[g.dataset.chips]=[...g.querySelectorAll('.sel')].map(b=>b.dataset.val));
 if(type===MR_REHAB_TYPE){r.reeducation={exercices:Array.from({length:3},(_,i)=>({matiere:$('#mr-rehab-'+i+'-matiere').value.trim(),ressentis:$('#mr-rehab-'+i+'-ressentis').value.trim(),douleur:$('#mr-rehab-'+i+'-douleur').value.trim(),duree:$('#mr-rehab-'+i+'-duree').value}))};r.location='';delete r.customGroups;}else if(type!=='daily'){
  document.querySelectorAll('[data-factor]').forEach(g=>r[g.dataset.factor==='activities'?'tags':g.dataset.factor]=[...g.querySelectorAll('.mr-choice input:checked')].map(i=>i.value));
  r.treatmentDetails={medications:{},interventions:{}};
  for(const key of ['medications','interventions']){
   const group=document.querySelector(`[data-factor="${key}"]`);
   group?.querySelectorAll('.mr-choice input:checked').forEach(c=>{
    const panel=c.closest('.mr-choice').nextElementSibling;
    if(!panel?.classList.contains('mr-effect-detail'))return;
    const effect=panel.querySelector('.mr-effect-select')?.value||'unknown';
    const dose=key==='medications'?(panel.querySelector('.mr-dose')?.value||'').trim():'';
    const quantityText=key==='medications'?(panel.querySelector('.mr-quantity')?.value||'').trim():'';const quantity=quantityText!==''?Number(quantityText):null;const unit=key==='medications'?(panel.querySelector('.mr-unit')?.value||''):'';r.treatmentDetails[key][c.value]={effect,...(dose?{dose}:{}),...(quantity!==null&&Number.isFinite(quantity)&&quantity>=0?{quantity,unit}:{})};
   });
  }
  r.location=r.locations?.[0]||'';
  r.moment={};document.querySelectorAll('[data-period]:checked').forEach(i=>(r.moment[i.dataset.period]??=[]).push(i.value));
  r.customGroups={};document.querySelectorAll('[data-custom]').forEach(g=>r.customGroups[g.dataset.custom]=[...g.querySelectorAll('.mr-choice input:checked')].map(i=>i.value));
 }
 r.caseId=$('#mr-section-choice').value;r.section=mrCases().find(c=>c.id===r.caseId)?.section;if(!r.section)return alert('Choisir un cas.');await put(r);mrDirty=false;editing=null;mrBack(true)};if($('#mmpfile'))$('#mmpfile').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let j=JSON.parse(await f.text());if(j.format!=='mon-ressenti-mmp-migration'||j.schemaVersion!==1||!Array.isArray(j.records))throw Error('Format MMP non reconnu');if(j.records.some(r=>!r||r.source!=='mmp'||typeof r.id!=='string'||!['pain','daily'].includes(r.type)||!/^\d{4}-\d\d-\d\d/.test(r.when)||!(r.score===null||(Number.isInteger(r.score)&&r.score>=0&&r.score<=10))))throw Error('Enregistrements invalides');let pain=j.records.filter(r=>r.type==='pain').length,daily=j.records.length-pain,unknown=j.records.filter(r=>r.score===null).length;$('#mmp-preview').textContent=`${pain} ressentis, ${daily} bilans, ${unknown} scores inconnus. Source : ${j.sourceDate||'non précisée'}.`;if(!confirm(`Importer ${j.records.length} entrées MMP ? Les imports MMP existants seront remplacés, les saisies manuelles conservées. ${unknown} scores restent inconnus.`))return;let existing=await all();let backup={format:'mon-ressenti',schemaVersion:1,exportedAt:new Date().toISOString(),records:existing};download('Mon_Ressenti_avant_import_'+dateLocal()+'.json',JSON.stringify(backup,null,2),'application/json');let t=db.transaction(STORE,'readwrite'),s=t.objectStore(STORE);existing.filter(r=>r.source==='mmp').forEach(r=>s.delete(r.id));j.records.forEach(r=>s.put(mrAssignSection(r)));await new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error)});alert(`Import terminé : ${pain} ressentis et ${daily} bilans. Sauvegarde préalable téléchargée.`);show('home')}catch(err){alert('Import MMP refusé : '+err.message)}};if($('#mmpclear'))$('#mmpclear').onclick=async()=>{let d=(await all()).filter(r=>r.source==='mmp');if(!d.length)return alert('Aucun import MMP');if(!confirm(`Effacer les ${d.length} entrées MMP ? Les saisies manuelles resteront intactes.`))return;let t=db.transaction(STORE,'readwrite'),s=t.objectStore(STORE);d.forEach(r=>s.delete(r.id));await new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onerror=()=>reject(t.error)});show('settings')};if($('#backup'))$('#backup').onclick=async()=>{let d=await all();download('Mon_Ressenti_sauvegarde_'+dateLocal()+'.json',JSON.stringify({format:'mon-ressenti',schemaVersion:1,exportedAt:new Date().toISOString(),records:d,cases:mrCases(),crpsExtras:mrExtra(),atlas:atlasRows},null,2),'application/json')};if($('#csv'))$('#csv').onclick=async()=>{let d=await all(),keys=['id','section','caseId','type','when','score','location','features','symptoms','aggravating','medications','interventions','moment','environment','customGroups','reeducation','relieving','tags','note','source'];download('Mon_Ressenti_'+dateLocal()+'.csv','\ufeff'+keys.join(';')+'\n'+d.map(r=>keys.map(k=>csvEscape(Array.isArray(r[k])?r[k].join(' | '):(r[k]&&typeof r[k]==='object'?JSON.stringify(r[k]):r[k]))).join(';')).join('\n'),'text/csv;charset=utf-8')};if($('#restore'))$('#restore').onchange=async e=>{let f=e.target.files[0];if(!f)return;try{let j=JSON.parse(await f.text());if(j.format!=='mon-ressenti'||j.schemaVersion!==1||!Array.isArray(j.records))throw Error('Format de sauvegarde non reconnu');if(j.records.some(r=>!r||typeof r.id!=='string'||typeof r.type!=='string'||!r.type.trim()||typeof r.when!=='string'||!(r.score===null||(Number.isInteger(r.score)&&r.score>=0&&r.score<=10))))throw Error('Une ou plusieurs entrées sont invalides');if(!confirm(`Importer ${j.records.length} entrées ? Les identifiants existants identiques seront remplacés.`))return;if(j.atlas!==undefined)await atlasRestore(j.atlas);if(Array.isArray(j.cases)){if(j.cases.some(c=>!c||typeof c.id!=='string'||typeof c.name!=='string'||!['pain','crps'].includes(c.section)))throw Error('Cas invalides');mrSaveCases([...new Map([...mrCases(),...j.cases].map(c=>[c.id,c])).values()]);}if(Array.isArray(j.crpsExtras)){if(j.crpsExtras.some(x=>!x||typeof x.id!=='string'||!['docs','maps','therapy'].includes(x.module)||typeof x.date!=='string'))throw Error('Fiches CRPS invalides');mrExtraSave([...new Map([...mrExtra(),...j.crpsExtras].map(x=>[x.id,x])).values()]);}for(let r of j.records)await put(mrAssignSection(r));alert('Import terminé : '+j.records.length+' entrées traitées.');show('settings')}catch(err){alert('Import refusé : '+err.message)}}}
const mrSpicherSources=[['Algorithme A / B1 / B2 (2016)','https://blog.unifr.ch/e-NewsSomatosensoryRehabilitation/wp-content/uploads/Somatosens_Rehab_Neuropathic-_Pain_13_1.pdf#page=34'],['Publications NeuroPain','https://www.neuropain.ch/fr/recherche/'],['Raisonnement clinique (2020)','https://static1.squarespace.com/static/633a821f7341f24aaf771811/t/674dcf05deb77d181da880a0/1733152520487/e-news_somatosens_rehab_17_2.pdf#page=14']];
const mrTopics=[['Principes','La rééducation sensitive de la douleur vise les troubles de sensibilité cutanée et les douleurs neuropathiques. Elle repose sur une évaluation clinique et des exercices individualisés. Elle ne constitue pas à elle seule un traitement de toutes les manifestations du SDRC.'],['Allodynie mécanique statique','Douleur provoquée par un contact normalement indolore. Le territoire est évalué par le thérapeute au moyen d’une allodynographie.'],['Hypoesthésie','Diminution de la perception tactile. L’esthésiographie permet au professionnel de délimiter le territoire concerné.'],['Stratégie A','Rééducation de l’hyposensibilité lorsque le bilan identifie une hypoesthésie accessible.'],['Stratégie B1','Contre-stimulation vibrotactile à distance, dans une zone confortable définie par le thérapeute, en présence d’allodynie. Les consignes de protection sont individualisées.'],['Stratégie B2','Après disparition de l’allodynie confirmée par le thérapeute, une esthésiographie secondaire peut identifier une hypoesthésie sous-jacente et orienter sa rééducation.'],['Précautions et limites','Ne pas provoquer la douleur pour remplir une carte. Ne pas modifier seul les exercices ou leur fréquence. Les phases sont déterminées par territoire et par le thérapeute. Les données personnelles ne remplacent pas un examen clinique.']];
const mrExtraKey='mr-crps-spicher-v1';
function mrExtra(){try{return JSON.parse(localStorage.getItem(mrExtraKey)||'[]').map(x=>x.caseId?x:{...x,caseId:mrDefaultCase('crps')})}catch{return []}}
function mrExtraSave(a){localStorage.setItem(mrExtraKey,JSON.stringify(a))}
const mrKinds={docs:['Mes documents'],maps:['Cartographie personnelle','Allodynographie','Esthésiographie','Esthésiographie secondaire','Arc-en-ciel de la douleur','Zone de travail','Maquette'],therapy:['Objectif','Protocole','Exercice convenu','Question / discussion','Observation / évolution','Consultation']};
const mrAtlas=[["Anatomie et territoires cutanés", "Main : nerfs médian, ulnaire et radial", "Rapp et Soos · StatPearls · 2022 · EN", "Figure 1 : répartition sensitive et branches cutanées. Les limites varient selon les personnes.", "https://www.ncbi.nlm.nih.gov/books/NBK544247/"], ["Récepteurs sensitifs", "Récepteurs du toucher", "OpenStax · Biology · EN", "Figure 36.5 : récepteurs de Merkel, Meissner, Ruffini et Pacini.", "https://openstax.org/books/biology/pages/36-2-somatosensation"], ["Physiopathologie", "Mécanismes du SDRC", "Marinus et al. · Lancet Neurology · 2011 · EN", "Figure 4 : modèle des mécanismes proposés ou documentés du SDRC.", "https://pmc.ncbi.nlm.nih.gov/articles/PMC5511749/"], ["Manifestations", "Signes cliniques du SDRC", "Marinus et al. · 2011 · EN", "Photographies et description des modifications cutanées, vasomotrices et sensitives.", "https://pmc.ncbi.nlm.nih.gov/articles/PMC5511749/"], ["Neuroplasticité", "Représentation cérébrale de la main", "Marinus et al. · 2011 · EN", "Figure 3 : exemple de modification de la représentation corticale.", "https://pmc.ncbi.nlm.nih.gov/articles/PMC5511749/"], ["Allodynie et hypoesthésie", "Cartographies et évolution sensitive", "Spicher et al. · 2008 · EN", "Étude observationnelle de 43 patients présentant des douleurs neuropathiques ; exemples de cartes, pas uniquement de la main.", "https://folia.unifr.ch/rerodoc/9235/files/rouiller_sma.pdf"], ["Allodynie et hypoesthésie", "L’allodynie mécanique masque une hypoesthésie", "Spicher et al. · 2008 · FR", "Notice universitaire : observations topographiques de 23 patients.", "https://sonar.ch/unifr/documents/300954"], ["Rééducation sensitive", "Algorithme thérapeutique", "Spicher et al. · 2016 · EN", "Document de référence de la méthode ; à discuter avec le thérapeute.", "https://blog.unifr.ch/e-NewsSomatosensoryRehabilitation/wp-content/uploads/Somatosens_Rehab_Neuropathic-_Pain_13_1.pdf#page=34"]];
function mrAtlasReferences(){return `<div class="card"><h2>Atlas illustré — Main</h2><p class="muted">Illustrations dans les publications originales. EN : anglais · FR : français. Références pédagogiques, non destinées à l’autodiagnostic ou aux tests personnels.</p>${[...new Set(mrAtlas.map(r=>r[0]))].map(c=>`<details><summary>${esc(c)}</summary>${mrAtlas.filter(r=>r[0]===c).map(r=>`<p><strong>${esc(r[1])}</strong><br><small>${esc(r[2])}</small><br>${esc(r[3])}<br><a href="${esc(r[4])}" target="_blank" rel="noopener noreferrer">Voir la source et les illustrations ↗</a></p>`).join('')}</details>`).join('')}</div>`}
function mrExtraPage(p){let a=mrExtra().filter(x=>x.module===p&&x.caseId===caseId).sort(mrDateName);return heading(({docs:'Documentations',maps:'Cartographies',therapy:'Thérapies'})[p]+' — CRPS/SDRC')+(p==='docs'?atlasGallery()+mrAtlasReferences():'')+`<div class="card"><h2>Méthode Spicher · Rééducation sensitive de la douleur</h2>${p==='docs'?mrTopics.map(([t,v])=>`<details><summary>${esc(t)}</summary><p>${esc(v)}</p></details>`).join('')+mrSpicherSources.map(([t,u])=>`<p><a href="${mrPdfWidth(u)}" target="_blank" rel="noopener">${esc(t)}</a></p>`).join(''):p==='maps'?'<p>Observations personnelles et mesures professionnelles restent distinctes. Importer les cartes de la thérapeute sans refaire les tests.</p>':'<p>Consigner les objectifs et consignes convenus avec la thérapeute, par territoire. Aucun exercice n’est prescrit par l’application.</p>'}</div><div class="actions"><button class="button" id="mr-extra-add">＋ Ajouter</button>${p==='maps'?'<button class="button secondary" id="mr-extra-compare">Comparer</button>':''}</div><div id="mr-extra-list" class="card">${a.length?a.map(x=>`<details><summary>${esc(p==='maps'?x.date.slice(0,10):x.date.replace('T',' '))} · ${esc(x.kind)} · ${esc(x.title)}</summary><p>${esc(x.author||'')} · ${esc(x.zone||'')} · ${esc(x.phase||'')}</p><p style="white-space:pre-wrap">${esc(x.note)}</p>${mrExtraAttachment(x)}<div class="actions"><button class="button secondary" data-extra-edit="${esc(x.id)}">Modifier</button><button class="button secondary" data-extra-delete="${esc(x.id)}">Supprimer</button></div>${p==='maps'?`<label><input type="checkbox" data-extra-compare="${esc(x.id)}"> Comparer cette carte</label>`:''}</details>`).join(''):'Aucune fiche personnelle.'}</div><div id="mr-extra-comparison"></div><dialog id="mr-extra-dialog" class="mr-therapy-dialog"></dialog>`}
function mrPdfWidth(u){return /\.pdf(?:#|$)/i.test(u)?u+(u.includes('#')?'&':'#')+'zoom=page-width&view=FitH':u}
function mrExtraAttachment(x){return /^data:image\/(png|jpeg|webp);base64,/.test(x.attachment||'')?`<img class="mr-extra-image" data-extra-image="${esc(x.id)}" src="${esc(x.attachment)}" alt="${esc(x.title)}" title="Agrandir">`:/^data:application\/pdf;base64,/.test(x.attachment||'')?`<button class="button secondary" data-extra-pdf="${esc(x.id)}">Ouvrir le PDF</button>`:''}
function mrTemplate(kind){const hand='<path d="M75 280 L72 241 Q52 221 40 195 L13 145 Q5 128 17 121 Q28 115 40 132 L65 160 L54 59 Q53 42 65 40 Q78 39 80 55 L91 127 L90 24 Q90 8 103 8 Q117 8 117 24 L118 124 L130 38 Q133 22 146 25 Q159 28 156 43 L146 133 L163 76 Q168 62 179 67 Q190 72 185 88 L173 164 Q176 209 151 239 L149 280 Z"/>';let shape=kind.includes('Main')?hand:kind==='Bras'?'<path d="M65 15 Q105 0 135 25 L145 110 L130 170 L125 265 Q100 285 80 265 L75 170 L60 110 Z"/>':kind==='Pied'?'<path d="M65 260 Q40 220 65 160 L45 75 Q35 30 65 25 Q80 25 85 45 Q100 10 120 35 Q140 15 150 45 Q180 35 175 75 L145 170 Q165 260 120 275 Z"/>':kind==='Jambe'?'<path d="M55 15 L145 15 L135 130 L120 270 L85 270 L70 130 Z"/>':'<circle cx="105" cy="32" r="24"/><path d="M80 60 L55 75 L15 155 L35 165 L75 105 L75 155 L55 280 L90 280 L105 180 L120 280 L155 280 L135 155 L135 105 L175 165 L195 155 L155 75 L130 60 Z"/>';return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 290"><rect width="210" height="290" fill="white"/><g fill="#f4e9df" stroke="#53676b" stroke-width="2" ${kind.includes('gauche')?'transform="translate(210 0) scale(-1 1)"':''}>${shape}${kind.includes('dorsale')?'<path d="M98 17 L110 17 M61 49 L73 49 M138 34 L150 34 M170 78 L181 78" fill="none"/>':''}</g></svg>`}
function mrWireExtra(p){const dialog=$('#mr-extra-dialog');if(!dialog)return;const open=(old={})=>{let attachment=old.attachment||'';dialog.innerHTML=`<form id="mr-extra-form"><h2>${old.id?'Modifier':'Ajouter'}</h2><label>Type<select name="kind">${mrKinds[p].map(k=>`<option ${k===old.kind?'selected':''}>${esc(k)}</option>`).join('')}</select></label><label>${p==='maps'?'Date':'Date et heure'}<input required type="${p==='maps'?'date':'datetime-local'}" name="date" value="${esc(p==='maps'?(old.date||dateLocal()).slice(0,10):(old.date||nowLocal()))}"></label><label>Titre<input required name="title" value="${esc(old.title||'')}"></label><label>Auteur / origine<input name="author" value="${esc(old.author||'')}"></label><label>Localisation / territoire<input name="zone" value="${esc(old.zone||'')}"></label><label>Phase convenue<select name="phase">${['Non renseignée','A','B1','B2'].map(k=>`<option ${k===old.phase?'selected':''}>${k}</option>`).join('')}</select></label><label>${p==='therapy'?'Consignes, fréquence, durée, précautions, questions ou résultats':'Remarques / légende / source'}<textarea name="note" rows="5">${esc(old.note||'')}</textarea></label><label>Joindre une image ou un PDF (max. 2 Mo)<input id="mr-extra-file" type="file" accept="image/png,image/jpeg,image/webp,application/pdf"></label><button type="button" class="button secondary" id="mr-extra-remove">Retirer la pièce jointe</button>${p==='maps'?`<label>Maquette schématique<select id="mr-template">${['Main droite palmaire','Main droite dorsale','Main gauche palmaire','Main gauche dorsale','Bras','Pied','Jambe','Corps'].map(k=>`<option>${k}</option>`).join('')}</select></label><button type="button" class="button secondary" id="mr-template-load">Charger la maquette</button><label>Couleur du tracé <input type="color" id="mr-map-color" value="#d43e3e"></label><canvas id="mr-map-canvas" width="420" height="580" style="width:100%;max-width:100%;touch-action:none;border:1px solid #abc;background:white"></canvas><button type="button" class="button secondary" id="mr-map-clear">Effacer le dessin</button>`:''}<div class="actions"><button class="button" type="submit">Enregistrer</button><button class="button secondary" type="button" id="mr-extra-cancel">Annuler</button></div></form>`;let canvas=$('#mr-map-canvas'),ctx=canvas?.getContext('2d'),drawing=false,changed=false;const loadImage=src=>{if(!ctx)return;let im=new Image();im.onload=()=>{ctx.clearRect(0,0,420,580);let f=Math.min(420/im.width,580/im.height);ctx.drawImage(im,(420-im.width*f)/2,(580-im.height*f)/2,im.width*f,im.height*f)};im.src=src};if(canvas){if(attachment.startsWith('data:image/'))loadImage(attachment);$('#mr-template-load').onclick=()=>{loadImage('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(mrTemplate($('#mr-template').value)));changed=true};$('#mr-map-clear').onclick=()=>{ctx.clearRect(0,0,420,580);changed=true};const point=e=>{let r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*420/r.width,(e.clientY-r.top)*580/r.height]};canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drawing=true;changed=true;ctx.beginPath();ctx.moveTo(...point(e));ctx.lineTo(...point(e));ctx.strokeStyle=$('#mr-map-color').value;ctx.lineWidth=5;ctx.lineCap='round';ctx.stroke()};canvas.onpointermove=e=>{if(drawing){ctx.lineTo(...point(e));ctx.stroke()}};canvas.onpointerup=canvas.onpointercancel=()=>drawing=false}let pending=false;$('#mr-extra-file').onchange=e=>{let f=e.target.files[0];if(!f)return;if(f.size>2*1024*1024||!['image/png','image/jpeg','image/webp','application/pdf'].includes(f.type)){alert('Format ou taille non accepté.');return}pending=true;let r=new FileReader();r.onload=()=>{attachment=r.result;changed=false;pending=false;if(attachment.startsWith('data:image/'))loadImage(attachment)};r.onerror=()=>{pending=false;alert('Lecture impossible')};r.readAsDataURL(f)};$('#mr-extra-remove').onclick=()=>{attachment='';changed=false;ctx?.clearRect(0,0,420,580)};$('#mr-extra-cancel').onclick=()=>dialog.close();$('#mr-extra-form').onsubmit=e=>{e.preventDefault();if(pending)return alert('Lecture en cours');let x={...Object.fromEntries(new FormData(e.target)),id:old.id||uid(),module:p,caseId,attachment:changed?canvas.toDataURL('image/png'):attachment};try{mrExtraSave([...mrExtra().filter(y=>y.id!==x.id),x]);dialog.close();show(page)}catch(err){alert('Stockage local insuffisant : fiche non enregistrée.')}};dialog.showModal()};$('#mr-extra-add').onclick=()=>open();document.querySelectorAll('[data-extra-edit]').forEach(b=>b.onclick=()=>open(mrExtra().find(x=>x.id===b.dataset.extraEdit)));document.querySelectorAll('[data-extra-delete]').forEach(b=>b.onclick=()=>{if(confirm('Supprimer cette fiche ?')){mrExtraSave(mrExtra().filter(x=>x.id!==b.dataset.extraDelete));show(page)}});document.querySelectorAll('[data-extra-pdf]').forEach(b=>b.onclick=()=>{let x=mrExtra().find(x=>x.id===b.dataset.extraPdf);let bytes=Uint8Array.from(atob(x.attachment.split(',')[1]),c=>c.charCodeAt(0));let u=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));window.open(u+'#zoom=page-width&view=FitH','_blank');setTimeout(()=>URL.revokeObjectURL(u),60000)});$('#screen').onclick=e=>{const im=e.target.closest('[data-extra-image]');if(!im)return;const d=document.createElement('dialog');d.className='mr-image-view';d.innerHTML=`<button class="button secondary">Fermer</button><img src="${esc(im.src)}" alt="${esc(im.alt)}">`;document.body.append(d);d.querySelector('button').onclick=()=>d.close();d.onclose=()=>d.remove();d.showModal();};if($('#mr-extra-compare'))$('#mr-extra-compare').onclick=()=>{let ids=[...document.querySelectorAll('[data-extra-compare]:checked')].map(b=>b.dataset.extraCompare);let a=mrExtra().filter(x=>ids.includes(x.id)).sort(mrDateName);$('#mr-extra-comparison').innerHTML=a.length<2?'Sélectionner au moins deux cartes.':`<div class="mr-section-grid">${a.map(x=>`<div class="card"><b>${esc(x.date.slice(0,10))} · ${esc(x.title)}</b>${mrExtraAttachment(x)}<p>${esc(x.note)}</p></div>`).join('')}</div>`;};}

// Catalogue indépendant, stockage IndexedDB séparé pour les images.
let atlasDB, atlasRows=[];
const atlasCategories=['Anatomie générale','Territoires nerveux','Récepteurs et fibres nerveuses','Physiologie de la douleur','Physiopathologie du CRPS','Allodynie et hypoesthésie','Manifestations du CRPS','Cartographies cliniques','Rééducation sensitive','Neuroplasticité'];
const atlasSeeds=[
['touch','Allodynie et hypoesthésie','Du toucher à la douleur','Main','Un contact normalement indolore peut être perçu comme douloureux. Ce schéma ne localise pas le mécanisme chez une personne donnée.','https://www.iasp-pain.org/resources/terminology/',['Contact léger','Transmission sensitive','Toucher ou douleur perçue']],
['hypo','Allodynie et hypoesthésie','Hypoesthésie et allodynie','Main','Une perception tactile diminuée et une douleur provoquée par le toucher peuvent coexister.','https://folia.unifr.ch/rerodoc/9235/files/rouiller_sma.pdf',['Stimulus tactile','Sensibilité diminuée','Douleur possible au contact']],
['path','Physiologie de la douleur','Du tissu au cerveau','Système nerveux','Les signaux sensitifs passent par les nerfs périphériques et la moelle vers le cerveau. La douleur ne correspond pas directement à la quantité de lésion.','https://openstax.org/books/biology-2e/pages/36-2-somatosensation',['Récepteurs cutanés','Nerfs et moelle','Cerveau']],
['crps','Manifestations du CRPS','Manifestations possibles du SDRC','Main','Les manifestations varient : troubles sensitifs, vasomoteurs, sudomoteurs ou moteurs. Ce schéma ne constitue pas un diagnostic.','https://pmc.ncbi.nlm.nih.gov/articles/PMC5511749/',['Sensibilité et douleur','Température et œdème','Mobilité et trophicité']],
['rehab','Rééducation sensitive','Étapes B1 et B2','Main','La stratégie B1 précède éventuellement B2 après réévaluation professionnelle. Aucun exercice ni test autonome n’est proposé.','https://folia.unifr.ch/rerodoc/9235/files/rouiller_sma.pdf',['B1 : zone confortable','Réévaluation clinique','B2 si indiquée']]];
function atlasDiagram(labels){return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 520 280"><rect width="520" height="280" fill="#f7faf9"/>${labels.map((s,i)=>`<rect x="35" y="${18+i*87}" width="450" height="58" rx="12" fill="${['#dcece7','#e4edf6','#f5e4dc'][i]}" stroke="#577479"/><text x="260" y="${53+i*87}" text-anchor="middle" font-family="sans-serif" font-size="19" fill="#203b40">${esc(s)}</text>${i<2?`<path d="M260 ${76+i*87}v24m-6 -6 6 6 6 -6" stroke="#577479" stroke-width="2" fill="none"/>`:''}`).join('')}</svg>`)}
function atlasOpen(){return new Promise((resolve,reject)=>{let r=indexedDB.open('mr-atlas-catalogue',1);r.onupgradeneeded=()=>r.result.createObjectStore('images',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})}
function atlasTx(mode,fn){return new Promise((resolve,reject)=>{let t=atlasDB.transaction('images',mode),r=fn(t.objectStore('images'));t.oncomplete=()=>resolve(r.result);t.onerror=t.onabort=()=>reject(t.error)})}
async function atlasInit(){atlasDB=await atlasOpen();atlasRows=await atlasTx('readonly',s=>s.getAll());if(!atlasRows.some(x=>x.id==='__init')){let rows=atlasSeeds.map(([id,category,name,location,description,url,labels])=>({id:'seed-'+id,category,name,location,description,url,source:'Schéma pédagogique original · référence associée',validation:'À vérifier',image:atlasDiagram(labels)}));await atlasTx('readwrite',s=>{rows.forEach(x=>s.put(x));return s.put({id:'__init'})});atlasRows=await atlasTx('readonly',s=>s.getAll())}}
function atlasValid(x){if(x?.id==='__library')return Array.isArray(x.shelves)&&Array.isArray(x.terms);if(x?.kind==='doc')return typeof x.id==='string'&&typeof x.name==='string'&&Array.isArray(x.shelves)&&Array.isArray(x.terms);return x&&typeof x.id==='string'&&(x.id==='__init'||(typeof x.name==='string'&&typeof x.category==='string'&&typeof x.location==='string'&&typeof x.image==='string'&&/^data:image\/(png|jpeg|webp);base64,|^data:image\/svg\+xml;charset=utf-8,/.test(x.image)))}
async function atlasRestore(rows){if(!Array.isArray(rows)||rows.some(x=>!atlasValid(x)))throw Error('Catalogue Atlas invalide');await atlasTx('readwrite',s=>{rows.forEach(x=>s.put(x));return s.put({id:'__init'})});atlasRows=await atlasTx('readonly',s=>s.getAll())}
function atlasGallery(){return `<div class="card"><h2>Atlas illustré</h2><p class="muted">Catalogue commun · schémas pédagogiques à vérifier, non destinés à l’autodiagnostic.</p><div class="actions"><button class="button" id="atlas-add">Ajouter</button></div><input id="atlas-search" placeholder="Rechercher un nom"><div class="atlas-filters"><select id="atlas-category"><option value="">Toutes les catégories</option>${[...new Set([...atlasCategories,...atlasRows.map(x=>x.category).filter(Boolean)])].sort().map(x=>`<option>${esc(x)}</option>`).join('')}</select><select id="atlas-location"><option value="">Toutes les localisations</option>${[...new Set(atlasRows.map(x=>x.location).filter(Boolean))].sort().map(x=>`<option>${esc(x)}</option>`).join('')}</select></div><div id="atlas-grid" class="atlas-grid"></div><dialog id="atlas-dialog" class="mr-therapy-dialog"></dialog></div>`}
function atlasWire(){if(!$('#atlas-grid'))return;let dlg=$('#atlas-dialog');const close=()=>dlg.close();const render=()=>{let q=$('#atlas-search').value.toLocaleLowerCase('fr'),c=$('#atlas-category').value,l=$('#atlas-location').value;let rows=atlasRows.filter(x=>x.id!=='__init'&&(!c||x.category===c)&&(!l||x.location===l)&&x.name.toLocaleLowerCase('fr').includes(q)).sort((a,b)=>a.name.localeCompare(b.name,'fr'));$('#atlas-grid').innerHTML=rows.map(x=>`<button class="atlas-tile" data-atlas="${esc(x.id)}"><img src="${esc(x.image)}" alt="${esc(x.name)}"><strong>${esc(x.name)}</strong><small>${esc(x.category)}</small></button>`).join('')||'<p>Aucune illustration.</p>';document.querySelectorAll('[data-atlas]').forEach(b=>b.onclick=()=>view(atlasRows.find(x=>x.id===b.dataset.atlas)))};const refresh=async()=>{atlasRows=await atlasTx('readonly',s=>s.getAll());close();await show(page)};const view=x=>{dlg.innerHTML=`<h2>${esc(x.name)}</h2><img class="atlas-large" src="${esc(x.image)}" alt="${esc(x.name)}"><p>${esc(x.description||'')}</p><p>${esc(x.category)} · ${esc(x.location)}</p><p>${esc(x.source||'')} · ${esc(x.validation||'À vérifier')}</p>${/^https?:\/\//i.test(x.url||'')?`<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">Source originale ↗</a>`:''}<div class="actions"><button id="atlas-edit" class="button">Modifier / Remplacer</button><button id="atlas-delete" class="button secondary">Supprimer</button><button id="atlas-close" class="button secondary">Fermer</button></div>`;$('#atlas-edit').onclick=()=>edit(x);$('#atlas-close').onclick=close;$('#atlas-delete').onclick=async()=>{if(confirm('Supprimer cette illustration ?'))try{await atlasTx('readwrite',s=>s.delete(x.id));await refresh()}catch(e){alert(e.message)}};if(!dlg.open)dlg.showModal()};const edit=(x={})=>{dlg.innerHTML=`<form id="atlas-form"><h2>${x.id?'Modifier':'Ajouter'} une illustration</h2>${[['name','Nom'],['category','Catégorie'],['location','Localisation'],['source','Source'],['url','Lien']].map(([k,t])=>`<label>${t}<input name="${k}" ${['name','category','location'].includes(k)?'required':''} ${k==='category'?'list="atlas-categories"':''} value="${esc(x[k]||'')}"></label>`).join('')}<datalist id="atlas-categories">${atlasCategories.map(c=>`<option value="${esc(c)}">`).join('')}</datalist><label>Description<textarea name="description">${esc(x.description||'')}</textarea></label><label>Validation<select name="validation"><option>À vérifier</option><option ${x.validation==='Validée'?'selected':''}>Validée</option></select></label><label>${x.image?'Remplacer':'Image'} (PNG, JPG, WebP, max. 5 Mo)<input type="file" id="atlas-file" accept="image/png,image/jpeg,image/webp" ${x.image?'':'required'}></label><div class="actions"><button class="button">Enregistrer</button><button type="button" id="atlas-cancel" class="button secondary">Annuler</button></div></form>`;$('#atlas-cancel').onclick=()=>x.id?view(x):close();$('#atlas-form').onsubmit=async e=>{e.preventDefault();let f=$('#atlas-file').files[0],image=x.image;try{if(f){if(f.size>5*1024*1024||!['image/png','image/jpeg','image/webp'].includes(f.type))throw Error('Image non admise');image=await new Promise((res,rej)=>{let r=new FileReader();r.onload=()=>res(r.result);r.onerror=rej;r.readAsDataURL(f)})}let row={...x,...Object.fromEntries(new FormData(e.target)),id:x.id||crypto.randomUUID(),image};if(!atlasValid(row))throw Error('Fiche invalide');await atlasTx('readwrite',s=>s.put(row));await refresh()}catch(err){alert('Enregistrement impossible : '+err.message)}};if(!dlg.open)dlg.showModal()};$('#atlas-add').onclick=()=>edit();$('#atlas-search').oninput=render;$('#atlas-category').onchange=render;$('#atlas-location').onchange=render;render()}

// Bibliothèque commune : mêmes identifiants, associations multiples, stockage Atlas existant.
const libDefault=[{id:'crps',name:'CRPS/SDRC'},{id:'dents',name:'Dents'},{id:'nerfs',name:'Système nerveux'}];
const libNorm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const libShelfVisual=t=>({crps:['🎗️','Syndrome douloureux régional complexe'],dents:['🦷','Douleurs dentaires'],nerfs:['🧠','Anatomie et fonctionnement']}[t.id]||['📚','']);
const libSort=(a,b)=>a.name.localeCompare(b.name,'fr',{sensitivity:'base'});
function libMeta(){return atlasRows.find(x=>x.id==='__library')||{id:'__library',shelves:libDefault,terms:[]}}
function libItems(){return atlasRows.filter(x=>!x.id.startsWith('__')).map(x=>({...x,kind:x.kind||'image',shelves:x.shelves||['crps'],terms:x.terms||[]}))}
async function libPut(x){await atlasTx('readwrite',s=>s.put(x));atlasRows=await atlasTx('readonly',s=>s.getAll())}
async function libInit(){if(atlasRows.some(x=>x.id==='__library'))return;let rows=[...mrAtlas.map(([category,name,source,description,url],i)=>({id:'doc-ref-'+i,category,name,source,description,url})),...mrTopics.map(([name,description],i)=>({id:'doc-topic-'+i,name,description,category:'Rééducation sensitive'})),...mrSpicherSources.map(([name,url],i)=>({id:'doc-link-'+i,name,url,category:'Rééducation sensitive'}))].map(x=>({...x,kind:'doc',shelves:['crps'],terms:[],location:'',validation:'À vérifier'}));let terms=[];for(let name of [...new Set([...atlasRows.filter(x=>x.name).map(x=>x.category),...rows.map(x=>x.category),'Allodynie','Hypoesthésie','CRPS/SDRC'].filter(Boolean))])terms.push({id:uid(),name,synonyms:'',description:''});for(let x of rows)x.terms=terms.filter(t=>t.name===x.category).map(t=>t.id);await atlasTx('readwrite',s=>{rows.forEach(x=>s.put(x));atlasRows.filter(x=>x.name).forEach(x=>s.put({...x,kind:'image',shelves:['crps'],terms:terms.filter(t=>t.name===x.category).map(t=>t.id)}));return s.put({id:'__library',shelves:libDefault,terms})});atlasRows=await atlasTx('readonly',s=>s.getAll())}
function libPage(){return heading(page==='docs'||page==='links'?'Bibliothèque — '+esc(mrCaseName()):'Bibliothèque générale','Catalogue maître et bibliothèques thématiques')+`<div class="lib"><input id="lib-q" placeholder="Rechercher dans toute la bibliothèque"><button class="button lib-catalog" id="lib-cat">🗃️ Catalogue</button><div id="lib-body"></div><dialog id="lib-dialog" class="mr-therapy-dialog"></dialog></div>`}
function libWire(){if(!$('#lib-body'))return;const caseMode=['docs','links'].includes(page),cid=caseId;let shelf='',kind='',catalog=false,choose=false;const dlg=$('#lib-dialog'),body=$('#lib-body'),q=$('#lib-q');const modal=(html)=>{dlg.innerHTML=html;if(!dlg.open)dlg.showModal();dlg.querySelector('[data-close]').onclick=()=>dlg.close()};const close='<button type="button" class="button secondary" data-close>Fermer</button>';const save=async x=>{try{await libPut(x);dlg.close();render()}catch(e){alert('Enregistrement impossible : '+e.message)}};const opts=(arr,selected,title)=>`<div class="lib-multi"><div class="lib-multi-label">${esc(title)}</div><details class="lib-multi-select"><summary><span class="lib-selected">${arr.filter(t=>selected.ids.includes(t.id)).sort(libSort).map(t=>`<span>${esc(t.name)}</span>`).join('')||'Sélectionner…'}</span></summary><div class="lib-options">${arr.slice().sort(libSort).map(t=>`<label class="lib-check"><input type="checkbox" name="${selected.key}" value="${esc(t.id)}" ${selected.ids.includes(t.id)?'checked':''}> <span>${esc(t.name)}</span></label>`).join('')||'Aucun élément'}</div></details></div>`;const field=(k,t,x)=>`<label>${t}<input name="${k}" value="${esc(x[k]||'')}" ${k==='name'?'required':''}></label>`;const area=(k,t,x)=>`<label>${t}<textarea name="${k}">${esc(x[k]||'')}</textarea></label>`;const editMeta=(type,x={})=>{let m=libMeta(),key=type==='shelf'?'shelves':'terms';modal(`<form><h2>${x.id?'Modifier':'Ajouter'} ${type==='shelf'?'une bibliothèque':'un terme'}</h2>${field('name','Nom',x)}${type==='term'?field('synonyms','Synonymes / abréviations',x)+area('description','Définition',x):field('icon','Icône (emoji)',x)+field('subtitle','Sous-titre',x)}<div class="actions"><button class="button">Enregistrer</button>${x.id?'<button type="button" id="lib-del" class="button secondary">Supprimer</button>':''}${close.replace('Fermer','Annuler')}</div></form>`);dlg.querySelector('form').onsubmit=e=>{e.preventDefault();let v=Object.fromEntries(new FormData(e.target));v.name=v.name.trim();if(!v.name||m[key].some(t=>t.id!==x.id&&libNorm(t.name)===libNorm(v.name)))return alert('Nom vide ou déjà existant.');save({...m,[key]:[...m[key].filter(t=>t.id!==x.id),{...x,...v,id:x.id||uid()}]})};if($('#lib-del'))$('#lib-del').onclick=()=>{if(confirm('Supprimer cette association de référence ? Les fiches restent conservées.')){if(shelf===x.id)shelf='';save({...m,[key]:m[key].filter(t=>t.id!==x.id)})}}};
const editItem=(x={})=>{let m=libMeta(),k=x.kind||kind||'doc';modal(`<form><h2>${x.id?'Modifier':'Ajouter'} une fiche</h2>${field('name','Nom',x)}${field('category','Catégorie',x)}${field('location','Localisation',x)}${field('author','Auteur',x)}${field('source','Source',x)}${field('url','Lien Internet',x)}${area('description','Explications',x)}${area('notes','Remarques',x)}<label>Validation<select name="validation"><option>À vérifier</option><option ${x.validation==='Validée'?'selected':''}>Validée</option></select></label>${opts(m.shelves,{key:'shelves',ids:x.shelves||[shelf].filter(Boolean)},'Bibliothèques associées')}${opts(m.terms,{key:'terms',ids:x.terms||[]},'Termes du Catalogue')}${opts(mrCases(),{key:'caseIds',ids:x.caseIds||(caseMode?[cid]:[])},'Cas associés')}<label>Image (facultative pour un document)<input type="file" id="lib-img" accept="image/png,image/jpeg,image/webp"></label>${k==='doc'?'<label>PDF<input type="file" id="lib-pdf" accept="application/pdf"></label>':''}<div class="actions"><button class="button">Enregistrer</button>${close.replace('Fermer','Annuler')}</div></form>`);dlg.querySelectorAll('.lib-multi-select').forEach(d=>{d.addEventListener('change',()=>{let out=d.querySelector('.lib-selected');out.replaceChildren();d.querySelectorAll('input:checked').forEach(c=>{let span=document.createElement('span');span.textContent=c.closest('label').querySelector('span').textContent;out.append(span)});if(!out.childNodes.length)out.textContent='Sélectionner…'});d.addEventListener('toggle',()=>{if(d.open)dlg.querySelectorAll('.lib-multi-select[open]').forEach(other=>{if(other!==d)other.open=false})})});dlg.querySelector('form').onsubmit=async e=>{e.preventDefault();let f=new FormData(e.target),v=Object.fromEntries(f);try{let read=async(id,old,types)=>{let file=$(id)?.files[0];if(!file)return old;if(file.size>5*1024*1024||!types.includes(file.type))throw Error('Fichier non admis (max. 5 Mo)');return await new Promise((r,j)=>{let fr=new FileReader();fr.onload=()=>r(fr.result);fr.onerror=j;fr.readAsDataURL(file)})};let image=await read('#lib-img',x.image,['image/png','image/jpeg','image/webp']),pdf=await read('#lib-pdf',x.pdf,['application/pdf']);if(k==='image'&&!image)throw Error('Choisir une image.');if(!v.name.trim())throw Error('Nom obligatoire');await save({...x,...v,id:x.id||uid(),kind:k,image,pdf,shelves:f.getAll('shelves'),terms:f.getAll('terms'),caseIds:f.getAll('caseIds')})}catch(e){alert(e.message)}}};
const view=x=>{let m=libMeta();modal(`<h2>${esc(x.name)}</h2>${x.image?`<img class="atlas-large" src="${esc(x.image)}">`:''}<p style="white-space:pre-wrap">${esc(x.description||'')}</p><p>${esc([x.category,x.location,x.author,x.source,x.validation].filter(Boolean).join(' · '))}</p><p>${esc(m.shelves.filter(t=>x.shelves.includes(t.id)).map(t=>t.name).join(' · '))}</p><p>${esc(m.terms.filter(t=>x.terms.includes(t.id)).map(t=>t.name).join(' · '))}</p><p>${esc(x.notes||'')}</p><p><strong>Cas associés :</strong> ${esc(mrCases().filter(c=>(x.caseIds||[]).includes(c.id)).map(c=>c.name).join(' · ')||'Aucun')}</p>${/^https?:\/\//i.test(x.url||'')?`<a href="${esc(x.url)}" target="_blank" rel="noopener">Source originale ↗</a>`:''}${x.pdf?'<button class="button secondary" id="lib-open-pdf">Ouvrir PDF</button>':''}<div class="actions"><button class="button" id="lib-edit">Modifier / Remplacer</button><button class="button secondary" id="lib-delete">Supprimer</button>${close}</div>`);$('#lib-edit').onclick=()=>editItem(x);$('#lib-delete').onclick=async()=>{if(confirm('Supprimer définitivement cette fiche de toutes les bibliothèques ?')){await atlasTx('readwrite',s=>s.delete(x.id));atlasRows=await atlasTx('readonly',s=>s.getAll());dlg.close();render()}};if($('#lib-open-pdf'))$('#lib-open-pdf').onclick=()=>{let u=URL.createObjectURL(new Blob([Uint8Array.from(atob(x.pdf.split(',')[1]),c=>c.charCodeAt(0))],{type:'application/pdf'}));window.open(u,'_blank');setTimeout(()=>URL.revokeObjectURL(u),60000)}};
function render(){let m=libMeta(),query=libNorm(q.value),items=libItems(),terms=m.terms.filter(t=>!query||libNorm([t.name,t.synonyms,t.description].join(' ')).includes(query)).sort(libSort);let termIds=terms.map(t=>t.id);let rows=items.filter(x=>query?libNorm([x.name,x.category,x.location,x.description,x.source,x.author,...m.shelves.filter(t=>x.shelves.includes(t.id)).map(t=>t.name)].join(' ')).includes(query)||x.terms.some(t=>termIds.includes(t)):(!shelf||x.shelves.includes(shelf))&&(!kind||kind==='all'||x.kind===kind)).sort(libSort);if(caseMode&&!choose)rows=rows.filter(x=>(x.caseIds||[]).includes(cid));let tiles=rows.map(x=>`<button class="atlas-tile" data-lib-item="${esc(x.id)}">${x.image?`<img src="${esc(x.image)}" alt="">`:''}<strong>${esc(x.name)}</strong><small>${esc(x.category||'')} · ${esc(m.shelves.filter(t=>x.shelves.includes(t.id)).map(t=>t.name).join(', ')||'Sans bibliothèque')}</small></button>`).join('');let termHtml=terms.map(t=>`<button class="button secondary" data-lib-term="${esc(t.id)}">${esc(t.name)}</button>`).join(' ');$('#lib-cat').hidden=caseMode||!!(query||catalog||shelf||kind);body.innerHTML=caseMode?`<div class="actions"><button class="button" id="lib-associate">${choose?'Voir les fiches associées':'Associer des fiches'}</button></div>${choose?'<p>Cocher les fiches à associer à ce cas.</p>':''}<div class="atlas-grid">${choose?rows.map(x=>`<label class="lib-check"><input type="checkbox" data-case-link="${esc(x.id)}" ${(x.caseIds||[]).includes(cid)?'checked':''}>${esc(x.name)}</label>`).join(''):tiles||'Aucune fiche associée.'}</div>${choose?'<div class="actions"><button class="button" id="lib-save-links">Enregistrer</button><button class="button secondary" id="lib-cancel-links">Annuler</button></div>':''}${!choose?'<div id="lib-personal"></div>':''}`:query?`<button class="button secondary" id="lib-search-back">← Retour</button><h2>Résultats dans toutes les bibliothèques</h2><h3>Termes</h3>${termHtml||'Aucun terme'}<h3>Fiches (${rows.length})</h3><div class="atlas-grid">${tiles}</div>`:catalog?`<h2>Catalogue général</h2><button class="button" id="lib-new-term">Ajouter un terme</button><div class="lib-terms">${termHtml}</div><button class="button secondary" id="lib-root">← Retour</button>`:shelf||kind?`<button class="button secondary" id="lib-root">← Retour</button><h2>${esc(m.shelves.find(t=>t.id===shelf)?.name||'Toutes les fiches')}</h2>${shelf?`<button class="button secondary" data-lib-edit-shelf="${esc(shelf)}">Modifier la bibliothèque</button>`:''}<div class="lib-shelf-grid"><button class="button secondary" data-lib-kind="image">Images et Illustrations</button><button class="button secondary" data-lib-kind="doc">Documentations et Explications</button></div>${kind&&kind!=='all'?'<button class="button" id="lib-new-item">Ajouter</button>':''}${kind||!shelf?`<div class="atlas-grid">${tiles||'Aucune fiche.'}</div>`:''}`:`<div class="lib-shelf-grid">`+m.shelves.slice().sort(libSort).map(t=>`<button class="lib-shelf-button" data-lib-shelf="${esc(t.id)}" data-kind=""><span class="lib-icon">${esc(t.icon||libShelfVisual(t)[0])}</span><span><strong>${esc(t.name)}</strong><small>${esc(t.subtitle||libShelfVisual(t)[1])}</small></span></button>`).join('')+`<button class="lib-shelf-button" id="lib-add-shelf"><span class="lib-icon">➕</span><span><strong>Ajouter</strong><small>Nouvelle bibliothèque</small></span></button></div><button class="button secondary lib-all" id="lib-all">Toutes les fiches</button>`;body.querySelectorAll('[data-lib-item]').forEach(b=>b.onclick=()=>view(items.find(x=>x.id===b.dataset.libItem)));body.querySelectorAll('[data-lib-term]').forEach(b=>b.onclick=()=>editMeta('term',m.terms.find(t=>t.id===b.dataset.libTerm)));body.querySelectorAll('[data-lib-shelf]').forEach(b=>b.onclick=()=>{shelf=b.dataset.libShelf;kind=b.dataset.kind;render()});body.querySelectorAll('[data-lib-kind]').forEach(b=>b.onclick=()=>{kind=b.dataset.libKind;render()});body.querySelectorAll('[data-lib-edit-shelf]').forEach(b=>b.onclick=()=>editMeta('shelf',m.shelves.find(t=>t.id===b.dataset.libEditShelf)));if($('#lib-search-back'))$('#lib-search-back').onclick=()=>{q.value='';render()};if($('#lib-root'))$('#lib-root').onclick=()=>{if(shelf&&kind)kind='';else{shelf=kind='';catalog=false;}render()};if($('#lib-all'))$('#lib-all').onclick=()=>{kind='all';shelf='';render()};if($('#lib-new-term'))$('#lib-new-term').onclick=()=>editMeta('term');if($('#lib-new-item'))$('#lib-new-item').onclick=()=>editItem();if($('#lib-add-shelf'))$('#lib-add-shelf').onclick=()=>editMeta('shelf');if(caseMode){$('#lib-associate').onclick=()=>{choose=!choose;q.value='';q.disabled=choose;render()};if(choose){$('#lib-cancel-links').onclick=()=>{choose=false;q.disabled=false;render()};$('#lib-save-links').onclick=async()=>{try{let changes=[...body.querySelectorAll('[data-case-link]')].map(b=>{let x=items.find(x=>x.id===b.dataset.caseLink);return {...x,caseIds:[...new Set([...(x.caseIds||[]).filter(id=>id!==cid),...(b.checked?[cid]:[])])]}});await atlasTx('readwrite',store=>{changes.forEach(x=>store.put(x));return store.get('__library')});atlasRows=await atlasTx('readonly',store=>store.getAll());choose=false;q.disabled=false;render()}catch(e){alert('Enregistrement impossible : '+e.message)}}}else if(section==='crps'){let h=mrExtraPage('docs');$('#lib-personal').innerHTML='<h2>Documents personnels du cas</h2>'+h.slice(h.indexOf('<div class="actions"><button class="button" id="mr-extra-add">'));mrWireExtra('docs')}}}
q.oninput=()=>{if(!caseMode||!choose)render()};$('#lib-cat').onclick=()=>{q.value='';shelf=kind='';catalog=true;render()};render()}

// Harmonisation des actions sans déplacer les contrôles hors de leurs formulaires.
function mrFloatActions(){document.querySelectorAll('#screen .actions, dialog .actions').forEach(g=>{if([...g.querySelectorAll(':scope > button')].some(b=>/^(Fermer|Annuler|Enregistrer|← Retour)$/.test(b.textContent.trim())))g.classList.add('mr-floating-actions')});document.querySelectorAll('#lib-root,#lib-search-back').forEach(b=>b.classList.add('mr-lib-back'));document.querySelectorAll('dialog.mr-image-view > button').forEach(b=>b.classList.add('mr-image-close'))}
new MutationObserver(mrFloatActions).observe(document.body,{childList:true,subtree:true});
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>mrNavigate(b.dataset.page,()=>{editing=null;window.nextType=null;}));(async()=>{try{db=await openDB();await atlasInit();await libInit();await mrMigrateSections();if(mrExtra().length)mrExtraSave(mrExtra());await show('home');if('serviceWorker'in navigator&&location.protocol==='https:')navigator.serviceWorker.register('./sw.js?v=0.4.3',{updateViaCache:'none'}).then(r=>r.update()).catch(()=>{})}catch(e){$('#screen').innerHTML='<div class="warn">Impossible d’ouvrir le stockage local. Vérifie les autorisations du navigateur et évite la navigation privée.</div>';console.error(e)}})();
