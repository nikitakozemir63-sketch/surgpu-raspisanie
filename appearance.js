(function(){
  const btn=document.getElementById('themeBtn');
  const media=matchMedia('(prefers-color-scheme: dark)');
  let theme='auto';
  try {theme=localStorage.getItem('schedule-theme')||'auto'} catch(e){}
  function apply(){
    const dark=theme==='dark'||(theme==='auto'&&media.matches);
    document.documentElement.dataset.theme=dark?'dark':'light';
    btn.textContent=dark?'Светлая тема':'Тёмная тема';
  }
  btn.addEventListener('click',()=>{
    theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
    try {localStorage.setItem('schedule-theme',theme)} catch(e){}
    apply();
  });
  media.addEventListener('change',apply);
  apply();
})();
