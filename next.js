(function(){
  const panel=document.getElementById('upNext');
  const weeks=window.__SCHEDULE__?.weeks;
  if(!panel||!weeks)return;
  const fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Yekaterinburg',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  function update(){
    const parts=Object.fromEntries(fmt.formatToParts(new Date()).map(p=>[p.type,p.value]));
    const now=parts.year+'-'+parts.month+'-'+parts.day+'T'+parts.hour+':'+parts.minute;
    const lessons=Object.values(weeks).flatMap(w=>w.days.flatMap(d=>d.lessons
      .filter(l=>!l.empty&&l.discipline&&!/выходной|каникулы/i.test(l.discipline))
      .map(l=>({day:d,lesson:l,start:d.date+'T'+l.start,end:d.date+'T'+l.end}))))
      .filter(x=>x.end>now).sort((a,b)=>a.start.localeCompare(b.start));
    const next=lessons[0];
    panel.replaceChildren();
    panel.hidden=!next;
    if(!next)return;
    const label=document.createElement('p');label.className='next-label';
    label.textContent=next.start<=now?'Сейчас идёт занятие':'Ближайшее занятие';
    const title=document.createElement('h2');title.textContent=next.lesson.discipline;
    const meta=document.createElement('p');meta.className='next-meta';
    meta.textContent=next.day.dateLabel+' · '+next.lesson.start+'–'+next.lesson.end+
      (next.lesson.classrooms.length?' · '+next.lesson.classrooms.join(', '):'');
    panel.append(label,title,meta);
  }
  update();setInterval(update,60000);
})();
