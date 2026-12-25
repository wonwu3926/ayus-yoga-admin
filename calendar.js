window.monthView = (() => {
  const days = '일월화수목금토'
  const pad = n => String(n).padStart(2,'0')
  const date = key => new Date(key+'T12:00:00')
  const keyOf = d => [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
  const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())
  let selected = today()
  function rows(data,key=selected) {
    const weekday = days[date(key).getDay()]
    const list = data.dates[key] ?? data.rows.filter(r => r[0]===weekday || r[0]===key)
    return list.map(r => [key,...r.slice(1)]).sort((a,b)=>a[1].localeCompare(b[1]))
  }
  function label() {
    const d = date(selected)
    return (d.getMonth()+1)+'월 '+d.getDate()+'일 ('+days[d.getDay()]+')'
  }
  function draw(container,data,refresh) {
    const first = date(selected.slice(0,7)+'-01')
    const month = first.getMonth()
    const box = document.createElement('div')
    box.className = 'month'
    box.innerHTML = '<div class="month-bar"><button aria-label="이전 달">‹</button><h2></h2><button aria-label="다음 달">›</button><button>오늘</button></div><div class="dates"></div>'
    box.querySelector('h2').textContent = first.getFullYear()+'년 '+(month+1)+'월'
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
      if(list.length) {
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
  return {rows,label,draw,get selected(){return selected},select(key){selected=key}}
})()
