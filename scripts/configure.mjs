import {writeFileSync,readFileSync,mkdirSync,cpSync,readdirSync,rmSync} from 'node:fs';
const preview=process.env.CONTEXT==='deploy-preview';
// Only the specific invited-account review preview may connect to staging.
const testPreview=preview&&process.env.REVIEW_ID==='1'&&process.env.DEPLOY_PRIME_URL==='https://deploy-preview-1--iotcircle.netlify.app';
const testUrl=testPreview?(process.env.IOTCIRCLE_TEST_SUPABASE_URL||''):'',testKey=testPreview?(process.env.IOTCIRCLE_TEST_SUPABASE_PUBLISHABLE_KEY||''):'';
if(Boolean(testUrl)!==Boolean(testKey))throw Error('Provide both test backend settings or neither.');
const testAuth=!!testUrl;
if(testAuth&&testUrl!=='https://bjdjovbnzrmmuacodbrp.supabase.co')throw Error('Use the dedicated IoT Circle staging project for the invited-account preview.');
const url=preview?testUrl:process.env.SUPABASE_URL||'', key=preview?testKey:process.env.SUPABASE_PUBLISHABLE_KEY||'';
if(Boolean(url)!==Boolean(key)) throw Error('Provide both Supabase URL and publishable key.');
if(url && (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))) throw Error('Use a Supabase project URL and publishable key (not a secret or service-role key).');
const contact=preview?'':process.env.IOTCIRCLE_CONTACT_EMAIL||'', controller=preview?'':process.env.IOTCIRCLE_CONTROLLER||'';
if(url && !testAuth && (process.env.IOTCIRCLE_POLICY_APPROVED!=='true'||!/^[-a-zA-Z0-9._+]+@[-a-zA-Z0-9.]+\.[a-zA-Z]{2,}$/.test(contact)||!controller.trim()))throw Error('Production backend requires reviewed policies, controller and support email.');
// Only publish pages and static public assets, not SQL, tests or approval tools.
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const f of readdirSync('.'))if(f.endsWith('.html'))cpSync(f,'dist/'+f);
for(const d of ['assets','data'])cpSync(d,'dist/'+d,{recursive:true});
if(preview){
  for(const f of readdirSync('dist').filter(f=>f.endsWith('.html'))){
    const path='dist/'+f;
    let html=readFileSync(path,'utf8').replace('<body>',`<body><aside style="background:#fff4c2;color:#583900;text-align:center;padding:10px;font-weight:600" role="status">${testAuth?'V3 invited-account test — fictional test data only. Do not enter real student or institution information.':'V3 review preview — example projects only. Sign-in and submissions are disabled.'}</aside>`);
    if(f==='join.html'||f==='partner-apply.html')html=html.replace(/<form\b[^>]*>/g,tag=>tag.replace(/\s+(?:data-netlify|netlify-honeypot|method|action)="[^"]*"/g,'')+'<fieldset data-preview-fields disabled style="border:0;padding:0;margin:0;min-width:0">').replace(/<\/form>/g,'</fieldset></form>');
    writeFileSync(path,html);
  }
  writeFileSync('dist/_headers','/*\n  X-Robots-Tag: noindex, nofollow\n');
}
writeFileSync('dist/assets/js/config.js','window.IOT_CIRCLE_CONFIG = '+JSON.stringify({url,key,contact,controller,preview,testAuth,github:!preview&&process.env.AUTH_GITHUB==='true',google:!preview&&process.env.AUTH_GOOGLE==='true'})+';\n');
