(async()=>{
 const C=Circle,{$,node,local,link,button,rpc,db,get,list}=C,el=$('#project-detail');
 const panel=(name)=>{const a=node('section',undefined,'v3-panel');a.append(node('h2',name));return a;};
 const field=(label,value)=>{const p=node('p');p.append(node('strong',label+': '),document.createTextNode(value||'Not provided'));return p;};
 const run=async()=>{el.textContent='Loading…';try{
 const id=new URLSearchParams(location.search).get('id'),p=(await C.projects()).find(x=>x.id===id);if(!p)throw Error('Project not found or no longer published.');
 document.title=p.title+' | IoT Circle';el.replaceChildren(local('← All projects','projects.html','text-link detail-back'));
 const summary=node('section',undefined,'v3-panel project-detail-hero'),hero=node('div',undefined,'detail-hero-grid'),copy=node('div',undefined,'detail-hero-copy');
 const meta=node('div',undefined,'detail-meta');meta.append(node('span',C.normalizeCountry(p.country),'project-country'),node('span',p.year||'','project-year'));
 if(p.example||C.config.testAuth)meta.append(node('span',p.example?'Example / test entry':'Test project','tag example-tag'));
 copy.append(meta,node('h1',p.title),node('p',[p.student,...list(p.authors),p.university].filter(Boolean).join(' · '),'project-owner'),node('p',p.description||'','detail-description'));
 const mainLinks=node('div',undefined,'v3-actions detail-main-actions');
 for(const [k,label] of Object.entries({project_url:'Open documentation ↗',repository:'Repository ↗',live_demo:'Live demo ↗',demo:'Demo video ↗'}))if(C.safeUrl(p[k]))mainLinks.append(link(label,p[k],k==='project_url'?'btn btn-primary':'btn btn-secondary'));
 if(mainLinks.children.length)copy.append(mainLinks);
 hero.append(copy,C.projectCover(p));summary.append(hero);
 if(p.example)summary.append(node('p','Example / test listing. License and authorship have not been independently verified.','notice'));
 else if(C.config.testAuth)summary.append(node('p','Fictional test submission. Resource links may be example.com placeholders, not actual project documentation.','notice'));
 el.append(summary);
 const technical=panel('Technical details'),specs=node('dl',undefined,'detail-specs');
 for(const [label,value] of [['Application domain',p.domain],['Degree level',p.degree],['Project type',p.project_type]])if(value){const cell=node('div');cell.append(node('dt',label),node('dd',value));specs.append(cell);}
 if(specs.children.length)technical.append(specs);
 for(const [label,values] of [['Topics',list(p.topics)],['Hardware',list(p.hardware)],['Software',list(p.software)]])if(values.length){const group=node('div',undefined,'detail-tech-group'),tags=node('div',undefined,'tag-row');values.forEach(t=>tags.append(node('span',t,'tag')));group.append(node('h3',label),tags);technical.append(group);}
 const extraLinks=node('div',undefined,'v3-actions');
 for(const [k,label] of Object.entries({thesis:'Thesis ↗',dataset:'Dataset ↗',resume:'Resume ↗',doi:'DOI ↗',orcid:'ORCID ↗'}))if(C.safeUrl(p[k]))extraLinks.append(link(label,p[k],'btn btn-secondary'));
 if(extraLinks.children.length)technical.append(extraLinks);
 if(technical.children.length>1)el.append(technical);
 if(Array.isArray(p.team)){
   const credits=panel('Team contributions');
   p.team.forEach((person,i)=>credits.append(field(person.name+(i?'':' (lead)'),person.contribution)));
   el.append(credits);
 }
 const citation=panel('Cite this project');const names=[p.student,...list(p.authors)].filter(Boolean);const url=C.safeUrl(p.doi)||C.safeUrl(p.project_url)||C.safeUrl(p.repository)||location.href;
 const bib=s=>String(s||'').replace(/[{}\\%]/g,'');const formats={APA:names.join(', ')+'. ('+(p.year||'n.d.')+'). '+p.title+'. IoT Circle. '+url,IEEE:names.join(', ')+', “'+p.title+'”, IoT Circle, '+(p.year||'n.d.')+'. [Online]. Available: '+url,BibTeX:'@misc{iotcircle_'+String(p.id).replace(/[^a-zA-Z0-9]/g,'_')+',\n  author = {'+names.map(bib).join(' and ')+'},\n  title = {'+bib(p.title)+'},\n  year = {'+bib(p.year)+'},\n  url = {'+bib(url)+'}\n}'};
 const select=node('select');Object.keys(formats).forEach(f=>{let o=node('option',f);o.value=f;select.append(o);});const pre=node('pre',formats.APA,'citation');select.onchange=()=>pre.textContent=formats[select.value];citation.append(select,pre,button('Copy citation',async()=>{await navigator.clipboard.writeText(pre.textContent);alert('Citation copied.');}));citation.append(field('Software license',p.software_license),field('Documentation license',p.documentation_license),field('Hardware license',p.hardware_license));if(C.safeUrl(p.license_url))citation.append(link('License notices ↗',p.license_url));citation.append(node('p','Check the original repository and credit all authors. A citation is not a substitute for license compliance.','muted'));el.append(citation);
 const feedback=panel('Community feedback');const count=Number(p.stats?.rating_count||0);feedback.append(node('h3',count?'★ '+p.stats.average+' / 5 · '+count+' ratings':'Not rated yet'),node('p',(p.stats?.likes||0)+' appreciations · '+(p.stats?.comment_count||0)+' published comments'));
 el.append(feedback);
 if(p.example){feedback.append(node('p','Community feedback is disabled on examples and test entries.','notice'));return;}
 const c=await db();if(!c){C.requireNotice(feedback,null);return;}
 const a=await C.account();const can=C.requireNotice(feedback,a);let own=[],comments=await rpc('public_comments',{p_project:p.id});
 if(can){
  const [rating,liked,saved,authorship]=await Promise.all([get(c.from('ratings').select('*').eq('project_id',p.id).eq('user_id',a.user.id).maybeSingle()),get(c.from('appreciations').select('*').eq('project_id',p.id).eq('user_id',a.user.id).maybeSingle()),get(c.from('bookmarks').select('*').eq('project_id',p.id).eq('user_id',a.user.id).maybeSingle()),get(c.from('project_authors').select('*').eq('project_id',p.id).eq('user_id',a.user.id).maybeSingle())]);
  const reaction=node('div',undefined,'v3-actions');reaction.append(button(liked?'Remove appreciation':'Appreciate',async()=>{await rpc('set_reaction',{p_project:p.id,p_kind:'appreciation',p_enabled:!liked});await run();}),button(saved?'Remove bookmark':'Save project',async()=>{await rpc('set_reaction',{p_project:p.id,p_kind:'bookmark',p_enabled:!saved});await run();}),button('Report project',()=>report(null)));feedback.append(reaction);
  if(!authorship){
   const f=node('form'),ratingSelect=(label,key,value,optional=false)=>{const l=node('label',label),s=node('select');s.name=key;if(optional){const o=node('option','Not rated');o.value='';s.append(o);}for(let n=1;n<=5;n++){const o=node('option',n+' ★');o.value=n;s.append(o);}s.value=value|| (optional?'':'5');l.append(s);return l;};
   f.append(ratingSelect('Overall rating','stars',rating?.stars));let details=node('details');details.append(node('summary','Optional detailed criteria'));for(const k of ['innovation','technical','documentation','reproducibility','relevance'])details.append(ratingSelect(k[0].toUpperCase()+k.slice(1),k,rating?.criteria?.[k],true));f.append(details);
   const b=node('button','Save rating','btn btn-primary');b.type='submit';const ratingActions=node('div',undefined,'form-actions');ratingActions.append(b);f.append(ratingActions);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{const d=C.formData(f),criteria={};for(const k of ['innovation','technical','documentation','reproducibility','relevance'])if(d[k])criteria[k]=Number(d[k]);await rpc('rate_project',{p_project:p.id,p_stars:Number(d.stars),p_criteria:criteria});await run();}catch(e){alert(e.message);}finally{b.disabled=false;}};feedback.append(f);if(rating)feedback.append(button('Remove my rating',async()=>{await rpc('remove_rating',{p_project:p.id});await run();},'text-button'));
  }else feedback.append(node('p','Authors cannot rate their own projects.','notice'));
  own=await get(c.from('comments').select('*').eq('project_id',p.id).eq('user_id',a.user.id).order('created_at'));
 }
 const discussion=panel('Discussion');el.append(discussion);if(can){const composer=node('form'),label=node('label','Write a constructive comment'),ta=node('textarea');ta.name='body';ta.required=true;ta.minLength=2;ta.maxLength=2000;label.append(ta);const b=node('button','Post comment','btn btn-primary');b.type='submit';const commentActions=node('div',undefined,'form-actions');commentActions.append(b);composer.append(label,node('p','Comments may be held for review. Edits always return to review.','muted'),commentActions);composer.onsubmit=async e=>{e.preventDefault();b.disabled=true;try{await rpc('post_comment',{p_project:p.id,p_body:ta.value});await run();}catch(e){alert(e.message);}finally{b.disabled=false;}};discussion.append(composer);}
 function report(comment){let reason=prompt('Describe the concern (5–1000 characters).');if(!reason)return;return rpc('report_content',{p_project:p.id,p_reason:reason,p_comment:comment}).then(()=>alert('Report submitted privately.'));}
 function showComment(r){const div=node('article',undefined,'comment'+(r.parent_id?' reply':''));div.append(node('strong',(r.display_name||a?.profile?.display_name||'Member')+' · '+new Date(r.created_at).toLocaleDateString()),node('p',r.body));if(can){const buttons=node('div',undefined,'v3-actions');if(!r.parent_id)buttons.append(button('Reply',async()=>{const body=prompt('Write a constructive reply');if(body){await rpc('post_comment',{p_project:p.id,p_body:body,p_parent:r.id});await run();}},'text-button'));if(own.some(x=>x.id===r.id)){
   buttons.append(button('Edit',async()=>{const body=prompt('Edit comment',r.body);if(body){await rpc('post_comment',{p_project:p.id,p_body:body,p_edit:r.id});await run();}},'text-button'),
    button('Delete',async()=>{if(confirm('Delete this comment and its replies?')){await rpc('delete_comment',{p_id:r.id});await run();}},'text-button'));
   if(r.status)div.append(node('p',r.status==='pending'?'Awaiting review':r.status==='rejected'?'Hidden by moderator':'Outside public thread','muted'));
  }else buttons.append(button('Report',()=>report(r.id),'text-button'));div.append(buttons);}discussion.append(div);}
 for(const r of comments.filter(x=>!x.parent_id)){showComment(r);for(const child of comments.filter(x=>x.parent_id===r.id))showComment(child);}if(!comments.length)discussion.append(node('p','No published comments yet.','muted'));
 for(const r of own)if(!comments.some(x=>x.id===r.id&&(!x.parent_id||comments.some(y=>y.id===x.parent_id))))showComment(r);
 }catch(e){el.textContent=e.message;}};
 await run();
})();
