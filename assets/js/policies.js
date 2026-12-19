if(Circle.configured&&Circle.config.contact&&Circle.config.controller){
 document.querySelector('#policy-status').textContent='Policy version 2026-12-19-v3.';
 const p=document.querySelector('#operator-contact');p.replaceChildren(document.createTextNode('Data controller: '+Circle.config.controller+'. Private support and privacy contact: '));const a=document.createElement('a');a.textContent=Circle.config.contact;a.href='mailto:'+Circle.config.contact;p.append(a);
}
