const KEY="jardin-analytique-v2";
const OLD_KEY="jardin-analytique-v1";
const levels=["Je connais le nom","Je connais la définition","Je comprends le concept","Je sais l’utiliser en clinique","Je peux l’expliquer"];
const schemas={
  concept:[["definition","Définition","text"],["authors","Auteurs","authors"],["quotes","Citations","text"],["relatedConcepts","Concepts associés","concepts"],["relatedTexts","Textes associés","texts"],["questions","Questions que je me pose","text"],["notes","Notes personnelles","text"],["pitfalls","Pièges fréquents","text"],["history","Évolution historique","text"],["classic","Questions classiques","classic"]],
  author:[["biography","Repères biographiques","text"],["school","Courant ou école","text"],["ideas","Idées principales","text"],["relatedConcepts","Concepts associés","concepts"],["relatedTexts","Textes associés","texts"],["notes","Notes personnelles","text"]],
  text:[["authors","Auteurs","authors"],["reference","Référence bibliographique","text"],["summary","Résumé personnel","text"],["quotes","Citations","text"],["questions","Questions","text"],["relatedConcepts","Concepts associés","concepts"],["notes","Notes de lecture","text"]]
};
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
let store=load(), current={type:null,id:null}, libraryMode="concepts", readingFilter="all";

function uid(){return crypto.randomUUID?crypto.randomUUID():Date.now().toString(36)}
function load(){
  try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved?.concepts)return saved}catch{}
  let concepts=[];try{const old=JSON.parse(localStorage.getItem(OLD_KEY));if(Array.isArray(old))concepts=old}catch{}
  concepts=concepts.map(c=>({...c,authors:Array.isArray(c.authors)?c.authors:[],relatedConcepts:Array.isArray(c.relatedConcepts)?c.relatedConcepts:[],relatedTexts:[],classic:c.classic||[]}));
  return {concepts,authors:[],texts:[]};
}
function save(){localStorage.setItem(KEY,JSON.stringify(store))}
function clean(s=""){return String(s).replace(/[&<>'"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;","'":"&#39;",'"':"&quot;"}[c]))}
function dateLabel(v){return new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"long",year:"numeric"}).format(new Date(v))}
function toast(t){$("#toast").textContent=t;$("#toast").classList.add("show");setTimeout(()=>$("#toast").classList.remove("show"),1800)}
function entity(type,id){return store[type+"s"].find(x=>x.id===id)}
function entityName(type,id){return entity(type,id)?.name||entity(type,id)?.title||"Fiche introuvable"}
function row(item,type){const sub=type==="concept"?`${item.context} · niveau ${item.level}/5`:type==="author"?`${(item.relatedConcepts||[]).length} concepts associés`:`${item.format} · ${item.status}`;return `<button class="entity-row" data-open-type="${type}" data-open-id="${item.id}"><span><h3>${clean(item.name||item.title)}</h3><p>${clean(sub)}</p></span><span class="arrow">›</span></button>`}

function render(){
  $("#concept-total").textContent=store.concepts.length;
  $("#recent-list").innerHTML=store.concepts.slice(0,3).map(c=>row(c,"concept")).join("")||`<div class="empty"><span>✦</span><h2>Une première page blanche</h2><p>Le bouton + attend ta prochaine rencontre.</p></div>`;
  renderLibrary();renderReading();bindEntityLinks();
}
function renderLibrary(){
  const q=$("#search").value.trim().toLowerCase();
  $("#library-heading").textContent={concepts:"Concepts",authors:"Auteurs",reviews:"Révisions"}[libraryMode];
  $("#library-add").hidden=libraryMode==="reviews";
  let html="";
  if(libraryMode==="concepts")html=store.concepts.filter(c=>[c.name,c.context,c.notes,c.definition].join(" ").toLowerCase().includes(q)).map(c=>row(c,"concept")).join("");
  if(libraryMode==="authors")html=store.authors.filter(a=>[a.name,a.school,a.ideas].join(" ").toLowerCase().includes(q)).map(a=>row(a,"author")).join("");
  if(libraryMode==="reviews"){
    const cards=store.concepts.flatMap(c=>(c.classic||[]).map((x,i)=>({c,x,i}))).filter(x=>[x.c.name,x.x.question,x.x.answer].join(" ").toLowerCase().includes(q));
    html=cards.map(({c,x,i})=>`<article class="info-card question-card"><header><h3>${clean(c.name)}</h3></header><p><strong>${clean(x.question)}</strong></p><button class="reveal" data-answer="answer-${c.id}-${i}">Voir la réponse</button><p id="answer-${c.id}-${i}" hidden>${clean(x.answer)}</p></article>`).join("");
  }
  $("#library-list").innerHTML=html;$("#empty-library").hidden=Boolean(html);bindEntityLinks();
  $$('[data-answer]').forEach(b=>b.onclick=()=>{const a=$("#"+b.dataset.answer);a.hidden=!a.hidden;b.textContent=a.hidden?"Voir la réponse":"Masquer la réponse"});
}
function renderReading(){const items=store.texts.filter(t=>readingFilter==="all"||t.status===readingFilter);$("#reading-list").innerHTML=items.map(t=>row(t,"text")).join("")||`<div class="empty"><span>◇</span><h2>Aucun texte ici</h2><p>Ajoute une première lecture à ton carnet.</p></div>`;bindEntityLinks()}
function bindEntityLinks(){$$('[data-open-type]').forEach(b=>b.onclick=()=>openDetail(b.dataset.openType,b.dataset.openId))}

function go(name){$$('.screen').forEach(s=>s.classList.toggle('active',s.dataset.screen===name));$$('.tab').forEach(b=>b.classList.toggle('active',b.dataset.go===name));$("#page-title").textContent={today:"Aujourd’hui",library:"Bibliothèque",reading:"Lectures",settings:"Réglages",detail:"Fiche"}[name];$(".topbar").style.display=name==="detail"?"none":"flex";window.scrollTo({top:0,behavior:"smooth"})}
function openDetail(type,id){
  current={type,id};const item=entity(type,id);if(!item)return;
  $("#detail-context").textContent=type==="concept"?item.context:type==="author"?"Auteur":`${item.format} · ${item.status}`;
  $("#detail-name").textContent=item.name||item.title;$("#detail-date").textContent=`Fiche créée le ${dateLabel(item.createdAt)}`;
  $("#mastery-card").hidden=type!=="concept";if(type==="concept"){$("#mastery-range").value=item.level;renderMastery(item.level)}
  $("#card-list").innerHTML=schemas[type].map(([field,title,kind])=>cardHtml(item,field,title,kind)).join("");
  $$('[data-edit]').forEach(b=>b.onclick=()=>openEditor(b.dataset.edit,b.dataset.kind));bindEntityLinks();go("detail");
}
function cardHtml(item,field,title,kind){
  if(kind==="classic"){const qs=(item.classic||[]).map(q=>`<p><strong>${clean(q.question)}</strong><br>${clean(q.answer)}</p>`).join("");return `<article class="info-card"><header><h3>${title}</h3><button data-edit="${field}" data-kind="${kind}">${qs?"Ajouter":"＋"}</button></header>${qs||'<p class="placeholder">Ajoute une question et sa réponse pour les révisions.</p>'}</article>`}
  if(["authors","concepts","texts"].includes(kind)){const ids=Array.isArray(item[field])?item[field]:[];const type=kind.slice(0,-1);const chips=ids.map(id=>`<button class="link-chip ${type==="author"?"author-chip":""}" data-open-type="${type}" data-open-id="${id}">${clean(entityName(type,id))} ›</button>`).join("");return `<article class="info-card"><header><h3>${title}</h3><button data-edit="${field}" data-kind="${kind}">Modifier</button></header>${chips?`<div class="link-chips">${chips}</div>`:'<p class="placeholder">Aucun lien pour le moment.</p>'}</article>`}
  return `<article class="info-card"><header><h3>${title}</h3><button data-edit="${field}" data-kind="text">Modifier</button></header><p class="${item[field]?"":"placeholder"}">${clean(item[field]||"Cette carte est encore à écrire.")}</p></article>`;
}
function renderMastery(n){$("#mastery-label").textContent=levels[n-1];$("#mastery-dots").innerHTML=levels.map((_,i)=>`<i class="${i<n?"on":""}"></i>`).join("")}
function openEditor(field,kind){
  const item=entity(current.type,current.id),title=schemas[current.type].find(x=>x[0]===field)[1],relation=["authors","concepts","texts"].includes(kind);
  $("#edit-title").textContent=title;$("#edit-form").elements.field.value=field;$("#edit-form").dataset.kind=kind;
  $("#edit-text-label").hidden=kind!=="text";$("#question-fields").hidden=kind!=="classic";$("#relation-fields").hidden=!relation;
  $("#edit-form").elements.content.value=kind==="text"?(item[field]||""):"";$("#edit-form").elements.question.value="";$("#edit-form").elements.answer.value="";
  if(relation){const type=kind.slice(0,-1),selected=Array.isArray(item[field])?item[field]:[],options=store[kind].filter(x=>!(type===current.type&&x.id===current.id));$("#relation-help").textContent=`Sélectionne les ${kind==="authors"?"auteurs":"fiches"} à associer.`;$("#relation-options").innerHTML=options.map(x=>`<label class="relation-option"><input type="checkbox" value="${x.id}" ${selected.includes(x.id)?"checked":""}><span>${clean(x.name||x.title)}</span></label>`).join("")||`<p class="field-help">Aucune autre fiche disponible. Tu peux d’abord en créer une depuis la bibliothèque.</p>`}
  $("#new-author-label").hidden=true;$("#edit-dialog").showModal();
}

function openCreate(kind){const text=kind==="text";$("#create-form").reset();$("#create-form").elements.kind.value=kind;$("#create-title").textContent=text?"Ajouter un texte":"Ajouter un auteur";$("#create-name-label").firstChild.textContent=text?"Titre":"Nom";$("#create-form").elements.name.placeholder=text?"Ex. Jeu et réalité":"Ex. Donald Winnicott";$("#text-create-fields").hidden=!text;$("#create-dialog").showModal()}
function saveRelation(item,field,kind,selected){
  const targetType=kind.slice(0,-1),sourceType=current.type;
  const inverse=sourceType==="concept"&&targetType==="author"?"relatedConcepts":sourceType==="author"&&targetType==="concept"?"authors":sourceType==="concept"&&targetType==="text"?"relatedConcepts":sourceType==="text"&&targetType==="concept"?"relatedTexts":sourceType==="author"&&targetType==="text"?"authors":sourceType==="text"&&targetType==="author"?"relatedTexts":sourceType===targetType?field:null;
  if(inverse)store[kind].forEach(target=>{target[inverse]=Array.isArray(target[inverse])?target[inverse]:[];target[inverse]=target[inverse].filter(id=>id!==item.id);if(selected.includes(target.id))target[inverse].push(item.id)});
  item[field]=selected;
}

$("#quick-form").onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget),c={id:uid(),name:f.get("name").trim(),context:f.get("context"),createdAt:new Date().toISOString(),level:1,definition:"",authors:[],quotes:"",relatedConcepts:[],relatedTexts:[],questions:"",notes:f.get("note").trim(),pitfalls:"",history:"",classic:[]};store.concepts.unshift(c);save();e.currentTarget.reset();$("#quick-dialog").close();render();toast("Concept ajouté au carnet");openDetail("concept",c.id)};
$("#create-form").onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget),kind=f.get("kind");if(kind==="author")store.authors.unshift({id:uid(),name:f.get("name").trim(),createdAt:new Date().toISOString(),biography:"",school:"",ideas:"",relatedConcepts:[],relatedTexts:[],notes:""});else store.texts.unshift({id:uid(),title:f.get("name").trim(),format:f.get("format"),status:f.get("status"),reference:f.get("reference").trim(),createdAt:new Date().toISOString(),authors:[],summary:"",quotes:"",questions:"",relatedConcepts:[],notes:""});save();$("#create-dialog").close();render();toast("Fiche créée")};
$("#edit-form").onsubmit=e=>{e.preventDefault();const f=new FormData(e.currentTarget),item=entity(current.type,current.id),field=f.get("field"),kind=e.currentTarget.dataset.kind;if(kind==="classic"){const q=f.get("question").trim(),a=f.get("answer").trim();if(q)item.classic.push({question:q,answer:a})}else if(["authors","concepts","texts"].includes(kind)){saveRelation(item,field,kind,$$('#relation-options input:checked').map(x=>x.value))}else item[field]=f.get("content").trim();save();$("#edit-dialog").close();openDetail(current.type,current.id);render();toast("Carte enregistrée")};
$("#mastery-range").oninput=e=>{const c=entity("concept",current.id);c.level=Number(e.target.value);save();renderMastery(c.level);render()};
$("#add-button").onclick=()=>$("#quick-dialog").showModal();$("#add-text-button").onclick=()=>openCreate("text");$("#library-add").onclick=()=>libraryMode==="concepts"?$("#quick-dialog").showModal():openCreate("author");
$$('[data-close]').forEach(b=>b.onclick=()=>$("#"+b.dataset.close).close());$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
$$('[data-library]').forEach(b=>b.onclick=()=>{libraryMode=b.dataset.library;$$('[data-library]').forEach(x=>x.classList.toggle('selected',x===b));renderLibrary()});
$$('[data-reading-filter]').forEach(b=>b.onclick=()=>{readingFilter=b.dataset.readingFilter;$$('[data-reading-filter]').forEach(x=>x.classList.toggle('selected',x===b));renderReading()});
$("#search").oninput=renderLibrary;
$("#export-button").onclick=()=>{const blob=new Blob([JSON.stringify({version:2,exportedAt:new Date().toISOString(),...store},null,2)],{type:"application/json"}),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`jardin-analytique-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);toast("Sauvegarde exportée")};
$("#import-input").onchange=async e=>{try{const p=JSON.parse(await e.target.files[0].text());if(!Array.isArray(p.concepts))throw 0;store={concepts:p.concepts,authors:p.authors||[],texts:p.texts||[]};save();render();toast("Sauvegarde importée")}catch{toast("Fichier de sauvegarde invalide")}e.target.value=""};
$("#today").textContent=new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long"}).format(new Date());
if("serviceWorker" in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("service-worker.js"));render();
