import {writeFileSync,readFileSync,mkdirSync,cpSync,readdirSync,rmSync} from 'node:fs';
const preview=process.env.CONTEXT==='deploy-preview';
// Public PR previews must not expose the database or accept personal information.
const url=preview?'':process.env.SUPABASE_URL||'', key=preview?'':process.env.SUPABASE_PUBLISHABLE_KEY||'';
if(Boolean(url)!==Boolean(key)) throw Error('Provide both Supabase URL and publishable key.');
if(url && (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)||!/^sb_publishable_[a-zA-Z0-9_-]+$/.test(key))) throw Error('Use a Supabase project URL and publishable key (not a secret or service-role key).');
const contact=preview?'':process.env.IOTCIRCLE_CONTACT_EMAIL||'', controller=preview?'':process.env.IOTCIRCLE_CONTROLLER||'';
if(url && (process.env.IOTCIRCLE_POLICY_APPROVED!=='true'||!/^[-a-zA-Z0-9._+]+@[-a-zA-Z0-9.]+\.[a-zA-Z]{2,}$/.test(contact)||!controller.trim()))throw Error('Production backend requires reviewed policies, controller and support email.');
// Only publish pages and static public assets, not SQL, tests or approval tools.
rmSync('dist',{recursive:true,force:true});mkdirSync('dist');
for(const f of readdirSync('.'))if(f.endsWith('.html'))cpSync(f,'dist/'+f);
for(const d of ['assets','data'])cpSync(d,'dist/'+d,{recursive:true});
if(preview){
  for(const f of readdirSync('dist').filter(f=>f.endsWith('.html'))){
    const path='dist/'+f;
    let html=readFileSync(path,'utf8').replace('<body>','<body><aside style="background:#fff4c2;color:#583900;text-align:center;padding:10px;font-weight:600" role="status">V3 review preview — example projects only. Sign-in and submissions are disabled.</aside>');
    if(f==='join.html'||f==='partner-apply.html')html=html.replace(/<form\b[^>]*>/g,tag=>tag.replace(/\s+(?:data-netlify|netlify-honeypot|method|action)="[^"]*"/g,'')+'<fieldset disabled style="border:0;padding:0;margin:0;min-width:0">').replace(/<\/form>/g,'</fieldset></form>');
    writeFileSync(path,html);
  }
  writeFileSync('dist/_headers','/*\n  X-Robots-Tag: noindex, nofollow\n');
}
writeFileSync('dist/assets/js/config.js','window.IOT_CIRCLE_CONFIG = '+JSON.stringify({url,key,contact,controller,preview,github:!preview&&process.env.AUTH_GITHUB==='true',google:!preview&&process.env.AUTH_GOOGLE==='true'})+';\n');
