(()=>{
 const imageFor=(el)=>{const cls=Array.from(el.classList).find(c=>/^avatar-\d+$/.test(c));if(!cls)return;const n=String(Number(cls.slice(7))).padStart(2,'0');el.style.backgroundImage=`url(/avatar-${n}.png)`;el.style.backgroundPosition='center';el.style.backgroundSize='contain';el.style.backgroundRepeat='no-repeat';};
 document.querySelectorAll('.profile-avatar-art,.profile-preview,.profile-current-avatar').forEach(imageFor);
 const label=document.querySelector('#avatar-preview-label'),preview=document.querySelector('#profile-preview'),current=document.querySelector('.profile-current-avatar'),dialog=document.querySelector('#avatar-dialog'),openButton=document.querySelector('#change-avatar-toggle'),cancelButton=document.querySelector('#avatar-dialog-cancel'),closeButton=document.querySelector('#avatar-dialog-close'),avatarForm=document.querySelector('form[action="/profile/avatar"]');
 const savedValue=avatarForm?.querySelector('input[name="avatar_id"]:checked')?.value;
 openButton?.addEventListener('click',()=>dialog?.showModal());
 const cancel=()=>{const saved=avatarForm?.querySelector(`input[name="avatar_id"][value="${savedValue}"]`);if(saved){saved.checked=true;saved.dispatchEvent(new Event('change',{bubbles:true}));}dialog?.close();};
 cancelButton?.addEventListener('click',cancel);closeButton?.addEventListener('click',cancel);
 dialog?.addEventListener('click',event=>{if(event.target===dialog)cancel()});
 document.querySelectorAll('input[name="avatar_id"]').forEach(input=>input.addEventListener('change',()=>{const art=input.closest('.profile-avatar-option')?.querySelector('.profile-avatar-art'),cls=art&&Array.from(art.classList).find(c=>/^avatar-\d+$/.test(c));if(label)label.textContent=input.dataset.label;if(current&&cls){current.className=`profile-current-avatar ${cls}`;current.setAttribute('aria-label',input.dataset.label);imageFor(current);}if(preview&&cls){preview.className=`profile-preview ${cls}`;preview.setAttribute('aria-label',input.dataset.label);imageFor(preview);}}));
 document.querySelectorAll('[data-profile-toggle]').forEach(button=>button.addEventListener('click',()=>{const input=button.parentElement.querySelector('input'),show=input.type==='password';input.type=show?'text':'password';button.textContent=show?'Hide':'Show';}));
 document.querySelectorAll('[data-logout-confirm]').forEach(form=>form.addEventListener('submit',event=>{if(!window.confirm('Log out of CyberWise?'))event.preventDefault();}));
})();
