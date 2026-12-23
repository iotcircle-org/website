// Only explicitly listed public metadata can cross the template boundary.
function setupExchange(form,rows,addRow,sync){
 const $=s=>form.querySelector(s), mode=$('#project-mode'), note=$('#exchange-note');
 const fields='student university country programme year title degree domain project_type topics hardware software repository project_url thesis video_seconds dataset doi orcid resume software_license documentation_license hardware_license license_url'.split(' ');
 const map=Object.fromEntries(fields.map(k=>[k,k]));
 Object.assign(map,{summary:'description',video:'demo',demo:'live_demo',bio:'bio',supervisor:'supervisor',status:'status',hero_image:'hero_image'});
 const lists=['topics','hardware','software'];
 const input=k=>$('[name='+map[k]+']')||$('#template-'+k);
 function info(msg){note.textContent=msg;note.scrollIntoView({block:'center'});}
 function credit(v,n){
   if(typeof v!=='string'||!v.trim()||v.length>n||v.includes('@'))throw Error('Use public names and contributions without email addresses.');
   return v.trim();
 }
 function checkTeam(d){
   if(!Array.isArray(d.teammates)||d.teammates.length>9)throw Error('Use an array of up to nine teammates.');
   if(d.teammates.length){credit(d.student,100);credit(d.lead_contribution,240);}
   return d.teammates.map(p=>({name:credit(p?.name,100),contribution:credit(p?.contribution,240)}));
 }
 $('#json-file').onchange=async e=>{
   const f=e.target.files[0];e.target.value='';if(!f)return;
   try{
     if(f.size>131072)throw Error('Choose a project.json under 128 KB.');
     const d=JSON.parse((await f.text()).replace(/^\uFEFF/,''));
     if(!d||Array.isArray(d)||typeof d.title!=='string'||!d.title.trim())throw Error('Choose a project.json with a project title.');
     const values=[];let localResume="";
     for(const k of Object.keys(map)){
       if(!Object.hasOwn(d,k))continue;
       let v=d[k];const el=input(k);
       if(lists.includes(k)&&Array.isArray(v)&&v.every(s=>typeof s==='string'))v=v.join(', ');
       if(typeof v==='number'&&['year','video_seconds'].includes(k))v=String(v);
       if(typeof v!=='string'||(el.maxLength>0&&v.length>el.maxLength))throw Error('Check '+k+' in project.json.');
       if(el.type==='url'&&v&&!Circle.safeUrl(v)){
         if(k==='resume'&&/^(docs|images)\/[a-zA-Z0-9_./-]+$/.test(v)&&!v.split('/').some(s=>['','.','..'].includes(s))){localResume=v;continue;}
         throw Error('Use a public HTTPS link for '+k+'.');
       }
       if(el.tagName==='SELECT'&&![...el.options].some(o=>o.value===v))throw Error('Check '+k+' in project.json.');
       values.push([el,v]);
     }
     d.teammates??=[];const group=checkTeam(d);
     if(!confirm('Replace the current project details? You will need to re-enter private emails, select any cover again and review all confirmations.'))return;
     form.reset();await Promise.resolve();$('#template-resume').value=localResume;
     for(const [el,v] of values){el.value=v;el.dispatchEvent(new Event('input',{bubbles:true}));el.dispatchEvent(new Event('change',{bubbles:true}));}
     mode.value=group.length?'group':'solo';
     if(group.length){
       $('#team-editor input').value=d.lead_contribution;rows.replaceChildren();
       for(const person of group){addRow();const row=rows.lastElementChild;row.querySelector('.credit-name').value=person.name;row.querySelector('.credit-work').value=person.contribution;}
     }
     sync();info('Imported. Check all fields, enter private emails and review the confirmations.');
   }catch(err){info(err instanceof SyntaxError?'Invalid JSON. Check commas and quotation marks.':err.message);}
 };
 $('#export-project').onclick=()=>{
   try{
     const d={};
     for(const k of Object.keys(map)){
       const el=input(k), v=el.value.trim();
       if(!el.checkValidity()&&v)throw Error('Check '+k+' before exporting.');
       d[k]=lists.includes(k)?Circle.list(v):v;
     }
     if(!d.title||!d.student||!d.university||!d.summary||!d.year)throw Error('Enter title, student, university, description and year first.');
     d.resume=d.resume||$('#template-resume').value.trim();
     for(const k of ['hero_image','resume'])if(d[k]&&!Circle.safeUrl(d[k])&&(!/^(docs|images)\/[a-zA-Z0-9_./-]+$/.test(d[k])||d[k].split('/').some(s=>['','.','..'].includes(s))))throw Error('Use HTTPS or a repository file under docs/ or images/ for '+k+'.');
     d.year=Number(d.year);d.status=d.status||'in-progress';
     d.lead_contribution=mode.value==='group'?$('#team-editor input').value.trim():'';
     d.teammates=mode.value==='group'?[...rows.children].map(r=>({name:r.querySelector('.credit-name').value,contribution:r.querySelector('.credit-work').value})):[];
     d.teammates=checkTeam(d);
     const json=JSON.stringify(d,null,2);
     if(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(json))throw Error('Remove email addresses from public metadata before exporting.');
     const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([json+'\n'],{type:'application/json'}));a.download='project.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
     info('Downloaded public metadata. Review it before committing to GitHub. This does not submit your project.');
   }catch(err){info(err.message);}
 };
}
