(() => {
  const config=window.IOT_CIRCLE_CONFIG||{}, configured=Boolean(config.url&&config.key);
  let init;
  const $=s=>document.querySelector(s);
  function node(tag, text, cls){const n=document.createElement(tag); if(text!==undefined)n.textContent=String(text); if(cls)n.className=cls; return n;}
  function safeUrl(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
  function link(label,url,cls='text-link'){const h=safeUrl(url); if(!h)return node('span','Not provided','muted');const a=node('a',label,cls);a.href=h;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function local(label,url,cls='text-link'){let a=node('a',label,cls);a.href=url;return a;}
  function button(label,fn,cls='btn btn-secondary'){let b=node('button',label,cls);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn();}catch(e){alert(e.message||'Action failed.');}finally{b.disabled=false;}});return b;}
  function list(v){return Array.isArray(v)?v.map(String):String(v||'').split(',').map(s=>s.trim()).filter(Boolean);}
  function slug(p){return String(p.title||'project').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
  async function db(){
    if(!configured)return null;
    if(!init)init=(async()=>{const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');return createClient(config.url,config.key);})();
    return init;
  }
  async function get(q){const {data,error}=await q;if(error)throw Error(error.message);return data;}
  async function rpc(name,args={}){const c=await db();if(!c)throw Error('Community services are not configured.');return get(c.rpc(name,args));}
  async function session(){const c=await db();if(!c)return null;return (await get(c.auth.getSession())).session;}
  async function account(){const c=await db();const s=await session();if(!s)return null;const p=await get(c.from('profiles').select('*').eq('id',s.user.id).maybeSingle());const accepted=await get(c.from('policy_acceptances').select('policy_version').eq('user_id',s.user.id).eq('policy_version','2026-12-19-v3').maybeSingle());return {user:s.user,profile:p,ready:!!p&&!p.suspended&&!!accepted};}
  function requireNotice(parent,a){if(a?.ready)return true;parent.append(node('p',configured?'Sign in and complete your profile to participate.':'Community accounts are not connected yet. Project browsing remains available.','notice'));if(configured)parent.append(local('Sign in / complete profile','account.html','btn btn-primary'));return false;}
  async function projects(){
    if(configured){const c=await db();const [rows,stats]=await Promise.all([get(c.from('projects').select('id,data,institution_id,example,published_at,legacy_id').eq('published',true).order('published_at',{ascending:false})),rpc('project_stats')]);const map=new Map(stats.map(x=>[x.project_id,x]));return rows.map(r=>({...r.data,id:r.id,example:r.example,institution_id:r.institution_id,published_at:r.published_at,stats:map.get(r.id)||{}}));}
    let r=await fetch('data/projects.json');if(!r.ok)throw Error('Directory unavailable.');return (await r.json()).map(p=>({...p,id:p.legacy_id||slug(p),stats:{}}));
  }
  function card(p){const a=node('article',undefined,'project-card');const top=node('div',undefined,'project-top');top.append(node('span',p.country||'','project-country'),node('span',p.year||'','project-year'));a.append(top);
    if(p.example)a.append(node('span','Example / test entry','tag example-tag'));
    const h=node('h3');h.append(local(p.title,'project.html?id='+encodeURIComponent(p.id),'project-title'));a.append(h,node('div',[p.student,p.university].filter(Boolean).join(' · '),'project-owner'),node('p',p.description||'','project-desc'));
    const tags=node('div',undefined,'tag-row');list(p.topics).forEach(t=>tags.append(node('span',t,'tag')));a.append(tags);
    const count=Number(p.stats?.rating_count||0);a.append(node('div',count?'★ '+p.stats.average+' · '+count+' ratings':'Not rated yet','rating-summary'));
    const links=node('div',undefined,'project-actions');links.append(local('View project','project.html?id='+encodeURIComponent(p.id)));if(safeUrl(p.repository))links.append(link('Repository ↗',p.repository));a.append(links);return a;
  }
  function status(el,message,error=false){el.textContent=message;el.className=error?'notice error':'notice';}
  function formData(form){return Object.fromEntries(new FormData(form));}
  async function submitForm(form,rpcName){form.querySelectorAll('input[type=url]').forEach(i=>i.pattern='https://[^\\s]+');const feedback=node('p','', 'notice');feedback.setAttribute('role','status');form.prepend(feedback);if(config.readOnly||(config.preview&&!config.testAuth)){form.addEventListener('submit',e=>e.preventDefault());status(feedback,'Submissions are not open yet. Please do not enter personal information.');return;}if(!configured){status(feedback,'Submissions use the existing Netlify review process until accounts are connected.');return;}
    let a;const submit=form.querySelector('[type=submit]');submit.disabled=true;const ready=account().then(x=>{a=x;return x;}).catch(e=>{status(feedback,e.message,true);return null;});
    ready.then(()=>{if(a?.ready){status(feedback,config.testAuth?'Invited-account test: use fictional names and example.com links only. Start the project or institution name with TEST. Your submission stays in staging.':'Signed in. Your submission will appear in your account for review.');if(config.testAuth)form.querySelector('[data-preview-fields]').disabled=false;}else {status(feedback,'Please sign in and complete your profile before submitting.');feedback.append(document.createTextNode(' '),local('Open account','account.html'));}submit.disabled=false;});
    form.addEventListener('submit',async e=>{e.preventDefault();const submit=form.querySelector('[type=submit]');submit.disabled=true;try{await ready;if(!a?.ready)throw Error('Sign in and complete your profile first.');const data=formData(form);if(data['bot-field'])throw Error('Submission blocked.');delete data['bot-field'];delete data['form-name'];if(config.testAuth){const name=data.title||data.name||'';if(!/^TEST\b/i.test(name))throw Error('Begin the project or institution name with TEST.');if(!/@example\.(com|org|net)$/i.test(data.email||''))throw Error('Use a fictional contact address at example.com, example.org or example.net.');for(const input of form.querySelectorAll('input[type=url]')){if(input.value&&!/^example\.(com|org|net)$/i.test(new URL(input.value).hostname))throw Error('Use fictional example.com, example.org or example.net resource URLs.');}}await rpc(rpcName,{p_data:data});form.reset();status(feedback,'Submitted for review. Check your account for status.');feedback.scrollIntoView({block:'center'});}catch(e){status(feedback,e.message,true);feedback.scrollIntoView({block:'center'});}finally{submit.disabled=false;}});
  }
  window.Circle={config,configured,$,node,link,local,button,list,safeUrl,db,get,rpc,session,account,requireNotice,projects,card,status,formData,submitForm};
})();
