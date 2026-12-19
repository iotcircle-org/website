(async()=>{
 const C=Circle,{$,node,button,local,get,db,rpc,formData}=C,el=$('#account-ui');
 const panel=name=>{let p=node('section',undefined,'v3-panel');p.append(node('h2',name));return p;};
 const input=(name,label,type='text',value='')=>{let l=node('label',label),i=node('input');i.name=name;i.type=type;i.value=value;l.append(i);return l;};
 try{const c=await db();if(!c){el.textContent='Community accounts are not connected yet. You can browse projects and submit through the existing review form.';return;}
 const a=await C.account();el.replaceChildren();
 if(!a){const p=panel('Sign in with email');let f=node('form');let email=input('email','Email address','email');email.querySelector('input').required=true;let submit=node('button','Send sign-in link','btn btn-primary');submit.type='submit';let status=node('p');f.append(email,submit,status);f.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{await get(c.auth.signInWithOtp({email:formData(f).email,options:{emailRedirectTo:location.origin+'/account.html'}}));C.status(status,'Check your email for the sign-in link.');}catch(e){C.status(status,e.message,true);}finally{submit.disabled=false;}};p.append(f);
 for(const provider of ['github','google'])if(C.config[provider])p.append(button('Continue with '+(provider==='github'?'GitHub':'Google'),()=>get(c.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+'/account.html'}}))));
 p.append(node('p','Verified accounts are required to interact. Read the '),local('privacy notice','policies.html#privacy'));el.append(p);return;}
 const p=panel('Profile');p.append(node('p','Signed in as '+a.user.email),button('Sign out',async()=>{await get(c.auth.signOut());location.reload();}));let f=node('form'),name=input('name','Public display name','text',a.profile?.display_name||''),bio=input('bio','Bio (optional)','text',a.profile?.bio||''),orcid=input('orcid','ORCID URL (optional)','url',a.profile?.orcid||'');name.querySelector('input').required=true;name.querySelector('input').minLength=2;name.querySelector('input').maxLength=100;bio.querySelector('input').maxLength=500;
 let accept=node('label',undefined,'checkbox-row'),checkbox=node('input');checkbox.type='checkbox';checkbox.name='accept';checkbox.required=true;checkbox.checked=a.ready;accept.append(checkbox,node('span','I accept the current terms and community rules and acknowledge the privacy notice.'),local('Read policies','policies.html'));
 let b=node('button','Save profile & acceptance','btn btn-primary');b.type='submit';f.append(name,bio,orcid,accept,b);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;const d=formData(f);try{await rpc('save_profile',{p_name:d.name,p_bio:d.bio,p_orcid:d.orcid,p_accept:d.accept==='on'});location.reload();}catch(e){alert(e.message);}finally{b.disabled=false;}};p.append(f);el.append(p);
 if(!a.ready){el.append(node('p','Complete your profile and accept the current policies.','notice'));return;}
 if(a.profile.role==='admin')el.append(local('Open administration','admin.html','btn btn-primary'));
 const [subs,apps,notes,bookmarks,ratings,myComments,coordinated,projects]=await Promise.all([
 get(c.from('project_submissions').select('*').eq('user_id',a.user.id).order('created_at',{ascending:false})),get(c.from('partner_applications').select('*').eq('user_id',a.user.id).order('created_at',{ascending:false})),get(c.from('notifications').select('*').order('created_at',{ascending:false})),get(c.from('bookmarks').select('project_id')),get(c.from('ratings').select('project_id,stars').eq('user_id',a.user.id)),get(c.from('comments').select('project_id,body,status').eq('user_id',a.user.id)),rpc('coordinator_projects'),C.projects()]);
 const projectMap=new Map(projects.map(p=>[p.id,p]));
 const section=(name,rows,render)=>{const p=panel(name);if(!rows.length)p.append(node('p','Nothing here yet.','muted'));for(const r of rows)p.append(render(r));el.append(p);return p;};
 section('Project submissions',subs,r=>{const d=node('article',undefined,'comment');d.append(node('strong',r.data.title+' · '+r.status),node('p',r.review_note||'Awaiting review if pending.'));return d;}).append(local('Submit another project','join.html#submit'));
 section('Partner applications',apps,r=>{const d=node('article',undefined,'comment');d.append(node('strong',r.data.name+' · '+r.status),node('p',r.review_note||''));return d;}).append(local('Apply as partner','partner-apply.html'));
 section('Saved projects',bookmarks,r=>local(projectMap.get(r.project_id)?.title||'Project unavailable','project.html?id='+encodeURIComponent(r.project_id),'btn btn-secondary'));
 section('My ratings',ratings,r=>local((projectMap.get(r.project_id)?.title||'Project')+' · '+r.stars+' ★','project.html?id='+encodeURIComponent(r.project_id),'btn btn-secondary'));
 section('My comments',myComments,r=>{let d=node('div',undefined,'comment');d.append(node('p',r.body+' · '+r.status),local('View project','project.html?id='+encodeURIComponent(r.project_id)));return d;});
 section('Notifications',notes,r=>node('p',(r.seen?'':'New · ')+r.message)).append(button('Mark all as read',async()=>{await rpc('mark_notifications_seen');location.reload();}));
 if(coordinated.length)section('Institution coordinator — linked projects',coordinated,r=>local(r.data.title,'project.html?id='+encodeURIComponent(r.id),'btn btn-secondary'));
 }catch(e){el.textContent=e.message;}
})();
