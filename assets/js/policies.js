if(Circle.configured&&Circle.config.contact&&Circle.config.controller){
 document.querySelector('#policy-status').textContent='Policy version '+Circle.policyVersion+'.';
 document.querySelector('#policy-version-label').textContent='Version '+Circle.policyVersion;
 const p=document.querySelector('#operator-contact');p.replaceChildren(document.createTextNode('Data controller: '+Circle.config.controller+'. Private support and privacy contact: '));const a=document.createElement('a');a.textContent=Circle.config.contact;a.href='mailto:'+Circle.config.contact;p.append(a);
}
