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
  let current, database, lastDay, dialog, signature, generation=0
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
  async function detail(id,e) {
    const root=document.querySelector('#holiday-detail')
    const token=++generation
    if (!e || e.state==='hidden' || today()<e.show) {
      root.textContent='현재 공개된 특강이 없습니다.'
      return
    }
    const card=poster(e,true)
    root.replaceChildren(card)
    const form=document.createElement('form')
    form.innerHTML=`<fieldset hidden><legend>보호자 신청 정보</legend>
      <label>보호자 이름<input name="guardian" autocomplete="name" maxlength="50" required></label>
      <label>연락처<input type="tel" name="phone" autocomplete="tel" maxlength="24" pattern="[+]?[0-9](?:[ ]?-?[0-9]){7,14}" required></label>
      <label>문의 사항 (선택)<textarea name="memo" maxlength="500" rows="2"></textarea></label>
      <label><input type="checkbox" required> 특강 신청을 위해 보호자 이름과 연락처를 요가원에 전달하는 데 동의합니다.</label>
      <button class="action">신청서 보내기</button></fieldset><p role="status"></p>`
    const btn=document.createElement('button')
    const msg=form.querySelector('[role=status]')
    const fields=form.querySelector('fieldset')
    btn.className='action'
    btn.disabled=true
    btn.textContent=state(e)
    card.lastChild.append(btn,form)
    if (state(e)!=='모집 중') return
    if (!database) {btn.textContent='온라인 접수 준비 중';return}
    const rpc = async values => {
      const {data,error}=await database.rpc('ayus_special_apply',{event_id:id,...values})
      if (error) throw error
      return data
    }
    try {
      const result=await rpc({})
      if (token!==generation) return
      if (result!=='open') {btn.textContent='모집 마감';return}
    } catch {btn.textContent='접수 상태를 확인할 수 없습니다.';return}
    btn.disabled=false
    btn.textContent='특강 신청하기 →'
    btn.onclick=()=>{
      fields.hidden=false
      btn.hidden=true
      fields.querySelector('input').focus()
    }
    form.onsubmit=async event=>{
      event.preventDefault()
      if (fields.disabled) return
      const input=new FormData(form)
      const guardian=input.get('guardian').trim()
      if (!guardian) {msg.textContent='보호자 이름을 입력해 주세요.';return}
      fields.disabled=true
      msg.textContent='신청 중입니다.'
      try {
        const result=await rpc({guardian,phone:input.get('phone'),memo:input.get('memo')})
        msg.textContent=result==='accepted'?'신청이 접수되었습니다. 요가원 확인 후 등록이 확정됩니다.':'접수가 마감되었습니다.'
        fields.hidden=true
        form.reset()
      } catch {
        fields.disabled=false
        msg.textContent='접수 여부를 확인하지 못했습니다. 요가원에 확인해 주세요.'
      }
    }
  }
  function update(events,db) {
    if (!['special','index'].includes(page)) return
    const key=new URLSearchParams(location.search).get('id')
    const unchanged=current && JSON.stringify(current[key])===JSON.stringify(events[key]) && database===db && lastDay===today()
    current=events
    database=db
    lastDay=today()
    if (page==='special') {
      if (!unchanged) detail(key,Object.hasOwn(events,key)?events[key]:null)
    } else {
      const token=++generation
      const active=Object.entries(events).filter(([,e])=>e.state==='open' && today()>=e.show && today()<=e.end)
        .sort((a,b)=>a[1].end.localeCompare(b[1].end))
      if (!db || !active.length) return home(active)
      Promise.all(active.map(async ([id,e])=>{
        if (today()<e.start) return true
        const {data,error}=await db.rpc('ayus_special_apply',{event_id:id})
        return !error && data==='open'
      })).then(ok=>{
        if (generation===token) home(active.filter((_,i)=>ok[i]))
      }).catch(()=>{if(generation===token) home([])})
    }
  }
  const tick=()=>{if(current && lastDay!==today()) update(current,database)}
  setInterval(tick,15000)
  setInterval(()=>{if (current && database && page==='index' && !document.hidden) update(current,database)},60000)
  document.addEventListener('visibilitychange',tick)
  return {update,poster,state,season,today}
})()
