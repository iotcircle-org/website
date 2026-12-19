import {writeFileSync,readFileSync,mkdirSync,cpSync,readdirSync,rmSync,existsSync} from 'node:fs';
const preview=process.env.CONTEXT==='deploy-preview';
const production=process.env.CONTEXT==='production';
const testPreview=preview&&process.env.REVIEW_ID==='1'&&process.env.DEPLOY_PRIME_URL==='https://deploy-preview-1--iotcircle.netlify.app';
// Explicitly separate invited fictional live testing from real production accounts.
// This config is available only in the actual IoT Circle main branch production build.
const liveTestContext=production&&process.env.BRANCH==='main'&&process.env.SITE_ID==='fee53edd-ec1a-4253-902b-9d48a3065219';
const testUrl=testPreview?(process.env.IOTCIRCLE_TEST_SUPABASE_URL||''):liveTestContext?(process.env.IOTCIRCLE_LIVE_TEST_SUPABASE_URL||''):'',testKey=testPreview?(process.env.IOTCIRCLE_TEST_SUPABASE_PUBLISHABLE_KEY||''):liveTestContext?(process.env.IOTCIRCLE_LIVE_TEST_SUPABASE_PUBLISHABLE_KEY||''):'';
if(Boolean(testUrl)!==Boolean(testKey))throw Error('Provide both test backend settings or neither.');
const testAuth=!!testUrl,liveTest=liveTestContext&&testAuth;
const stagingUrl='https://bjdjovbnzrmmuacodbrp.supabase.co';
if(testAuth&&testUrl!==stagingUrl)throw Error('Use the dedicated IoT Circle staging project for invited testing.');
const url=testAuth?testUrl:preview?'':process.env.SUPABASE_URL||'',key=testAuth?testKey:preview?'':process.env.SUPABASE_PUBLISHABLE_KEY||'';
if(Boolean(url)!==Boolean(key))throw Error('Provide both Supabase URL and publishable key.');
if(url&&(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key)))throw Error('Use a Supabase project URL and publishable key (not a secret or service-role key).');
if(url===stagingUrl&&!testAuth)throw Error('Staging cannot be used for production registrations.');
const contact=preview||testAuth?'':process.env.IOTCIRCLE_CONTACT_EMAIL||'',controller=preview||testAuth?'':process.env.IOTCIRCLE_CONTROLLER||'';
if(url&&!testAuth&&(process.env.IOTCIRCLE_POLICY_APPROVED!=='true'||!/^[-a-zA-Z0-9._+]+@[-a-zA-Z0-9.]+\.[a-zA-Z]{2,}$/.test(contact)||!controller.trim()))throw Error('Production backend requires reviewed policies, controller and support email.');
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
    if(f==='join.html'||f==='partner-apply.html')html=html.replace(/<form\b[^>]*>/g,tag=>tag.replace(/\s+(?:data-netlify|netlify-honeypot|method|action)="[^"]*"/g,'')+'<fieldset data-preview-fields disabled style="border:0;padding:0;margin:0;min-width:0">').replace(/<\/form>/g,'</fieldset></form>');
    writeFileSync(path,html);
  }
}
// Do not index fictional records or historical duplicates.
writeFileSync('dist/_headers',(preview||testAuth?'/*\n  X-Robots-Tag: noindex, nofollow\n':'')+'/archive/*\n  X-Robots-Tag: noindex, nofollow\n');
writeFileSync('dist/assets/js/config.js','window.IOT_CIRCLE_CONFIG = '+JSON.stringify({url,key,contact,controller,preview,testAuth,liveTest,readOnly,github:!preview&&!testAuth&&process.env.AUTH_GITHUB==='true',google:!preview&&!testAuth&&process.env.AUTH_GOOGLE==='true'})+';\n');
