/* ---------- verrichtingen: alleen de gekozen periode of alles ---------- */
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('#txAllB');if(!b)return;S.cfg.txAll=!S.cfg.txAll;mark('cfg');rVerrichtingen();toast(S.cfg.txAll?'Je ziet nu al je verrichtingen':'Je ziet nu alleen de gekozen periode')});
