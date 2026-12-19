import {writeFileSync,mkdirSync,cpSync,readdirSync,rmSync} from 'node:fs';
const url=process.env.SUPABASE_URL||'', key=process.env.SUPABASE_PUBLISHABLE_KEY||'';
if(Boolean(url)!==Boolean(key)) throw Error('Provide both Supabase URL and publishable key.');
if(url && (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))) throw Error('Use a Supabase project URL and publishable key (not a secret or service-role key).');
const contact=process.env.IOTCIRCLE_CONTACT_EMAIL||'', controller=process.env.IOTCIRCLE_CONTROLLER||'';
if(url && (process.env.IOTCIRCLE_POLICY_APPROVED!=='true'||!/^[-a-zA-Z0-9._+]+@[-a-zA-Z0-9.]+\.[a-zA-Z]{2,}$/.test(contact)||!controller.trim()))throw Error('Production backend requires reviewed policies, controller and support email.');
// Only publish pages and static public assets, not SQL, tests or approval tools.
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const f of readdirSync('.'))if(f.endsWith('.html'))cpSync(f,'dist/'+f);
for(const d of ['assets','data'])cpSync(d,'dist/'+d,{recursive:true});
writeFileSync('dist/assets/js/config.js','window.IOT_CIRCLE_CONFIG = '+JSON.stringify({url,key,contact,controller,github:process.env.AUTH_GITHUB==='true',google:process.env.AUTH_GOOGLE==='true'})+';\n');
