(() => {
  const config=window.IOT_CIRCLE_CONFIG||{}, configured=Boolean(config.url&&config.key);
  let init;
  const policyVersion=config.policyVersion||'2026-12-19-v3';
  const coverBucket='iotcircle-project-covers',coverPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$/;
  const $=s=>document.querySelector(s);
  function node(tag, text, cls){const n=document.createElement(tag); if(text!==undefined)n.textContent=String(text); if(cls)n.className=cls; return n;}
  function safeUrl(raw){try{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password?u.href:null;}catch{return null;}}
  function link(label,url,cls='text-link'){const h=safeUrl(url); if(!h)return node('span','Not provided','muted');const a=node('a',label,cls);a.href=h;a.target='_blank';a.rel='noopener noreferrer';return a;}
  function local(label,url,cls='text-link'){let a=node('a',label,cls);a.href=url;return a;}
  function button(label,fn,cls='btn btn-secondary'){let b=node('button',label,cls);b.type='button';b.addEventListener('click',async()=>{b.disabled=true;try{await fn();}catch(e){alert(e.message||'Action failed.');}finally{b.disabled=false;}});return b;}
  function list(v){return Array.isArray(v)?v.map(String):String(v||'').split(',').map(s=>s.trim()).filter(Boolean);}
  // ISO 3166-1 alpha-2 list; one canonical English label per country/territory.
  const countryCodes='AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW'.split(' ');
  const regionNames=new Intl.DisplayNames(['en'],{type:'region'});
  const countryByName=new Map(), countryNames=countryCodes.map(code=>{const name=regionNames.of(code);countryByName.set(name.toLowerCase(),name);return name;}).sort((a,b)=>a.localeCompare(b,'en'));
  const countryKey=value=>String(value??'').trim().replace(/\s+/g,' ').toLowerCase();
  // Common historical or abbreviated names are mapped to the same selection.
  for(const [alias,code] of Object.entries({'usa':'US','united states of america':'US','uk':'GB','great britain':'GB','czech republic':'CZ','republic of korea':'KR','russian federation':'RU','viet nam':'VN','turkey':'TR','türkiye':'TR','uae':'AE'}))countryByName.set(alias,regionNames.of(code));
  function selectedCountry(value){return countryByName.get(countryKey(value))||'';}
  function normalizeCountry(value){return selectedCountry(value)||String(value??'').trim().replace(/\s+/g,' ');}
  function setupCountryPicker(form){
    const field=form.querySelector('input[name=country]');if(!field||!field.list)return;
    for(const name of countryNames){const option=node('option');option.value=name;field.list.append(option);}
    const validate=()=>{const name=selectedCountry(field.value);field.setCustomValidity(!field.value.trim()||name?'':'Select a country from the list.');return name;};
    const commit=()=>{const name=validate();if(name)field.value=name;};
    field.addEventListener('input',validate);field.addEventListener('change',commit);field.addEventListener('blur',commit);
    form.addEventListener('submit',e=>{commit();if(!field.checkValidity()){e.preventDefault();field.reportValidity();}});
  }
  function slug(p){return String(p.title||'project').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');}
  async function db(){
    if(!configured)return null;
    if(!init)init=(async()=>{const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');return createClient(config.url,config.key);})();
    return init;
  }
  async function get(q){const {data,error}=await q;if(error)throw Error(error.message);return data;}
  async function rpc(name,args={}){const c=await db();if(!c)throw Error('Community services are not configured.');return get(c.rpc(name,args));}
  async function session(){const c=await db();if(!c)return null;return (await get(c.auth.getSession())).session;}
  async function account(){const c=await db();const s=await session();if(!s)return null;const p=await get(c.from('profiles').select('*').eq('id',s.user.id).maybeSingle());const accepted=await get(c.from('policy_acceptances').select('policy_version').eq('user_id',s.user.id).eq('policy_version',policyVersion).maybeSingle());return {user:s.user,profile:p,ready:!!p&&!p.suspended&&!!accepted};}
  function requireNotice(parent,a){if(a?.ready)return true;parent.append(node('p',configured?'Sign in and complete your profile to participate.':'Community accounts are not connected yet. Project browsing remains available.','notice'));if(configured)parent.append(local('Sign in / complete profile','account.html','btn btn-primary'));return false;}
  async function projects(){
    if(configured){const c=await db();const [rows,stats]=await Promise.all([get(c.from('projects').select('id,data,institution_id,example,published_at,legacy_id').eq('published',true).order('published_at',{ascending:false})),rpc('project_stats')]);const map=new Map(stats.map(x=>[x.project_id,x]));return rows.map(r=>({...r.data,country:normalizeCountry(r.data.country),id:r.id,example:r.example,institution_id:r.institution_id,published_at:r.published_at,stats:map.get(r.id)||{}}));}
    let r=await fetch('data/projects.json');if(!r.ok)throw Error('Directory unavailable.');return (await r.json()).map(p=>({...p,country:normalizeCountry(p.country),id:p.legacy_id||slug(p),stats:{}}));
  }
  // Illustrative category covers, never claimed to be photographs of the project.
  const themes={
    agriculture:{key:'agriculture',label:'Smart agriculture',symbol:'❋'},
    health:{key:'health',label:'Healthcare',symbol:'+'},
    industrial:{key:'industrial',label:'Industrial IoT',symbol:'⚙'},
    cities:{key:'cities',label:'Smart cities',symbol:'▥'},
    environment:{key:'environment',label:'Environment',symbol:'≈'},
    energy:{key:'energy',label:'Energy',symbol:'ϟ'},
    ai:{key:'ai',label:'Edge AI',symbol:'✧'},
    networks:{key:'networks',label:'Networks',symbol:'⌘'},
    systems:{key:'systems',label:'IoT & systems',symbol:'▦'}
  };
  function projectTheme(p){
    const domain=String(p.domain||'').trim().toLowerCase();
    const explicit=Object.values(themes).find(t=>t.label.toLowerCase()===domain);
    if(explicit)return explicit;
    const topic=[p.title,...list(p.topics),...list(p.hardware),...list(p.software)].filter(Boolean).join(' ').toLowerCase();
    if(/agricultur|grain|farming|irrigation|crop|soil/.test(topic))return themes.agriculture;
    if(/health|medical|patient|wearable|biomedical/.test(topic))return themes.health;
    if(/weather|environment|air quality|pollution|climate/.test(topic))return themes.environment;
    if(/smart cit|traffic|smart parking|urban/.test(topic))return themes.cities;
    if(/solar|energy|power grid|battery management/.test(topic))return themes.energy;
    if(/industrial|factory|manufactur|iiot|robotics/.test(topic))return themes.industrial;
    if(/edge ai|tinyml|computer vision|machine learning|deep learning|neural|artificial intelligence/.test(topic))return themes.ai;
    if(/lorawan|5g|6g|wireless|network|routing|bluetooth/.test(topic))return themes.networks;
    return themes.systems;
  }
  function projectCover(p){
    const theme=projectTheme(p), cover=node('div',undefined,'project-cover theme-'+theme.key);
    const art=node('div',undefined,'cover-art');art.setAttribute('aria-hidden','true');
    art.append(node('span',undefined,'cover-ring ring-outer'),node('span',undefined,'cover-ring ring-inner'),node('span',theme.symbol,'cover-symbol'));
    const nodes=node('div',undefined,'cover-nodes');for(let i=0;i<4;i++)nodes.append(node('i'));art.append(nodes);
    cover.append(art,node('span',theme.label,'cover-label'));
    if(config.publicLaunch&&coverPattern.test(p.cover_path||'')){
      const img=node('img',undefined,'project-cover-photo');img.alt='Project photograph';img.loading='eager';img.referrerPolicy='no-referrer';img.hidden=true;
      cover.prepend(img);coverUrl(p.cover_path).then(url=>{if(!url)return;img.onload=()=>{img.hidden=false;art.hidden=true;cover.classList.add('has-photo');};img.src=url;}).catch(()=>{});
    }
    return cover;
  }
  function card(p){
    const a=node('article',undefined,'project-card project-tile'),body=node('div',undefined,'project-tile-body');
    const href='project.html?id='+encodeURIComponent(p.id),top=node('div',undefined,'project-top');
    a.append(projectCover(p));top.append(node('span',normalizeCountry(p.country),'project-country'),node('span',p.year||'','project-year'));body.append(top);
    if(p.example||config.testAuth)body.append(node('span',p.example?'Example / test entry':'Test project','tag example-tag tile-status'));
    const h=node('h3');h.append(local(p.title,href,'project-title'));body.append(h,node('div',[p.student,p.university].filter(Boolean).join(' · '),'project-owner'),node('p',p.description||'','project-desc'));
    const tags=node('div',undefined,'tag-row'),topics=list(p.topics);topics.slice(0,4).forEach(t=>tags.append(node('span',t,'tag')));if(topics.length>4)tags.append(node('span','+'+(topics.length-4)+' more','tag'));
    if(topics.length)body.append(tags);
    const count=Number(p.stats?.rating_count||0);body.append(node('div',count?'★ '+p.stats.average+' / 5 · '+count+(count===1?' rating':' ratings'):'Not rated yet','rating-summary'));
    const actions=node('div',undefined,'project-actions tile-actions');
    actions.append(local('Project details',href,'btn btn-secondary tile-detail'));
    if(safeUrl(p.project_url))actions.append(link('Documentation ↗',p.project_url,'btn btn-primary tile-docs'));
    const resources=node('div',undefined,'tile-resources');
    if(safeUrl(p.repository)&&safeUrl(p.repository)!==safeUrl(p.project_url))resources.append(link('Repository ↗',p.repository));
    if(safeUrl(p.demo))resources.append(link('Demo video ↗',p.demo));
    body.append(actions);if(resources.children.length)body.append(resources);
    a.append(body);return a;
  }
  function status(el,message,error=false){el.textContent=message;el.className=error?'notice error':'notice';}
  function formData(form){return Object.fromEntries(new FormData(form));}
  async function coverUrl(path){
    if(!coverPattern.test(path||'')||!configured)return null;
    const c=await db(),data=await get(c.storage.from(coverBucket).createSignedUrl(path,600));
    const url=safeUrl(data?.signedUrl);if(!url||new URL(url).origin!==new URL(config.url).origin)return null;
    return url;
  }
  async function prepareCover(file){
    if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>2097152)throw Error('Choose a JPG, PNG or WebP image up to 2 MB.');
    let image;
    try{image=await createImageBitmap(file);if(image.width*image.height>40000000)throw Error('Image dimensions are too large.');
      const scale=Math.min(1,1280/Math.max(image.width,image.height)),canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#101827';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.84));if(!blob||blob.type!=='image/jpeg'||blob.size>2097152)throw Error('Image could not be converted.');return blob;
    }finally{image?.close();}
  }
  async function submitForm(form,rpcName){
    setupCountryPicker(form);form.querySelectorAll('input[type=url]').forEach(i=>i.pattern='https://[^\\s]+');
    const feedback=node('p','', 'notice');feedback.setAttribute('role','status');form.prepend(feedback);
    if(config.readOnly||(config.preview&&!config.testAuth)){form.addEventListener('submit',e=>e.preventDefault());status(feedback,'Submissions are not open yet. Please do not enter personal information.');return;}
    if(!configured){status(feedback,'Submissions use the existing Netlify review process until accounts are connected.');return;}
    const fieldset=form.querySelector('[data-preview-fields]'),coverControls=form.querySelector('[data-cover-upload]'),file=coverControls?.querySelector('input[type=file]'),rights=coverControls?.querySelector('[name=cover_rights]'),preview=coverControls?.querySelector('img');
    let previewUrl;const clearPreview=()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;if(preview){preview.hidden=true;preview.removeAttribute('src');}};
    if(config.publicLaunch&&file){coverControls.hidden=false;file.disabled=false;rights.disabled=false;file.addEventListener('change',()=>{clearPreview();rights.checked=false;rights.required=!!file.files[0];file.setCustomValidity('');const f=file.files[0];if(!f)return;if(!['image/jpeg','image/png','image/webp'].includes(f.type)||f.size>2097152||f.size===0){file.setCustomValidity('Choose a JPG, PNG or WebP image up to 2 MB.');file.reportValidity();return;}previewUrl=URL.createObjectURL(f);preview.src=previewUrl;preview.hidden=false;});}
    let a;const submit=form.querySelector('[type=submit]');submit.disabled=true;
    const ready=account().then(x=>{a=x;return x;}).catch(e=>{status(feedback,e.message,true);return null;});
    ready.then(()=>{if(a?.ready){status(feedback,config.testAuth?'Invited-account test: use fictional names and example.com links only. Start the project or institution name with TEST. Your submission stays in staging.':'Signed in. Your submission will appear in your account for review.');if(fieldset)fieldset.disabled=false;submit.disabled=false;}else {status(feedback,'Please sign in and complete your profile before submitting.');feedback.append(document.createTextNode(' '),local('Open account','account.html'));}});
    let busy=false;
    form.addEventListener('submit',async e=>{e.preventDefault();if(busy)return;busy=true;submit.disabled=true;let uploaded=null,client=null;
      try{await ready;if(!a?.ready)throw Error('Sign in and complete your profile first.');const data=formData(form);const photo=data.cover_file;delete data.cover_file;data.country=selectedCountry(data.country);if(!data.country)throw Error('Select a country from the list.');if(data['bot-field'])throw Error('Submission blocked.');delete data['bot-field'];delete data['form-name'];data.policy_version=policyVersion;
        if(config.testAuth){const name=data.title||data.name||'';if(!/^TEST\b/i.test(name))throw Error('Begin the project or institution name with TEST.');if(!/@example\.(com|org|net)$/i.test(data.email||''))throw Error('Use a fictional contact address at example.com, example.org or example.net.');for(const input of form.querySelectorAll('input[type=url]'))if(input.value&&!/^example\.(com|org|net)$/i.test(new URL(input.value).hostname))throw Error('Use fictional example.com, example.org or example.net resource URLs.');}
        if(config.publicLaunch&&photo?.size){if(data.cover_rights!=='yes')throw Error('Confirm permission to publish the photo.');const blob=await prepareCover(photo);client=await db();uploaded=crypto.randomUUID()+'.jpg';await get(client.storage.from(coverBucket).upload(uploaded,blob,{contentType:'image/jpeg',upsert:false,cacheControl:'60'}));data.cover_path=uploaded;}
        await rpc(rpcName,{p_data:data});uploaded=null;form.reset();clearPreview();if(rights)rights.required=false;status(feedback,'Submitted for review. Check your account for status.');feedback.scrollIntoView({block:'center'});
      }catch(e){if(uploaded&&client)try{await client.storage.from(coverBucket).remove([uploaded]);}catch{}status(feedback,e.message,true);feedback.scrollIntoView({block:'center'});}finally{busy=false;submit.disabled=!a?.ready;}
    });
  }
  window.Circle={config,configured,$,node,link,local,button,list,safeUrl,db,get,rpc,session,account,requireNotice,projects,card,projectTheme,projectCover,coverUrl,prepareCover,policyVersion,status,formData,submitForm,normalizeCountry,selectedCountry};
})();
