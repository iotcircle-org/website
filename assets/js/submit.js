(()=>{
 const form=document.querySelector('form[name=project-submission]');
 const mode=form.querySelector('#project-mode'), editor=form.querySelector('#team-editor');
 const rows=form.querySelector('#team-rows'),add=form.querySelector('#team-add');
 function sync(){
   const group=mode.value==='group';
   editor.hidden=!group;
   editor.querySelectorAll('input').forEach(i=>i.disabled=!group);
   add.disabled=rows.children.length>=9;
   Array.from(rows.children).forEach((row,i)=>{
     row.querySelector('strong').textContent='Teammate '+(i+1);
     row.querySelector('button').disabled=rows.children.length===1;
   });
 }
 function addRow(){
   const row=document.createElement('div');
   row.className='form-grid comment';
   row.innerHTML='<strong></strong><label>Verified account email (private) *<input type="email" required maxlength="254" autocomplete="off"></label><label>Public name for JSON export<input class="credit-name" maxlength="100" placeholder="Teammate name"><small>Site credits use the confirmed profile name.</small></label><label>Public contribution *<input class="credit-work" required maxlength="240" placeholder="Implemented MQTT and tested reconnections"></label><button type="button" class="btn btn-secondary">Remove</button>';
   row.querySelector('button').onclick=()=>{row.remove();sync();};
   rows.append(row);sync();
 }
 mode.onchange=sync;
 add.onclick=addRow;
 form.addEventListener('reset',()=>queueMicrotask(()=>{rows.replaceChildren();addRow();}));
 addRow();
 form.teamData=()=>{
   if(mode.value!=='group')return {};
   return {lead_contribution:editor.querySelector('input').value.trim(),teammates:Array.from(rows.children,row=>{
     const [email,,work]=row.querySelectorAll('input');
     return {email:email.value.trim(),contribution:work.value.trim()};
   })};
 };
 setupExchange(form,rows,addRow,sync);
 Circle.submitForm(form,'submit_project');
})();
