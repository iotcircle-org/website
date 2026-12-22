const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const source=fs.readFileSync(require('node:path').join(__dirname,'../assets/js/account.js'),'utf8');
function n(tag,text=''){return {tag,textContent:text,children:[],value:'',append(...x){this.children.push(...x)},replaceChildren(...x){this.children=x},setAttribute(){},addEventListener(event,fn){this[event]=fn},querySelector(t){return this.children.find(x=>x.tag===t)},reportValidity(){return !!this.value},focus(){}}}
const walk=x=>[x,...x.children.flatMap(walk)];
async function scenario({hash='',search='',account=null,verifySucceeds=true,production=false}={}){
 const ui=n('div'),emails=[],verifies=[],rpcs=[],nav=[];const auth={signInWithOtp:async d=>{emails.push(d);return {data:{},error:null}},verifyOtp:async d=>{verifies.push(d);return verifySucceeds?{data:{session:{user:{id:'test'}}},error:null}:{data:null,error:{message:'Expired'}}}};
 const C={config:{testAuth:!production,publicLaunch:production},policyVersion:'2026-12-22-v3.1',$:()=>ui,node:n,db:async()=>({auth}),get:async p=>{let {data,error}=await p;if(error)throw Error(error.message);return data},account:async()=>account,button:(t,fn)=>{const b=n('button',t);b.click=fn;return b},local:(t)=>n('a',t),status:(el,t)=>{el.textContent=t},rpc:async (...args)=>rpcs.push(args),formData:()=>({name:'TEST Student',bio:'',orcid:'',accept:'on'})};
 const context={Circle:C,URLSearchParams,Date,location:{hash,search,origin:'https://iotcircle.org',pathname:'/account.html',replace:x=>nav.push(x),reload:()=>nav.push('reload')},history:{replaceState(){}}};
 await vm.runInNewContext(source,context);return {ui,emails,verifies,rpcs,nav,find:t=>walk(ui).find(e=>e.textContent===t),field:t=>walk(ui).find(e=>e.tag==='input'&&e.name===t)};
}
(async()=>{
 let t=await scenario();let f=walk(t.ui).find(x=>x.tag==='form');assert(t.find('Send sign-in email'));assert.equal(t.emails.length,0);assert.equal(t.verifies.length,0);
 t.field('email').value='student@example.org';await t.find('Send sign-in email').click();assert.equal(t.emails.length,1);assert.equal(t.emails[0].options.shouldCreateUser,false);assert.equal(t.emails[0].options.emailRedirectTo,'https://iotcircle.org/account.html');
 await t.find('Send sign-in email').click();assert.equal(t.emails.length,1,'no immediate repeated request');
 const codeField=t.field('code');assert.equal(codeField.type,'text');assert.equal(codeField.inputMode,'numeric');assert.equal(codeField.minLength,6);assert.equal(codeField.maxLength,10);assert.equal(codeField.pattern,'[0-9]{6,10}');
 for(const invalid of ['12345','12345678901','12a45678']){codeField.value=invalid;await f.onsubmit({preventDefault(){}});assert.equal(t.verifies.length,0);}
 // Preserve leading zeros and pass the full code to Supabase, which alone verifies it.
 for(const token of ['01234567','123456','0123456789']){
   t=await scenario();f=walk(t.ui).find(x=>x.tag==='form');t.field('email').value='student@example.org';t.field('code').value=token;
   await f.onsubmit({preventDefault(){}});assert.equal(JSON.stringify(t.verifies[0]),JSON.stringify({email:'student@example.org',token,type:'email'}));assert.deepEqual(t.nav,['/account.html']);
 }
 t=await scenario({verifySucceeds:false});f=walk(t.ui).find(x=>x.tag==='form');t.field('email').value='student@example.org';t.field('code').value='01234567';await f.onsubmit({preventDefault(){}});assert.equal(t.verifies.length,1);assert.equal(t.nav.length,0);assert(walk(t.ui).some(x=>x.textContent.includes('Sign-in could not be completed')));
 t=await scenario({hash:'#error=access_denied&error_code=otp_expired'});assert(walk(t.ui).some(x=>x.textContent.includes('We could not restore')));
 t=await scenario({hash:'#token_hash='+ 'a'.repeat(56)+'&type=email'});assert.equal(t.verifies.length,0,'link preview does not consume token');await t.find('Continue sign-in').click();assert.equal(t.verifies.length,1);assert.equal(t.verifies[0].type,'email');assert.deepEqual(t.nav,['/account.html']);
 t=await scenario({account:{user:{email:'student@example.org'},profile:null,ready:false}});assert(t.find('Complete your profile'));assert(t.find('Short introduction (optional)'));assert(t.find('Complete profile and continue'));assert.equal(t.emails.length,0);f=walk(t.ui).find(x=>x.tag==='form');await f.onsubmit({preventDefault(){}});assert.equal(t.rpcs[0][0],'save_profile');assert.deepEqual(t.nav,['reload']);
 t=await scenario({production:true});t.field('email').value='student@example.org';await t.find('Send sign-in email').click();assert.equal(t.emails[0].options.shouldCreateUser,true);
 t=await scenario({production:true,account:{user:{email:'student@example.org'},profile:{display_name:'Student'},ready:false}});f=walk(t.ui).find(x=>x.tag==='form');await f.onsubmit({preventDefault(){}});assert.equal(t.rpcs[0][0],'save_profile_v31');assert.equal(t.rpcs[0][1].p_version,'2026-12-22-v3.1');
 console.log('PASS: invite-only email send, resend guard, OTP validation and verification, callback errors, intentional link confirmation, and first-profile onboarding. Mocked auth; does not send emails.');
})().catch(e=>{console.error(e);process.exit(1)});
