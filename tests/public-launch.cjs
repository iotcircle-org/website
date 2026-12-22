const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),{spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..'),script='scripts/configure.mjs';
function build(context,flag){const r=spawnSync(process.execPath,[script],{cwd:root,env:{...process.env,CONTEXT:context,BRANCH:'main',SITE_ID:'fee53edd-ec1a-4253-902b-9d48a3065219',IOTCIRCLE_LIVE_TEST_SUPABASE_URL:'https://bjdjovbnzrmmuacodbrp.supabase.co',IOTCIRCLE_LIVE_TEST_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_FAKE_TEST_ONLY',IOTCIRCLE_PUBLIC_LAUNCH:flag}});assert.equal(r.status,0,r.stderr.toString());const sandbox={window:{}};vm.runInNewContext(fs.readFileSync(path.join(root,'dist/assets/js/config.js'),'utf8'),sandbox);return {config:sandbox.window.IOT_CIRCLE_CONFIG,form:fs.readFileSync(path.join(root,'dist/join.html'),'utf8'),home:fs.readFileSync(path.join(root,'dist/index.html'),'utf8'),policy:fs.readFileSync(path.join(root,'dist/policies.html'),'utf8')};}
(async()=>{
 try{
 let b=build('deploy-preview','true');assert.equal(b.config.readOnly,true);assert.equal(b.config.publicLaunch,false);assert.equal(b.config.key,'');assert.match(b.form,/data-preview-fields disabled/);
 b=build('production','false');assert.equal(b.config.testAuth,true);assert.match(b.home,/Invite-only testing/);
 b=build('production','true');assert.equal(b.config.publicLaunch,true);assert.equal(b.config.testAuth,false);assert(!b.home.includes('Invite-only testing'));assert(!b.form.includes('data-netlify='));assert.match(b.form,/data-preview-fields disabled/);assert.match(b.form,/2026-12-22-v3.1/);assert.match(b.policy,/Policy version 2026-12-22-v3.1/);
 const context={window:{IOT_CIRCLE_CONFIG:{}},document:{createElement(){return {getContext(){return {fillRect(){},drawImage(){}}},toBlob(fn){fn({type:'image/jpeg',size:50})}}}},URL,createImageBitmap:async()=>({width:2000,height:1000,close(){}})};
 vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/circle.js'),'utf8'),context);
 const C=context.window.Circle;
 for(const f of [{type:'image/svg+xml',size:50},{type:'image/jpeg',size:2097153},{type:'image/png',size:0}])await assert.rejects(C.prepareCover(f));
 const blob=await C.prepareCover({type:'image/png',size:100});assert.equal(blob.type,'image/jpeg');
 console.log('PASS: public launch build gate, read-only previews, verified form gating, policy version, allowed image conversion and invalid input rejection (mocked).');
 }finally{spawnSync(process.execPath,[script],{cwd:root,env:{...process.env,CONTEXT:'dev'}});}
})().catch(e=>{console.error(e);process.exit(1)});
