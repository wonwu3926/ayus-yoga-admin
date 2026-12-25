window.holiday = (() => {
  const today = () => new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul'}).format(new Date())
  const season = e => e.theme==='summer'?'여름방학':'겨울방학'
  const image = e => /^data:image\/(jpeg|webp|png);base64,/.test(e.image) ? e.image : (e.theme==='summer'?'summer':'winter')+'.jpg'
  const range = (a,b) => [a,b].map(day=>day?.replaceAll('-','.') || '미정').join(' – ')
  function state(e) {
    if (e.state==='hidden') return '비공개'
    if (today()>e.end) return '접수 종료'
    if (e.state==='closed') return '모집 마감'
    return today()<e.start ? '접수 예정' : '모집 중'
  }
  function poster(e,full=false) {
    const box = document.createElement('div')
    box.className='holiday '+e.theme
    box.innerHTML='<div class="poster-top"><b></b><h2></h2></div><img alt=""><div class="poster-body"></div>'
    box.querySelector('img').src=image(e)
    box.querySelector('b').textContent=season(e)+' 특강'
    box.querySelector('h2').textContent=e.title
    const body=box.lastChild
    const facts=[['접수 기간',range(e.start,e.end)]]
    if (full) facts.push(['수업 기간',range(e.first,e.last)],['모집 인원',e.capacity+'명'],['수강료',e.fee])
    for (const [label,value] of facts) {
      const row=document.createElement('div')
      row.className='fact'
      const key=document.createElement('strong')
      key.textContent=label
      row.append(key,value)
      body.append(row)
    }
    if (full && e.description) {
      const description=document.createElement('p')
      description.textContent=e.description
      body.append(description)
    }
    return box
  }
  const page=document.body.dataset.page
  const dismissed=new Set()
  let current, recipientEmail, lastDay, dialog, signature
  const url=id=>'special.html?id='+encodeURIComponent(id)
  function muted(id) {
    try {return localStorage.getItem('ayus-hide-'+id)===today()} catch {return false}
  }
  function home(list) {
    document.querySelector('#holiday-links')?.remove()
    const links=document.createElement('div')
    links.id='holiday-links'
    for (const [id,e] of list) {
      const link=document.createElement('a')
      link.className='holiday '+e.theme
      link.href=url(id)
      link.textContent=season(e)+' · '+e.title+'　'+state(e)+' →'
      links.append(link)
    }
    if (list.length) document.querySelector('main').prepend(links)
    const chosen=list.find(([id,e])=>today()<=e.hide && !muted(id) && !dismissed.has(id))
    const stamp=JSON.stringify(chosen)
    if (dialog?.open && stamp===signature) return
    dialog?.remove()
    if (!chosen) return
    const [id,e]=chosen
    signature=stamp
    const popup=document.createElement('dialog')
    dialog=popup
    popup.className='holiday-popup'
    popup.setAttribute('aria-label',season(e)+' '+e.title)
    popup.innerHTML='<button class="x" aria-label="닫기">×</button><a></a><div class="pop-foot"><label><input type="checkbox"> 오늘 하루 보지 않기</label><button>닫기</button></div>'
    const link=popup.querySelector('a')
    link.href=url(id)
    const card=poster(e)
    const cta=document.createElement('span')
    cta.className='action'
    cta.textContent=state(e)+' · 자세히 보기 →'
    card.lastChild.append(cta)
    link.append(card)
    popup.querySelectorAll('button').forEach(btn=>btn.onclick=()=>{remember();popup.close()})
    function remember() {
      for (const [key] of list) dismissed.add(key)
      if (popup.querySelector('input').checked) {
        try {localStorage.setItem('ayus-hide-'+id,today())} catch {}
      }
    }
    popup.oncancel=remember
    link.onclick=()=>{remember();popup.close()}
    document.body.append(popup)
    popup.showModal()
  }
  function detail(e) {
    const root=document.querySelector('#holiday-detail')
    if (!e || e.state==='hidden' || today()<e.show) {
      root.textContent='현재 공개된 특강이 없습니다.'
      return
    }
    const card=poster(e,true)
    root.replaceChildren(card)
    const body=card.lastChild
    if (state(e)!=='모집 중') {
      const closed=document.createElement('button')
      closed.className='action'
      closed.disabled=true
      closed.textContent=state(e)
      body.append(closed)
      return
    }
    const contact=document.createElement('div')
    contact.innerHTML=`<a class="action">특강 신청 메일 쓰기 ↗</a>
      <p>메일 앱에서 보호자 이름과 연락처를 작성한 뒤 보내기를 눌러 주세요. 등록은 요가원 확인 후 확정됩니다.</p>
      <div class="mail-address"><span></span><button type="button">주소 복사</button></div>
      <p role="status"></p>`
    const link=contact.querySelector('a')
    const subject='['+season(e)+' 특강 신청] '+e.title+' ('+e.first+' 시작)'
    link.href='mailto:'+recipientEmail+'?subject='+encodeURIComponent(subject)
    link.onclick=event=>{
      if (state(e)!=='모집 중') {
        event.preventDefault()
        detail(e)
      }
    }
    const recipient=contact.querySelector('span')
    recipient.textContent=recipientEmail
    contact.querySelector('button').onclick=()=>window.copyAddress(recipient,contact.lastElementChild)
    body.append(contact)
  }
  function update(events,email) {
    if (!['special','index'].includes(page)) return
    const key=new URLSearchParams(location.search).get('id')
    const unchanged=current && JSON.stringify(current[key])===JSON.stringify(events[key]) && recipientEmail===email && lastDay===today()
    current=events
    recipientEmail=email
    lastDay=today()
    if (page==='special') {
      if (!unchanged) detail(Object.hasOwn(events,key)?events[key]:null)
    } else {
      const active=Object.entries(events).filter(([,e])=>e.state==='open' && today()>=e.show && today()<=e.end)
        .sort((a,b)=>a[1].end.localeCompare(b[1].end))
      home(active)
    }
  }
  const tick=()=>{if(current && lastDay!==today()) update(current,recipientEmail)}
  setInterval(tick,15000)
  document.addEventListener('visibilitychange',tick)
  return {update,poster,state,season,today}
})()
