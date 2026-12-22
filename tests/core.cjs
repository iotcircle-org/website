const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
function make(tag){return {tag,textContent:'',children:[],append(...items){this.children.push(...items)},setAttribute(){},addEventListener(){}};}
const context={window:{IOT_CIRCLE_CONFIG:{}},document:{createElement:make},URL,fetch:async()=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(path.join(root,'data/projects.json'),'utf8'))}),console};
vm.runInNewContext(fs.readFileSync(path.join(root,'assets/js/circle.js'),'utf8'),context);
const c=context.window.Circle;
(async()=>{assert.equal(c.safeUrl('javascript:alert(1)'),null);assert.equal(c.safeUrl('https://name:password@example.org'),null);assert.equal(c.safeUrl('https://example.org'),'https://example.org/');assert.equal(JSON.stringify(c.list('IoT, Edge AI')),'["IoT","Edge AI"]');assert.equal(c.selectedCountry('  finland '),'Finland');assert.equal(c.selectedCountry('FINLAND'),'Finland');assert.equal(c.selectedCountry('FI'),'');assert.equal(c.normalizeCountry('ss'),'ss');assert.equal(c.selectedCountry('Finlnd'),'');assert.equal(c.normalizeCountry('india'),'India');assert.equal(c.normalizeCountry('Unknown historical label'),'Unknown historical label');const p=await c.projects();assert.equal(p.length,4);assert(p.every(r=>r.example));assert.equal(p[0].id,'smart-environment-monitor');const unsafe=c.card({...p[0],title:'<img onerror=alert(1)>',repository:'javascript:alert(1)'});const flat=(x)=>[x,...(x.children||[]).flatMap(flat)];assert(flat(unsafe).some(n=>n.textContent==='<img onerror=alert(1)>'));assert(!flat(unsafe).some(n=>n.href==='javascript:alert(1)'));// Project covers follow controlled categories; user input never becomes raw markup or CSS.
assert.equal(c.projectTheme({domain:'Networks',title:'Weather station'}).key,'networks');
assert.equal(c.projectTheme({domain:'Other',title:'Weather station'}).key,'environment');
assert.equal(c.projectTheme({title:'Grain assessment',topics:['Edge AI']}).key,'agriculture');
assert.equal(c.projectTheme({domain:'<script>',title:'Unknown'}).key,'systems');
const card=c.card({...p[0],project_url:'https://example.com/doc',repository:'https://example.com/code',demo:'https://example.com/video',topics:['a','b','c','d','e'],stats:{rating_count:2,average:4.5}});
const children=flat(card);
assert(children.some(n=>n.className==='project-cover theme-environment'));
assert(children.some(n=>n.textContent==='Project details'&&n.href==='project.html?id=smart-environment-monitor'));
assert(children.some(n=>n.textContent==='Documentation ↗'&&n.href==='https://example.com/doc'));
assert(children.some(n=>n.textContent==='Repository ↗'&&n.href==='https://example.com/code'));
assert(children.some(n=>n.textContent==='+1 more'));
assert(children.some(n=>n.textContent==='★ 4.5 / 5 · 2 ratings'));
assert(!flat(c.card({...p[0],project_url:'javascript:alert(1)'})).some(n=>n.textContent==='Documentation ↗'));
c.config.testAuth=true;assert(flat(c.card({...p[0],example:false})).some(n=>n.textContent==='Test project'));c.config.testAuth=false;
// Verify the option list, normalization, rejection and fallback directory behavior without a browser.
const fieldEvents={},formEvents={},field={value:'',list:make('datalist'),message:'',addEventListener:(type,fn)=>fieldEvents[type]=fn,setCustomValidity(message){this.message=message},checkValidity(){return !this.message&&!!this.value},reportValidity(){}};
const form={querySelector:s=>s==='input[name=country]'?field:null,querySelectorAll:()=>[],prepend(){},addEventListener:(type,fn)=>formEvents[type]=fn};
await c.submitForm(form,'submit_project');
assert.equal(field.list.children.length,249);assert.equal(field.list.children.filter(o=>o.value==='Finland').length,1);
field.value='Finlnd';fieldEvents.input();assert(field.message);
field.value='finland';fieldEvents.input();fieldEvents.blur();assert.equal(field.value,'Finland');assert.equal(field.message,'');
field.value='unlisted country';fieldEvents.input();let blocked=false;formEvents.submit({preventDefault(){blocked=true}});assert(blocked);
context.fetch=async()=>({ok:true,json:async()=>[{...p[0],country:'finland'},{...p[1],country:' Finland '}]});
assert.equal(new Set((await c.projects()).map(r=>r.country)).size,1);assert.equal((await c.projects())[0].country,'Finland');

assert.equal(c.httpsError('https://example.com'),'');
assert.equal(c.httpsError(''),'');
for(const invalid of ['http://example.com','example.com','javascript:alert(1)','https://user:pass@example.com','https://exa mple.com'])assert.match(c.httpsError(invalid),/https:\/\//);
assert.equal(c.fieldMessage({name:'demo',type:'url',value:'example.com',validity:{typeMismatch:true}}).startsWith('Demo video URL:'),true);
assert.match(c.fieldMessage({name:'video_seconds',type:'number',min:'120',validity:{rangeUnderflow:true}}),/120 seconds/);
const names=c.institutionOptions([['finland','University of Oulu'],['Finland','university of oulu'],['India','Other University']], 'FINLAND');
assert.equal(JSON.stringify(names),'["University of Oulu"]');

console.log('PASS: URL allowlist, list parsing, fallback data, safe rendering, country suggestions, canonicalization, validation and mixed-case deduplication, category covers and project resource links.');})().catch(e=>{console.error(e);process.exit(1)});
