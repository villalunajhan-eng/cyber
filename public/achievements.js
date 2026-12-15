(()=>{
 const dialog=document.getElementById('achievement-dialog'),openButton=document.querySelector('[data-open-achievements]');
 if(!dialog||!openButton)return;
 openButton.addEventListener('click',()=>dialog.showModal());
 dialog.querySelector('[data-close-achievements]')?.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});
})();
