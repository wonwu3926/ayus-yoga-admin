window.createCalendar = () => {
  const days = '일월화수목금토'
  const pad = n => String(n).padStart(2,'0')
  const date = key => new Date(key+'T12:00:00')
  const keyOf = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
  const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())
  let selected = today()
  const monthShift=(month,n)=>{
    const d=date(month+'-01')
    d.setMonth(d.getMonth()+n)
    return keyOf(d).slice(0,7)
  }
  function lastPublished(data,now=today()){
    const month=now.slice(0,7)
    const last=new Date(+now.slice(0,4),+now.slice(5,7),0).getDate()
    return +now.slice(8)>=Math.min(data.publishDay||20,last)?monthShift(month,1):month
  }
  function period(data,month){
    let found
    for(const p of data.periods||[]){
      if(p.start<=month && (!p.end || month<=p.end) && (!found || p.start>=found.start))found=p
    }
    return found
  }
  function regular(data,key) {
    const weekday = days[date(key).getDay()]
    if(+key.slice(8)>28)return []
    const plan=period(data,key.slice(0,7))
    if(plan)return plan.lessons.filter(r=>r.days.includes(weekday)).map(r=>[key,r.start,r.subject,'정상',r.description])
    return data.rows.filter(r=>r[0]===weekday).map(r=>[key,...r.slice(1)])
  }
  function rows(data,key=selected) {
    const manual=data.dates[key] ?? data.rows.filter(r=>r[0]===key)
    if(data.dates[key]?.length===0 && !data.skips?.[key])return []
    const times=new Set([...manual.map(r=>r[1]),...(data.skips?.[key]||[])])
    return [...manual,...regular(data,key).filter(r=>!times.has(r[1]))].sort((a,b)=>a[1].localeCompare(b[1]))
  }
  function setRows(data,key,list){
    const base=regular(data,key)
    const manual=list.filter(r=>!base.some(b=>JSON.stringify(b)===JSON.stringify(r)))
    const skips=base.filter(b=>!list.some(r=>r[1]===b[1])).map(b=>b[1])
    data.skips??={}
    if(skips.length)data.skips[key]=skips
    else delete data.skips[key]
    if(manual.length || data.rows.some(r=>r[0]===key))data.dates[key]=manual
    else delete data.dates[key]
  }
  function label() {
    const d = date(selected)
    return (d.getMonth()+1)+'월 '+d.getDate()+'일 ('+days[d.getDay()]+')'
  }
  function draw(container,data,refresh,limit='') {
    if(limit && selected.slice(0,7)>limit)selected=today()
    const first = date(selected.slice(0,7)+'-01')
    const month = first.getMonth()
    const box = document.createElement('div')
    box.className = 'month'
    box.innerHTML = '<div class="month-bar"><button aria-label="이전 달">‹</button><h2></h2><button aria-label="다음 달">›</button><button>오늘</button></div><div class="dates"></div>'
    box.querySelector('h2').textContent = first.getFullYear()+'년 '+(month+1)+'월'
    if(limit && selected.slice(0,7)>=limit)box.querySelectorAll('button')[1].disabled=true
    function choose(key,focus) {
      selected = key
      refresh()
      container.querySelector(focus)?.focus({preventScroll:true})
    }
    box.querySelectorAll('button').forEach((btn,i) => {
      btn.onclick = () => {
        const next = new Date(first)
        next.setMonth(month+(i===0?-1:1))
        choose(i===2?today():keyOf(next),'.month-bar button:nth-of-type('+(i+1)+')')
      }
    })
    const grid = box.querySelector('.dates')
    for (const name of days) {
      const el = document.createElement('strong')
      el.textContent = name
      grid.append(el)
    }
    for(let i=0;i<first.getDay();i++) grid.append(document.createElement('span'))
    const now = today()
    for(let d=new Date(first);d.getMonth()===month;d.setDate(d.getDate()+1)) {
      const key = keyOf(d)
      const list = rows(data,key)
      const btn = document.createElement('button')
      btn.textContent = d.getDate()
      btn.setAttribute('aria-label',key+' 수업 '+list.length+'개')
      btn.setAttribute('aria-pressed',key===selected)
      if(key===now) btn.setAttribute('aria-current','date')
      if(!list.length && d.getDate()>28){
        const closed=document.createElement('small')
        closed.className='dayOff'
        closed.textContent='휴원'
        btn.append(closed)
        btn.setAttribute('aria-label',key+' 정기 휴원')
      }else if(list.length) {
        const count = document.createElement('small')
        count.textContent = list.length+'개'
        btn.append(count)
        for(const [,time,name,state] of list.slice(0,2)) {
          const item = document.createElement('span')
          item.textContent = time+' '+(state==='정상'?'':state+' · ')+name
          item.title = item.textContent
          if(state!=='정상') item.className='special'
          btn.append(item)
        }
        if(list.length>2) btn.lastChild.textContent = '외 '+(list.length-1)+'개'
      }
      btn.onclick = () => choose(key,'.dates [aria-pressed=true]')
      grid.append(btn)
    }
    container.replaceChildren(box)
  }
  function member(container,data,preview=false){
    const el=(tag,text='')=>{const n=document.createElement(tag);n.textContent=text;return n}
    const list=el('div')
    list.className='week'
    if(data.note)list.append(el('p',data.note))
    const calendar=el('section')
    draw(calendar,data,()=>member(container,data,preview),preview?'':lastPublished(data))
    list.append(calendar,el('h2',label()))
    const items=rows(data)
    if(!items.length)list.append(el('p',+selected.slice(8)>28?'정기 휴원일입니다.':'이 날짜에 등록된 수업이 없습니다.'))
    for(const [,time,name,state,memo] of items){
      const row=el('div'),info=el('div')
      info.append(el('strong',name))
      if(memo)info.append(el('p',memo))
      row.append(el('time',time),info)
      if(state!=='정상')row.append(el('b',state))
      list.append(row)
    }
    container.replaceChildren(list)
  }
  return {rows,setRows,label,draw,member,lastPublished,period,monthShift,today,get selected(){return selected},select(key){selected=key}}
}
window.monthView=window.createCalendar()
