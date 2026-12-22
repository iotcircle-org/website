import {writeFileSync,readFileSync,mkdirSync,cpSync,readdirSync,rmSync,existsSync} from 'node:fs';
const preview=process.env.CONTEXT==='deploy-preview';
const production=process.env.CONTEXT==='production';
// Production activation is explicit and bound to the existing IoT Circle main branch.
const liveContext=production&&process.env.BRANCH==='main'&&process.env.SITE_ID==='fee53edd-ec1a-4253-902b-9d48a3065219';
const publicLaunch=liveContext&&process.env.IOTCIRCLE_PUBLIC_LAUNCH==='true';
const liveUrl=liveContext?(process.env.IOTCIRCLE_LIVE_TEST_SUPABASE_URL||''):'';
const liveKey=liveContext?(process.env.IOTCIRCLE_LIVE_TEST_SUPABASE_PUBLISHABLE_KEY||''):'';
if(Boolean(liveUrl)!==Boolean(liveKey))throw Error('Provide both live backend settings or neither.');
if(publicLaunch&&!liveUrl)throw Error('Public launch requires the authorized live backend.');
const testAuth=!!liveUrl&&!publicLaunch,liveTest=testAuth;
const stagingUrl='https://bjdjovbnzrmmuacodbrp.supabase.co';
if(liveUrl&&liveUrl!==stagingUrl)throw Error('Use the authorized IoT Circle project.');
const url=liveUrl,key=liveKey;
if(url&&(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)))throw Error('Use only a Supabase publishable key.');
const contact=publicLaunch?'dksah.iitd@gmail.com':'',controller=publicLaunch?'IoT Circle, operated independently by Dinesh Kumar Sah':'';
const policyVersion=publicLaunch?'2026-12-22-v3.1':'2026-12-19-v3';
const readOnly=!url;
// Publish only reviewed static files; archive is deliberately read-only.
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const f of readdirSync('.'))if(f.endsWith('.html'))cpSync(f,'dist/'+f);
for(const d of ['assets','data'])cpSync(d,'dist/'+d,{recursive:true});
if(existsSync('archive'))cpSync('archive','dist/archive',{recursive:true});
if(preview||testAuth||readOnly){
  const banner=testAuth?(liveTest?'IoT Circle V3 • Invite-only testing — fictional data only. No real student or institution submissions.':'V3 invited-account test — fictional test data only. Do not enter real student or institution information.'):(preview?'V3 review preview — example projects only. Sign-in and submissions are disabled.':'IoT Circle V3 — browse the new website. Account registration and submissions are not open yet.');
  for(const f of readdirSync('dist').filter(f=>f.endsWith('.html'))){
    const path='dist/'+f;
    let html=readFileSync(path,'utf8').replace('<body>',`<body><aside style="background:#fff4c2;color:#583900;text-align:center;padding:10px;font-weight:600" role="status">${banner}</aside>`);
    writeFileSync(path,html);
  }
}
// All deployed submissions must use the authenticated RPC, not legacy Netlify Forms.
for(const f of ['join.html','partner-apply.html']){
  const path='dist/'+f;
  let html=readFileSync(path,'utf8').replace(/<form\b[^>]*>/g,tag=>tag.replace(/\s+(?:data-netlify|netlify-honeypot|method|action)="[^"]*"/g,'')+'<fieldset data-preview-fields disabled style="border:0;padding:0;margin:0;min-width:0">').replace(/<\/form>/g,'</fieldset></form>');
  if(publicLaunch) html=html.replaceAll('2026-12-19-v3',policyVersion);
  writeFileSync(path,html);
}
if(publicLaunch){
  const path='dist/policies.html';
  writeFileSync(path,readFileSync(path,'utf8').replaceAll('2026-12-19-v3',policyVersion).replace(/<p id="policy-status">.*?<\/p>/s,'<p id="policy-status">Policy version '+policyVersion+'.</p>'));
}
// Do not index fictional records or historical duplicates.
writeFileSync('dist/_headers',(preview||testAuth||readOnly?'/*\n  X-Robots-Tag: noindex, nofollow\n':'')+'/archive/*\n  X-Robots-Tag: noindex, nofollow\n');
writeFileSync('dist/assets/js/config.js','window.IOT_CIRCLE_CONFIG = '+JSON.stringify({url,key,contact,controller,preview,testAuth,liveTest,readOnly,publicLaunch,policyVersion,github:!preview&&!testAuth&&process.env.AUTH_GITHUB==='true',google:!preview&&!testAuth&&process.env.AUTH_GOOGLE==='true'})+';\n');
