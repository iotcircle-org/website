const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs');
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']});
 try{
 const page=await browser.newPage(),errors=[];
 page.setDefaultTimeout(3500);
 page.on('pageerror',err=>{errors.push(err.message);console.error(err.message)});
 page.on('dialog',d=>d.accept());
 const base=process.env.SITE_URL||'http://127.0.0.1:8765/';
 const go=path=>page.goto(base+path);
 await page.route('**/*',r=>{
  const u=r.request().url();
  if(u.endsWith('/config.js'))return r.fulfill({contentType:'application/javascript',body:"window.IOT_CIRCLE_CONFIG={url:'https://mock.supabase.co',key:'mock',publicLaunch:true,policyVersion:'2026-12-22-v3.1'}"});
  if(u.startsWith('https://cdn.jsdelivr.net/'))return r.fulfill({contentType:'application/javascript',headers:{'Access-Control-Allow-Origin':'*'},body:`
  export const createClient=()=>{
   const admin=location.search.includes('admin'),who='m';
   const tables={profiles:[{id:who,display_name:'Student Test',role:admin?'admin':'member'}],policy_acceptances:[{user_id:who,policy_version:'2026-12-22-v3.1'}],
    notifications:[{id:5,user_id:who,message:'Test notice',seen:false}],
    projects:['p1','p2','p3'].map(id=>({id,data:{title:id,student:'Example',country:'Finland',year:'2026',demo:'https://example.org/video',live_demo:'https://example.org/live'},published:true,example:false})),
    project_authors:['p1','p2','p3'].map(project_id=>({project_id,user_id:project_id==='p3'?'other':who})),
    institutions:[{name:'Test university',country:'Finland',published:true}],
    comments:[{id:'one',project_id:'p1',user_id:who,status:'approved',body:'Public comment',created_at:new Date().toISOString()}]};
   return {auth:{getSession:async()=>({data:{session:{user:{id:who,email:'student@example.org'}}}})},
   from(k){let rows=tables[k]||[],one=false;return {select(){return this},eq(k,v){rows=rows.filter(r=>r[k]===v);return this},order(){return this},maybeSingle(){one=true;return this},then(fn){fn({data:one?rows[0]||null:rows,count:rows.length})}}},
   rpc:async(name,args)=>{window.lastRpc={name,args};return {data:name==='public_comments'?tables.comments:['can_manage_admins','manage_directory'].includes(name)?false:[]}}};
  }`});
  return u.startsWith(base)?r.continue():r.abort();
 });
 const loc=s=>page.locator(s);
 const json={title:'Greenhouse',student:'Student',country:'Finland',university:'Oulu',year:2026,summary:'Sensors',degree:'Master',project_type:'Course project',domain:'Energy',topics:['IoT','MQTT'],hardware:['ESP32'],software:['C'],repository:'https://example.org/code',project_url:'https://example.org/page',video:'https://example.org/video',video_seconds:122,demo:'https://example.org/live',bio:'I study sensors.',teammates:[{name:'Alex',contribution:'Testing'}],lead_contribution:'Design',email:'secret@example.org',rights:'yes',software_license:'MIT',documentation_license:'CC-BY-4.0',hardware_license:'Not applicable',license_url:'https://example.org/license'};
 const upload=d=>loc('#json-file').setInputFiles({name:'project.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 await go('join.html');
 await page.waitForSelector('fieldset:enabled');
 await upload({...json,video:'javascript:alert(1)'});
 await page.getByText('Use a public HTTPS link',{exact:false}).waitFor();
 await upload(json);await page.getByText('Imported.',{exact:false}).waitFor();
 assert.equal(await loc('[name=email]').inputValue(),'');
 assert.equal(await loc('[name=rights]').isChecked(),false);
 await loc('[name=email]').fill('lead@example.org');
 await loc('#team-rows input[type=email]').fill('second@example.org');
 const [file]=await Promise.all([page.waitForEvent('download'),loc('#export-project').click()]);
 const out=JSON.parse(fs.readFileSync(await file.path()));
 assert(!JSON.stringify(out).includes('@'));assert.deepEqual(out.teammates,json.teammates);
 for(const k of ['demo','video','bio','year','summary','topics'])assert.deepEqual(out[k],json[k]);
 if(process.env.EXPORT_TEST_FILE)await file.saveAs(process.env.EXPORT_TEST_FILE);
 for(const box of await loc('input[type=checkbox]:enabled').all())if(await box.isVisible())await box.check();
 await loc('[type=submit]').click();
 const payload=await page.evaluate(()=>window.lastRpc?.args.p_data);
 assert.equal(payload?.teammates?.[0]?.email,'second@example.org');
 assert.equal(payload.demo,json.video);assert.equal(payload.live_demo,json.demo);
 await go('account.html#notifications');await loc('.published-link').first().waitFor();
 assert.equal(await loc('.published-link').count(),2);assert.equal(await loc('.admin-link').count(),0);
 assert.equal(await loc('.notification-link').textContent(),'🔔 1');
 await go('admin.html');await page.getByText('administrator access has not been granted',{exact:false}).waitFor();
 await go('admin.html?admin');await page.getByText('Enable automatic approval').waitFor();
 await page.getByText('Test university · Active').click();await page.getByText('Save partner').waitFor();
 await go('project.html?id=p1');await loc('article.comment').getByText('Edit',{exact:true}).waitFor();
 assert.equal(await loc('article.comment').getByText('Delete').count(),1);
 for(const width of [360,390,1280]){
  await page.setViewportSize({width,height:820});
  for(const path of ['index.html','projects.html','join.html','account.html?admin','admin.html?admin','project.html?id=p1','template.html','partners.html']){
   await go(path);await loc('.member-link').waitFor({state:'attached'});
   if(path==='projects.html'){await loc('.advanced summary').click();await loc('[data-filter=degree]').waitFor();}
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   assert(overflow<=1,path+' overflow '+overflow+' at '+width);
  }
 }
 assert.deepEqual(errors,[]);console.log('PASS: mocked member and admin, group JSON round trip, private fields, RPC payload, links, roles, notifications, inline controls, filters and 24 layouts.');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exit(1)});
