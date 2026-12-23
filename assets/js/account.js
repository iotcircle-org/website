(async()=>{
 const C=Circle,{$,node,button,local,get,db,rpc,formData}=C,el=$('#account-ui');
 const panel=name=>{let p=node('section',undefined,'v3-panel');p.append(node('h2',name));return p;};
 const input=(name,label,type='text',value='')=>{let l=node('label',label),i=node('input');i.name=name;i.type=type;i.value=value;l.append(i);return l;};
 // Capture callback state before the SDK processes the URL. Never display raw token or error parameters.
 const fragment=new URLSearchParams(location.hash.slice(1)),query=new URLSearchParams(location.search);
 const linkError=['error','error_code','error_description'].some(k=>fragment.has(k)||query.has(k));
 const wasCallback=linkError||fragment.has('access_token')||query.has('code');
 const confirmHash=fragment.get('token_hash');
 try{const c=await db();if(!c){el.textContent=C.config.readOnly||C.config.preview?'Account sign-in and submissions are not open yet. You can browse the directory and template.':'Community accounts are not connected yet. You can browse projects and submit through the existing review form.';return;}
 let a;try{a=await C.account();}catch(e){if(!wasCallback)throw e; a=null;}
 el.replaceChildren();
 if(linkError||confirmHash){history.replaceState(null,'',location.pathname);}
 if(confirmHash&&/^(?:[a-f0-9]{56}|[a-f0-9]{64})$/i.test(confirmHash)){
   const p=panel('Confirm email sign-in');p.append(node('p','Click Continue sign-in to finish signing in. The link is not used until you confirm.'));
   const feedback=node('p');feedback.setAttribute('role','status');
   p.append(button('Continue sign-in',async()=>{try{const result=await get(c.auth.verifyOtp({token_hash:confirmHash,type:'email'}));if(!result.session)throw Error('No session');location.replace(location.pathname);}catch{C.status(feedback,'This link has expired or was already used. Request a new sign-in email on the Account page.',true);}},'btn btn-primary'),feedback,local('Return to Account','account.html'));el.append(p);return;
 }
 if(!a){
   const p=panel('Sign in with email');p.append(node('p','Enter your email, then use the sign-in email to complete verification. No password is required.'));
   const f=node('form'),email=input('email','Email address','email');const emailField=email.querySelector('input');emailField.required=true;emailField.autocomplete='email';
   const send=node('button','Send sign-in email','btn btn-primary');send.type='button';
   const code=input('code','Email verification code (use all digits)','text'),codeField=code.querySelector('input');codeField.autocomplete='one-time-code';codeField.inputMode='numeric';codeField.minLength=6;codeField.maxLength=10;codeField.pattern='[0-9]{6,10}';codeField.placeholder='e.g. 01234567';
   const verify=node('button','Verify code and sign in','btn btn-secondary');verify.type='submit';
   const feedback=node('p');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
   let resendAfter=0,sending=false,verifying=false;
   function busy(){send.disabled=sending||verifying;verify.disabled=sending||verifying;emailField.readOnly=sending||verifying;codeField.readOnly=verifying;}
   send.addEventListener('click',async()=>{if(sending||verifying||!emailField.reportValidity())return;if(Date.now()<resendAfter){C.status(feedback,'Please wait at least one minute before requesting another sign-in email.',true);return;}
     sending=true;busy();try{await get(c.auth.signInWithOtp({email:emailField.value.trim(),options:{emailRedirectTo:location.origin+'/account.html',shouldCreateUser:!!C.config.publicLaunch}}));resendAfter=Date.now()+60000;codeField.value='';C.status(feedback,'Check your inbox and spam folder. Enter the code from the newest email below, or use its sign-in link if one is provided. Keep this page open.');codeField.focus();}catch(e){C.status(feedback,e.message,true);}finally{sending=false;busy();}});
   f.onsubmit=async e=>{e.preventDefault();if(sending||verifying)return;if(!emailField.reportValidity())return;const token=codeField.value.trim();if(!/^\d{6,10}$/.test(token)){C.status(feedback,'Enter the entire numeric code (6–10 digits) from your latest sign-in email. If you have not requested one, click Send sign-in email.',true);return;}
     verifying=true;busy();try{const result=await get(c.auth.verifyOtp({email:emailField.value.trim(),token,type:'email'}));if(!result.session)throw Error('No session');codeField.value='';location.replace(location.pathname);}catch(e){C.status(feedback,'Sign-in could not be completed. Check the latest code or request a new email. '+(e.message||''),true);}finally{verifying=false;busy();}};
   const sendActions=node('div',undefined,'form-actions'),verifyActions=node('div',undefined,'form-actions');sendActions.append(send);verifyActions.append(verify);f.append(email,sendActions,code,feedback,verifyActions);p.append(f);
   if(wasCallback||confirmHash)C.status(feedback,'We could not restore a signed-in session from that link. It may have expired or already been opened. Request a new sign-in email, or enter its code if provided.',true);
   for(const provider of ['github','google'])if(C.config[provider])p.append(button('Continue with '+(provider==='github'?'GitHub':'Google'),()=>get(c.auth.signInWithOAuth({provider,options:{redirectTo:location.origin+'/account.html'}}))));
   p.append(node('p',C.config.testAuth?'Invite-only test: use your invited email. No student registrations. Read the draft ':'Verified accounts are required to interact. Read the '),local('privacy notice','policies.html#privacy'));el.append(p);return;
 }
 const p=panel(a.ready?'Profile':'Complete your profile');if(!a.ready)p.append(node('p','Email verified — you are signed in! Complete the profile below to unlock project and community features.','notice'));p.append(node('p','Signed in as '+a.user.email),button('Sign out',async()=>{await get(c.auth.signOut());location.reload();}));let f=node('form'),name=input('name','Public display name','text',a.profile?.display_name||''),bio=input('bio','Short introduction (optional)','text',a.profile?.bio||''),orcid=input('orcid','ORCID URL (optional)','url',a.profile?.orcid||'');name.querySelector('input').required=true;name.querySelector('input').autocomplete='nickname';if(C.config.testAuth)name.querySelector('input').placeholder='Fictional test display name';name.querySelector('input').minLength=2;name.querySelector('input').maxLength=100;bio.querySelector('input').maxLength=500;bio.querySelector('input').placeholder='Your background, interests and skills';bio.append(node('small','Up to 500 characters. This is a short profile introduction, not a CV. Do not include private contact details.'));
 let accept=node('label',undefined,'checkbox-row'),checkbox=node('input');checkbox.type='checkbox';checkbox.name='accept';checkbox.required=true;checkbox.checked=a.ready;accept.append(checkbox,node('span',C.config.testAuth?'I understand this is a temporary test of account onboarding, not production policy consent.':'I accept the current terms and community rules and acknowledge the privacy notice.'),local('Read policies','policies.html'));
 let b=node('button',a.ready?'Save profile & acceptance':'Complete profile and continue','btn btn-primary');b.type='submit';const profileFeedback=node('p');profileFeedback.setAttribute('role','status');const actions=node('div',undefined,'form-actions');actions.append(b);f.append(name,bio,orcid,accept,profileFeedback,actions);f.onsubmit=async e=>{e.preventDefault();b.disabled=true;const d=formData(f);try{await rpc(C.config.publicLaunch?'save_profile_v31':'save_profile',{p_name:d.name,p_bio:d.bio,p_orcid:d.orcid,p_accept:d.accept==='on',...(C.config.publicLaunch?{p_version:C.policyVersion}:{})});C.status(profileFeedback,'Profile saved. Opening your account…');location.reload();}catch(e){C.status(profileFeedback,e.message,true);}finally{b.disabled=false;}};p.append(f);el.append(p);
 if(!a.ready){el.append(node('p','Complete your profile and accept the current policies.','notice'));return;}
 if(a.profile.role==='admin')el.prepend(local('Admin dashboard →','admin.html','btn btn-secondary'));
 const [subs,apps,notes,bookmarks,ratings,myComments,coordinated,projects]=await Promise.all([
 get(c.from('project_submissions').select('*').eq('user_id',a.user.id).order('created_at',{ascending:false})),get(c.from('partner_applications').select('*').eq('user_id',a.user.id).order('created_at',{ascending:false})),get(c.from('notifications').select('*').order('created_at',{ascending:false})),get(c.from('bookmarks').select('project_id')),get(c.from('ratings').select('project_id,stars').eq('user_id',a.user.id)),get(c.from('comments').select('project_id,body,status').eq('user_id',a.user.id)),rpc('coordinator_projects'),C.projects()]);
 const projectMap=new Map(projects.map(p=>[p.id,p]));
 const section=(name,rows,render)=>{const p=panel(name);if(!rows.length)p.append(node('p','Nothing here yet.','muted'));for(const r of rows)p.append(render(r));el.append(p);return p;};
 const inbox=await rpc('team_actions',{p_id:null,p_action:'list'});
 if(inbox.length)section('Team invitations',inbox,r=>{
   const d=node('article',undefined,'comment');
   d.append(node('strong',r.title+' · Lead · '+r.lead),node('p','Teammate '+r.slot+' · '+r.contribution),node('p',r.confirmed?'Confirmed':'Waiting for confirmation'));
   const respond=(label,action)=>button(label,async()=>{
     if(!confirm(label+' for '+r.title+'?'))return;
     await rpc('team_actions',{p_id:r.id,p_action:action});location.reload();
   });
   if(r.mine&&r.slot===1)d.append(respond('Cancel submission','cancel'));
   if(!r.mine&&!r.confirmed){
     d.append(C.link('Review repository',r.repository),node('p','Accept to publish your profile name ('+a.profile.display_name+') and the contribution above if approved. Declining closes this submission.'),respond('Decline','decline'),respond('Accept credit','accept'));
   }
   return d;
 });
 const mine=await get(c.from('project_authors').select('project_id').eq('user_id',a.user.id).eq('user_id',a.user.id));
 const published=mine.map(row=>projectMap.get(row.project_id)).filter(Boolean);
 if(published.length)section('My published projects',published,r=>local(r.title+' ↗','project.html?id='+encodeURIComponent(r.id),'published-link'));
 section('Project submissions',subs,r=>{const d=node('article',undefined,'comment');d.append(node('strong',r.data.title+' · '+(r.status==='pending'&&r.data.team_pending?'Waiting for teammates':r.status)),node('p',r.review_note||(r.data.team_pending?'Check Team invitations above. Cancel and resubmit to correct an address.':'Awaiting review if pending.')));return d;}).append(local('Submit another project','join.html#submit'));
 section('Partner applications',apps,r=>{const d=node('article',undefined,'comment');d.append(node('strong',r.data.name+' · '+r.status),node('p',r.review_note||''));return d;}).append(local('Apply as partner','partner-apply.html'));
 section('Saved projects',bookmarks,r=>local(projectMap.get(r.project_id)?.title||'Project unavailable','project.html?id='+encodeURIComponent(r.project_id),'btn btn-secondary'));
 section('My ratings',ratings,r=>local((projectMap.get(r.project_id)?.title||'Project')+' · '+r.stars+' ★','project.html?id='+encodeURIComponent(r.project_id),'btn btn-secondary'));
 section('My comments',myComments,r=>{let d=node('div',undefined,'comment');d.append(node('p',r.body+' · '+r.status),local('View project','project.html?id='+encodeURIComponent(r.project_id)));return d;});
 const notifications=section('Notifications',notes,r=>node('p',(r.seen?'':'New · ')+r.message));notifications.id='notifications';notifications.append(button('Mark all as read',async()=>{await rpc('mark_notifications_seen');location.reload();}));
 if(location.hash==='#notifications')notifications.scrollIntoView();
 if(coordinated.length)section('Institution coordinator — linked projects',coordinated,r=>local(r.data.title,'project.html?id='+encodeURIComponent(r.id),'btn btn-secondary'));
 }catch(e){el.textContent=e.message;}
})();
