(async()=>{
 const C=Circle,{$,node,button,local,get,rpc,db,link}=C,el=$('#admin-ui');
 const run=async()=>{try{const a=await C.account();if(!a?.ready||a.profile.role!=='admin'){const message=!a?'Sign in to your administrator account.':!a.ready?'Complete your profile and accept current policies before accessing administration.':'You are signed in, but administrator access has not been granted. Contact the IoT Circle owner.';el.replaceChildren(node('p',message,'notice'),local('Open account','account.html'));return;}const c=await db();el.replaceChildren(local('← Member dashboard','account.html'));
 const [subs,apps,comments,reports,projects,profiles,institutions,audit]=await Promise.all(['project_submissions','partner_applications','comments','reports','projects','profiles','institutions','audit_logs'].map(t=>get(c.from(t).select(t==='projects'?'id,data,published,example,institution_id,published_at,legacy_id':'*'))));
 const section=(title,rows,render)=>{const p=node('section',undefined,'v3-panel');p.append(node('h2',title+' ('+rows.length+')'));if(!rows.length)p.append(node('p','No records.','muted'));for(const r of rows)p.append(render(r));el.append(p);};
 const canManage=await rpc('can_manage_admins');
 if(canManage){
  const panel=node('section',undefined,'v3-panel');panel.append(node('h2','Administrator access'),node('p','Appoint verified members who have accepted the current policies. Only a platform owner can grant or remove this role.'));
  const search=node('input');search.type='email';search.placeholder='Exact registered email';search.setAttribute('aria-label','Registered email to find');
  const results=node('div');panel.append(search,button('Find verified account',async()=>{
   if(!search.checkValidity()||!search.value.trim())throw Error('Enter the registered email.');
   const matches=await rpc('admin_find_account',{p_email:search.value.trim()});results.replaceChildren();
   if(matches.length!==1){results.append(node('p',matches.length?'Multiple matches — verify the identity in the database dashboard.':'No verified account with a completed profile found.','notice'));return;}
   const person=matches[0];results.append(node('p',person.display_name+' · '+person.role+(person.suspended?' · Suspended':'')),button(person.role==='admin'?'Remove administrator access':'Appoint administrator',async()=>{
    if(!confirm((person.role==='admin'?'Remove administrator access from ':'Appoint as an administrator: ')+person.display_name+'?'))return;
    await rpc('admin_set_role',{p_user:person.id,p_admin:person.role!=='admin'});await run();
   }));
  }),results);
  el.append(panel);
 }
 const item=(title)=>{let d=node('article',undefined,'comment');d.append(node('h3',title));return d;};
 const details=(d,data)=>{const v=node('details');v.open=true;v.append(node('summary','Submitted fields'));for(const [k,value] of Object.entries(data)){const p=node('p');p.append(node('strong',k+': '));if(C.safeUrl(value))p.append(link(value,value));else p.append(document.createTextNode(typeof value==='object'?JSON.stringify(value):String(value)));v.append(p);}d.append(v);};
 const decision=(d,name,args,checks,ready=()=>true)=>{d.append(node('p',checks,'notice'));const note=node('textarea');note.placeholder='Review note (shared with submitter where applicable)';d.append(note);let opts=node('div',undefined,'v3-actions form-actions');for(const approve of [false,true])opts.append(button(approve?'Approve':'Reject',async()=>{if(approve&&!ready())throw Error('Cover image must load so you can review it before approving.');if(approve&&!confirm(checks+' Confirm checks are complete?'))return;await rpc(name,{...args,p_approve:approve,p_note:note.value});await run();},approve?'btn btn-primary':'btn btn-secondary'));d.append(opts);};
 section('Pending projects',subs.filter(r=>r.status==='pending'&&!r.data.team_pending),r=>{let d=item(r.data.title);if(r.data.team){for(const person of r.data.team)d.append(node('p',person.name+' — '+person.contribution));}
 details(d,r.data);let coverReady=!r.data.cover_path;if(r.data.cover_path){const photo=node('img',undefined,'admin-cover-preview');photo.alt='Submitted cover image for review';photo.hidden=true;photo.onload=()=>{coverReady=true;photo.hidden=false;};photo.onerror=()=>d.append(node('p','Cover photo is invalid or unavailable. Reject or ask the student to resubmit.','notice'));d.append(photo);C.coverUrl(r.data.cover_path).then(url=>{if(url){photo.src=url;}else throw Error('Cover unavailable');}).catch(()=>d.append(node('p','Cover photo could not be loaded; do not approve until reviewed.','notice')));}const inst=node('select');const o=node('option','No verified partner link');o.value='';inst.append(o);for(const i of institutions.filter(i=>i.published!==false)){const opt=node('option',i.name+' · '+i.country);opt.value=i.id;inst.append(opt);}d.append(node('p','Optional verified partner association'),inst);const args={p_id:r.id,get p_institution(){return inst.value||null;}};decision(d,'review_submission',args,'Verify public repository/site, actual video duration ≥ 120 seconds, license files, citation, co-author rights, cover photo permission and content, and correct institutional association.',()=>coverReady);return d;});
 section('Pending partners',apps.filter(r=>r.status==='pending'),r=>{let d=item(r.data.name);details(d,r.data);decision(d,'review_partner',{p_id:r.id},'Verify official domain, representative authority, institutional contact and logo permission independently.');return d;});
 const projectName=id=>projects.find(p=>p.id===id)?.data.title||'Project';
 const manage=(op,target=null,params={})=>rpc('manage_directory',{op,target,params});
 const auto=await manage('read_mode');
 const settings=node('section',undefined,'v3-panel');
 settings.append(node('h2','Comment moderation'),node('p',auto?'New posts appear immediately.':'New posts wait for approval.'),node('p','Edits always wait for review. Existing comments keep their current status.','muted'),
 button(auto?'Require review':'Enable automatic approval',async()=>{
   if(!confirm(auto?'Hold all new comments for review?':'Publish new comments immediately on all projects?'))return;
   await manage('set_mode',null,{enabled:!auto});await run();
 }));
 el.append(settings);
 section('Published and hidden comments',comments.filter(r=>r.status!=='pending'),r=>{
  const d=item(projectName(r.project_id)+' · '+(r.status==='approved'?'Published':'Hidden'));
  d.append(node('p',r.body),button(r.status==='approved'?'Hide':'Restore',async()=>{
    await rpc('moderate_comment',{p_id:r.id,p_approve:r.status!=='approved',p_note:'Admin visibility change'});await run();
  }),button('Delete permanently',async()=>{
    if(!confirm('Permanently remove this comment, replies and linked reports? Use Hide to preserve them.'))return;
    await manage('delete_comment',r.id);await run();
  }));
  return d;
 });
 section('Partner management',institutions,r=>{
   const d=node('details',undefined,'comment');
   d.append(node('summary',r.name+' · '+(r.published?'Active':'Inactive')));
   const controls={};
   for(const [k,label] of Object.entries({name:'Institution name',country:'Country',website:'Website (HTTPS)',description:'Description',logo:'Logo URL (optional)'})){
     const control=node(k==='description'?'textarea':'input'),wrap=node('label',label);
     control.value=r[k]||'';wrap.append(control);d.append(wrap);controls[k]=control;
   }
   const active=node('input'),label=node('label',' Show in the public directory');
   active.type='checkbox';active.checked=r.published;label.prepend(active);d.append(label);
   d.append(button('Save partner',async()=>{
     const data={published:active.checked};
     for(const [k,v] of Object.entries(controls))data[k]=v.value.trim();
     if(!C.safeUrl(data.website)||(data.logo&&!C.safeUrl(data.logo)))throw Error('Use HTTPS links without credentials.');
     if(!confirm('Save this partner as '+(data.published?'active':'inactive')+'? Verify the official site and logo permission.'))return;
     await manage('save_partner',r.id,data);await run();
   }));
   return d;
 });

 section('Pending comments',comments.filter(r=>r.status==='pending'),r=>{let d=item(projectName(r.project_id));d.append(node('p',r.body));decision(d,'moderate_comment',{p_id:r.id},'Check constructive feedback, privacy and community rules.');return d;});
 section('Open reports',reports.filter(r=>r.status==='pending'),r=>{let d=item(projectName(r.project_id));d.append(node('p',r.reason));if(r.comment_id){const cm=comments.find(c=>c.id===r.comment_id);d.append(node('p',cm?.body||'Comment unavailable'),button('Remove reported comment',async()=>{await rpc('moderate_comment',{p_id:r.comment_id,p_approve:false,p_note:'Removed following report'});await run();}));}d.append(button('Resolve',async()=>{await rpc('resolve_report',{p_id:r.id,p_dismiss:false,p_note:prompt('Resolution note')||''});await run();}),button('Dismiss',async()=>{await rpc('resolve_report',{p_id:r.id,p_dismiss:true,p_note:prompt('Dismissal note')||''});await run();}));return d;});
 section('Project management',projects,r=>{let d=item(r.data.title+' · '+(r.published?'Published':'Hidden'));if(!r.example||r.published)d.append(button(r.published?'Unpublish':'Publish',async()=>{if(!confirm('Change public visibility?'))return;await rpc('admin_project_visibility',{p_project:r.id,p_visible:!r.published,p_note:prompt('Reason')||''});await run();}));if(!r.example){const sel=node('select');sel.append(node('option','Select verified co-author'));sel.options[0].value='';for(const p of profiles){const o=node('option',p.display_name+' · '+p.id.slice(0,8));o.value=p.id;sel.append(o);}d.append(sel,button('Link confirmed co-author',async()=>{if(!sel.value||!confirm('Confirm this account belongs to a co-author.'))return;await rpc('admin_add_author',{p_project:r.id,p_user:sel.value});await run();}));}return d;});
 section('Members',profiles,r=>{let d=item(r.display_name+' · '+r.role);if(canManage&&r.role==='admin'&&r.id!==a.user.id)d.append(button('Remove administrator access',async()=>{if(!confirm('Remove admin access from '+r.display_name+'?'))return;await rpc('admin_set_role',{p_user:r.id,p_admin:false});await run();}));if(r.role!=='admin')d.append(button(r.suspended?'Restore':'Suspend',async()=>{if(!confirm('Change account access?'))return;await rpc('admin_suspend',{p_user:r.id,p_suspend:!r.suspended});await run();}));return d;});
 section('Reviewed applications and projects',[...subs,...apps].filter(r=>r.status!=='pending'),r=>{let d=item((r.data.title||r.data.name)+' · '+r.status);d.append(node('p',r.review_note||''));return d;});
 section('Audit log',audit.sort((a,b)=>b.created_at.localeCompare(a.created_at)).slice(0,100),r=>node('p',new Date(r.created_at).toLocaleString()+' · '+r.action+' · '+r.object_id+' · '+r.note));
 const nav=node('nav',undefined,'v3-actions dashboard-nav');
 nav.setAttribute('aria-label','Administration sections');
 for(const panel of el.querySelectorAll('section')){
   const title=panel.querySelector('h2').textContent.split(' (')[0];
   panel.id=title.toLowerCase().replace(/[^a-z]+/g,'-');
   nav.append(local(title,'#'+panel.id,'text-link'));
 }
 el.firstElementChild.after(nav);
 }catch(e){el.textContent=e.message;}};await run();
})();
