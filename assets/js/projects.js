(async()=>{
 const {$,node,list,card,projects}=Circle;const container=$('#project-list'), search=$('#project-search'), filters=[...document.querySelectorAll('[data-filter]')],sort=$('#sort-filter'),params=new URLSearchParams(location.search);
 const fields=p=>({topic:list(p.topics),country:[p.country],university:[p.university],year:[p.year],degree:[p.degree],domain:[p.domain],project_type:[p.project_type],hardware:list(p.hardware),software:list(p.software),license:[p.software_license,p.documentation_license,p.hardware_license],resource:[...['demo','live_demo','thesis','dataset','resume'].filter(k=>Circle.safeUrl(p[k]))],kind:[p.example?'Examples':'Student projects']});
 try{
 const rows=await projects();
 if(!rows.length)$('#empty-state').replaceChildren(node('h3','No projects published yet'),Circle.local('Submit the first project →','join.html#submit'));
 for(const f of filters){const key=f.dataset.filter;const values=[...new Set(rows.flatMap(p=>fields(p)[key]||[]).filter(Boolean).map(String))].sort((a,b)=>a.localeCompare(b));for(const v of values){const o=node('option',v);o.value=v;f.append(o);}const selected=key==='country'?Circle.normalizeCountry(params.get(key)):params.get(key);if([...f.options].some(o=>o.value===selected))f.value=selected;}
 search.value=params.get('q')||'';if([...sort.options].some(o=>o.value===params.get('sort')))sort.value=params.get('sort');
 function render(){let q=search.value.trim().toLowerCase(),chosen=rows.filter(p=>{const f=fields(p);const hay=[p.title,p.student,p.authors,p.description,p.university,p.country,...Object.values(f).flat()].join(' ').toLowerCase();return (!q||q.split(/\s+/).every(t=>hay.includes(t)))&&filters.every(s=>!s.value||f[s.dataset.filter].map(String).includes(s.value));});
 if(sort.value==='rating')chosen.sort((a,b)=>Number(b.stats.average||0)-Number(a.stats.average||0)||Number(b.stats.rating_count||0)-Number(a.stats.rating_count||0));
 else if(sort.value==='likes')chosen.sort((a,b)=>Number(b.stats.likes||0)-Number(a.stats.likes||0));
 else if(sort.value==='title')chosen.sort((a,b)=>String(a.title).localeCompare(b.title));
 else chosen.sort((a,b)=>Number(b.year)-Number(a.year)||String(b.published_at||'').localeCompare(a.published_at||''));
 container.replaceChildren(...chosen.map(card));$('#results-count').textContent=chosen.length;$('#empty-state').classList.toggle('hidden',chosen.length!==0);
 const count=filters.filter(f=>f.closest('details')&&f.value).length;
 $('.advanced summary').textContent='Advanced filters'+(count?' ('+count+' active)':'');
 const p=new URLSearchParams();if(search.value)p.set('q',search.value);for(const f of filters)if(f.value)p.set(f.dataset.filter,f.value);if(sort.value!=='newest')p.set('sort',sort.value);history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));
 }
 search.addEventListener('input',render);[...filters,sort].forEach(f=>f.addEventListener('change',render));$('#clear-filters').addEventListener('click',()=>{search.value='';filters.forEach(f=>f.value='');sort.value='newest';render();});render();
 }catch(e){container.textContent=e.message;}
})();
