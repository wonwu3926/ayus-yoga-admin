window.openEditor = async function(db, load, save) {
  const $ = id => document.getElementById(id)
  const modal = document.querySelector('dialog')
  const cal = window.monthView
  const fields = ['day','time','course','state','memo']
  let data, version, dirty = false, editing, busy = false
  const status = text => { $('status').textContent = text }
  function change() {
    dirty = true
    $('publish').disabled = false
    status('저장 전')
  }
  window.addEventListener('beforeunload',event => {
    if (dirty) { event.preventDefault(); event.returnValue = '' }
  })
  const nameOf = key => window.displayLabel(data.labels,key)
  function courseOptions() {
    $('courses').replaceChildren(...ayus.groups.programs.map(key=>new Option(nameOf(key),nameOf(key))))
  }
  function brand() {
    document.querySelector('.logo').textContent = data.info.brand
    document.title = '운영 관리 | '+data.info.brand
  }
  function showInfo() {
    for (const input of document.querySelectorAll('[data-info]')) {
      const key = input.dataset.info
      input.value = data.info[key]
      input.oninput = () => {
        data.info[key] = input.value.trim()
        change()
      }
    }
    brand()
    courseOptions()
  }
  const inbox = window.manageRequests(db)
  function showText() {
    for (const [group,keys] of Object.entries(ayus.groups)) {
      $(group).replaceChildren()
      for (const key of keys) {
        const [label,defaultText] = ayus.descriptions[key]
        const panel = document.createElement('div')
        panel.className = 'panel'
        panel.dataset.route = key
        const title = document.createElement('label')
        title.textContent = label
        if (group !== 'studioInfo') {
          const caption = document.createElement('label')
          caption.textContent = group === 'guides' ? '안내 제목' : '수업명'
          const name = document.createElement('input')
          name.maxLength = 48
          name.value = nameOf(key)
          name.oninput = () => {
            data.labels[key]=name.value.trim()
            courseOptions()
            change()
          }
          caption.append(name)
          panel.append(caption)
          title.textContent='설명'
        }
        const input = document.createElement('textarea')
        input.id = 'description-'+key
        input.rows = 4
        input.maxLength = 10000
        input.placeholder = label+' 설명을 입력해 주세요.'
        if (key === 'teacher') input.placeholder = '첫 줄에 강사 이름, 다음 줄에 소개를 입력하세요. 강사 사이는 빈 줄로 구분합니다.'
        input.value = data.text[key] ?? defaultText
        input.oninput = () => {
          if (input.value === defaultText) delete data.text[key]
          else data.text[key] = input.value
          change()
        }
        title.append(input)
        if (key==='teacher') {
          const hint = document.createElement('small')
          hint.textContent='첫 줄에 강사 이름, 다음 줄에 소개를 입력하세요. 강사 사이는 빈 줄로 구분합니다.'
          title.append(hint)
        }
        panel.append(title)
        if(group==='guides'){
          input.rows=12
          const hint=document.createElement('small')
          hint.textContent='항목 사이에는 빈 줄을 두고 첫 줄에 소제목을 적어 주세요. 요약이나 표는 기존처럼 항목명 | 내용 형식으로 입력하세요.'
          panel.append(hint)
        }
        for (const [id,name] of Object.entries(ayus.subclasses[key] || {})) {
          const label=document.createElement('label')
          label.textContent=name+' 설명 (선택)'
          const note=document.createElement('textarea')
          note.rows=3
          note.maxLength=2000
          note.value=data.subclassNotes?.[id] || ''
          note.oninput=()=>{
            data.subclassNotes ??= {}
            data.subclassNotes[id]=note.value
            change()
          }
          label.append(note)
          panel.append(label)
        }
        $(group).append(panel)
      }
    }
    const socials = document.createElement('div')
    socials.className = 'panel'
    data.social ??= {}
    for (const [network,label] of [['instagram','인스타그램'],['blog','네이버 블로그']]) {
      const field = document.createElement('label')
      field.textContent = label+' 계정 ID'
      const input = document.createElement('input')
      input.value = data.social[network] || ''
      input.placeholder = '계정명 또는 프로필 주소'
      input.oninput = () => {
        const prefix = network==='instagram' ? /^https?:\/\/(www\.)?instagram\.com\//i : /^https?:\/\/(m\.)?blog\.naver\.com\//i
        const raw = input.value.trim()
        const blogId = network==='blog' && prefix.test(raw) && new URL(raw).searchParams.get('blogId')
        data.social[network] = blogId || raw.replace(prefix,'').replace(/^@/,'').split('?')[0].replace(/\/$/,'')
        change()
      }
      field.append(input)
      socials.append(field)
    }
    $('socialFields').append(...socials.children)
  }
  for (const key of ['note','title']) $(key).oninput = () => {
    data[key] = $(key).value
    change()
  }
  const compact = matchMedia('(max-width: 760px)')
  const tabs = [...document.querySelectorAll('[data-tab]')]
  const heading = document.querySelector('h1')
  const saveBar = document.querySelector('.save')
  function navigate(group='',item='') {
    const url = new URL(location.href)
    if (group) url.searchParams.set('page',item ? group+'/'+item : group)
    else url.searchParams.delete('page')
    history.pushState(null,'',url)
    route()
  }
  function route() {
    if ($('editor').hidden) return
    const small = compact.matches
    const [group,item] = (new URLSearchParams(location.search).get('page') || '').split('/')
    const tab = tabs.find(t=>t.dataset.tab===group) || (small ? null : tabs[0])
    const panels = tab ? [...$(tab.dataset.tab).querySelectorAll('[data-route]')] : []
    const active = small && panels.find(p=>p.dataset.route===item)
    const label = p => p.dataset.label || nameOf(p.dataset.route)
    document.querySelector('.tabs').hidden = small && !!tab
    $('trail').hidden = !small || !tab
    $('homeButton').hidden = !active
    $('homeButton').onclick = () => navigate()
    $('up').textContent = '‹ '+(active ? tab.textContent : '관리 홈')
    $('up').onclick = () => navigate(active ? group : '')
    $('notice').hidden = small && !!tab
    $('choices').hidden = !small || !tab || !!active
    $('choices').replaceChildren()
    for (const t of tabs) {
      t.setAttribute('aria-pressed',t===tab)
      $(t.dataset.tab).hidden = t!==tab || (small && !active)
    }
    for (const panel of panels) {
      panel.hidden = small && panel!==active
      if (panel===active && panel.tagName==='DETAILS') panel.open=true
      if (!$('choices').hidden) {
        const button=document.createElement('button')
        button.textContent=label(panel)
        button.onclick=()=>navigate(group,panel.dataset.route)
        $('choices').append(button)
      }
    }
    heading.textContent = active ? label(active) : small && tab ? tab.textContent : '운영 관리'
    document.title = heading.textContent+' | '+data.info.brand
    saveBar.hidden = small && !dirty && (!active || item==='inbox')
    if (tab?.dataset.tab==='intake' && (!small || item==='inbox')) inbox()
    window.scrollTo(0,0)
    heading.focus({preventScroll:true})
  }
  for (const tab of tabs) tab.onclick=()=>navigate(tab.dataset.tab)
  window.addEventListener('popstate',route)
  compact.addEventListener('change',route)
  function edit(index) {
    editing = index
    $('deleteLesson').hidden = index < 0
    $('repeatLabel').hidden = index >= 0
    $('repeat').checked = false
    const row = cal.rows(data)[index] || [cal.selected,'','','정상','']
    fields.forEach((key,i) => { $(key).value = row[i] })
    modal.querySelector('h2').textContent = index < 0 ? '수업 추가' : '수업 수정'
    modal.showModal()
  }
  function deleteLesson(index) {
    const rows = cal.rows(data)
    const [day,time,name] = rows[index]
    if (!confirm(day+' '+time+' · '+name+'\n이 날짜의 수업 한 건만 삭제할까요?')) return
    data.dates[day] = rows.filter((_,i) => i !== index)
    if (modal.open) modal.close()
    draw()
    change()
    status('삭제 대기 · 저장하면 반영됩니다.')
  }
  $('deleteLesson').onclick = () => deleteLesson(editing)
  const weeklyForm=$('weeklyForm')
  const week='일월화수목금토'
  for(const day of '월화수목금토일'){
    const label=document.createElement('label')
    label.innerHTML='<input type="checkbox" name="weekday" value="'+day+'"><span>'+day+'</span>'
    $('weekdays').append(label)
  }
  let weeklyIndex, weeklyMonth, additions=[]
  function editWeekly(index){
    weeklyIndex=index
    const rule=data.weekly[index]
    weeklyForm.querySelector('h2').textContent=rule?'고정 수업 수정':'고정 수업 추가'
    for(const el of weeklyForm.elements.weekday) el.checked=rule?.days.includes(el.value) || false
    for(const key of ['start','subject','description']) weeklyForm.elements[key].value=rule?.[key] || ''
    $('weeklyError').textContent=''
    $('weeklyDialog').showModal()
  }
  $('newWeekly').onclick=()=>editWeekly(-1)
  $('cancelWeekly').onclick=()=>$('weeklyDialog').close()
  weeklyForm.onsubmit=event=>{
    event.preventDefault()
    const form=new FormData(weeklyForm)
    const days=form.getAll('weekday').join('')
    const start=form.get('start')
    if(!days)return $('weeklyError').textContent='반복할 요일을 선택하세요.'
    const clash=data.weekly.find((r,i)=>i!==weeklyIndex && r.start===start && [...days].some(d=>r.days.includes(d)))
    if(clash)return $('weeklyError').textContent=start+'에 '+clash.subject+' 수업과 요일이 겹칩니다.'
    const rule={days,start,subject:form.get('subject').trim(),description:form.get('description').trim()}
    if(weeklyIndex<0)data.weekly.push(rule)
    else data.weekly[weeklyIndex]=rule
    $('weeklyDialog').close()
    change()
    showWeekly()
  }
  function showWeekly(){
    $('weeklyList').replaceChildren()
    data.weekly.forEach((rule,index)=>{
      const row=document.createElement('div')
      row.innerHTML='<strong></strong><button>수정</button><button>삭제</button>'
      row.firstChild.textContent=rule.days+' · '+rule.start+' '+rule.subject
      row.children[1].onclick=()=>editWeekly(index)
      row.children[2].onclick=()=>{
        if(!confirm(rule.subject+' 수업을 고정 시간표에서 삭제할까요? 달력에 적용한 수업은 유지됩니다.'))return
        data.weekly.splice(index,1)
        change()
        showWeekly()
      }
      $('weeklyList').append(row)
    })
    previewWeekly()
  }
  function updateCount(){
    const count=additions.filter(x=>x.check.checked).length
    $('applyWeekly').disabled=!count
    $('applyWeekly').textContent=Number(weeklyMonth.slice(5))+'월 달력에 '+count+'건 적용'
  }
  function previewWeekly(){
    const first=new Date(weeklyMonth+'-01T12:00:00Z')
    $('weeklyMonth').textContent=first.getUTCFullYear()+'년 '+(first.getUTCMonth()+1)+'월'
    const box=$('weeklyDates')
    box.replaceChildren()
    additions=[]
    let skipped=0
    for(const date=new Date(first);date.getUTCMonth()===first.getUTCMonth();date.setUTCDate(date.getUTCDate()+1)){
      const day=date.toISOString().slice(0,10)
      const weekday=week[date.getUTCDay()]
      const rows=cal.rows(data,day)
      const rules=data.weekly.filter(r=>r.days.includes(weekday)).sort((a,b)=>a.start.localeCompare(b.start))
      for(const rule of rules){
        const existing=rows.find(r=>r[1]===rule.start)
        const label=document.createElement('label')
        const check=document.createElement('input')
        check.type='checkbox'
        check.checked=!existing
        check.disabled=!!existing
        const title=day.slice(8)+'일 ('+weekday+') '+rule.start+' '+rule.subject
        label.append(check,title+(existing?' · 기존 '+existing[2]+' ('+existing[3]+') 유지':''))
        box.append(label)
        if(existing)skipped++
        else additions.push({check,day,rule})
      }
    }
    $('weeklyCount').textContent='추가 가능 '+additions.length+'건 · 같은 시간의 기존 수업 '+skipped+'건 유지'
    $('weeklyPreview').hidden=!data.weekly.length
    updateCount()
  }
  $('weeklyDates').onchange=updateCount
  function moveWeekly(delta){
    const d=new Date(weeklyMonth+'-01T12:00:00Z')
    d.setUTCMonth(d.getUTCMonth()+delta)
    weeklyMonth=d.toISOString().slice(0,7)
    previewWeekly()
  }
  $('prevWeekly').onclick=()=>moveWeekly(-1)
  $('nextWeekly').onclick=()=>moveWeekly(1)
  $('applyWeekly').onclick=()=>{
    const chosen=additions.filter(x=>x.check.checked)
    if(!chosen.length || !confirm($('weeklyMonth').textContent+'에 수업 '+chosen.length+'건을 추가할까요? 저장 후 홈페이지에 표시됩니다.'))return
    for(const {day,rule} of chosen){
      const rows=cal.rows(data,day)
      if(!rows.some(r=>r[1]===rule.start))
        data.dates[day]=[...rows,[day,rule.start,rule.subject,'정상',rule.description]]
    }
    cal.select(chosen[0].day)
    $('weekly').open=false
    draw()
    change()
    status(chosen.length+'건 추가 · 저장 전')
  }
  function draw() {
    weeklyMonth=cal.selected.slice(0,7)
    if($('weekly').open)previewWeekly()
    cal.draw($('calendar'),data,draw)
    $('selected').textContent = cal.label()
    const rows = cal.rows(data)
    $('rows').textContent = rows.length ? '' : '이 날짜에 등록된 수업이 없습니다.'
    rows.forEach(([day,time,name,state,memo],index) => {
      const row = document.createElement('div')
      row.innerHTML = '<strong></strong><div><b></b><small></small></div><span></span><div><button>수정</button><button>삭제</button></div>'
      row.querySelector('strong').textContent = time
      row.querySelector('b').textContent = name
      row.querySelector('small').textContent = memo
      row.querySelector('span').textContent = state
      const [modify,remove] = row.querySelectorAll('button')
      modify.onclick = () => edit(index)
      remove.setAttribute('aria-label',time+' '+name+' 삭제')
      remove.onclick = () => deleteLesson(index)
      $('rows').append(row)
    })
  }
  $('add').onclick = () => edit(-1)
  $('cancel').onclick = () => modal.close()
  $('lesson').onsubmit = event => {
    event.preventDefault()
    const row = fields.map(key => $(key).value.trim())
    if (!row[2]) return $('course').focus()
    const updates = {}
    const origin = cal.selected
    if (editing >= 0) updates[origin] = cal.rows(data).filter((_,i)=>i!==editing)
    let key = row[0]
    do {
      const list = updates[key] ?? cal.rows(data,key)
      if (list.some(r => r[1]===row[1])) return alert(key+' '+row[1]+'에 이미 수업이 있습니다.')
      updates[key] = [...list,[key,...row.slice(1)]]
      const next = new Date(key+'T00:00:00Z')
      next.setUTCDate(next.getUTCDate()+7)
      key = next.toISOString().slice(0,10)
    } while ($('repeat').checked && key.slice(0,7)===row[0].slice(0,7))
    Object.assign(data.dates,updates)
    cal.select(row[0])
    modal.close()
    draw()
    change()
  }
  async function start() {
    const snapshot = await load()
    data = snapshot.data
    data.weekly ??= []
    $('weekly').ontoggle=()=>{if($('weekly').open)showWeekly()}
    version = snapshot.version
    dirty = false
    $('title').value = data.title
    $('note').value = data.note
    $('login').hidden = true
    $('logout').hidden = !db
    $('editor').hidden = false
    $('notice').textContent = db ? '저장하면 변경한 모든 항목이 공개됩니다.' : '로컬 미리보기 · 이 컴퓨터에서만 변경 사항을 확인할 수 있습니다.'
    $('publish').textContent = db ? '저장 및 공개' : '미리보기 저장'
    $('publish').disabled = true
    showInfo()
    data.bulletins ??= []
    window.managePosts(data.bulletins,change)
    showText()
    data.specials ??= {}
    window.manageHolidays(data.specials,db,change)
    draw()
    status('')
    route()
  }
  $('reload').onclick = () => {
    if (!dirty || confirm('저장하지 않은 변경을 지우고 최신 내용을 불러올까요?')) location.reload()
  }
  $('publish').onclick = async () => {
    if (busy) return
    const info = data.info
    if (info.kakao && !window.kakaoLink(info.kakao)) {
      navigate('basic','location')
      return status('카카오톡 채널이나 오픈채팅의 https 링크를 확인하세요.')
    }
    if (data.bulletins.some(p=>!p.title.trim() || !p.body.trim() || !p.start || !p.end || p.end<p.start)) {
      navigate('bulletins','posts')
      return status('공지 제목과 내용, 게시 시작일과 종료일을 확인하세요.')
    }
    if (!/^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(info.email)) {
      navigate('intake','settings')
      document.querySelector('[data-info=email]').focus()
      return status('신청받을 이메일 주소를 확인해 주세요.')
    }
    for (const field of document.querySelectorAll('[data-info][required]')) {
      if (!field.value.trim()) {
        navigate(field.closest('#basic,#intake').id,field.closest('[data-route]').dataset.route)
        field.focus()
        return status('필수 항목을 입력하세요.')
      }
    }
    if (!/^\+?[0-9 -]+$/.test(info.phone) || !/^\d{8,15}$/.test(info.phone.replace(/\D/g,''))) return status('기본 정보에서 전화번호를 확인하세요.')
    for (const keys of [ayus.groups.programs,ayus.groups.guides]) {
      if (keys.some(k=>data.labels[k]==='') || new Set(keys.map(nameOf)).size!==keys.length) return status('수업명과 안내 제목의 빈칸이나 중복을 확인하세요.')
    }
    for(const id of Object.values(data.social)) {
      if (id && !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,63}$/.test(id)) return status('기본 정보 · SNS에서 계정명을 확인해 주세요.')
    }
    if (!data.title.trim()) return status('시간표 제목을 입력하세요.')
    for (const [id,value] of Object.entries(data.text)) {
      if (!['teacher','director'].includes(id) && !value.trim()) return status(ayus.descriptions[id][0]+' 설명을 입력하세요.')
    }
    if (busy) return
    busy = true
    $('editor').inert = true
    status('저장 중…')
    try {
      if (new Blob([JSON.stringify(data)]).size > 750000) return status('저장 용량을 초과했습니다. 특강 이미지를 기본 그림으로 변경해 주세요.')
      if (!await save(data,version)) return status('다른 변경이 있습니다. 작성 내용을 복사한 후 다시 불러오세요.')
      brand()
      version++
      dirty = false
      $('publish').disabled = true
      status(db ? '공개 완료' : '미리보기 저장 완료')
    } catch {
      status('저장 확인 실패 · 연결과 로그인 상태를 확인하세요.')
    } finally {
      busy = false
      $('editor').inert = false
    }
  }
  if (!db) return start()
  $('notice').textContent = '관리자 계정으로 로그인해 주세요.'
  $('login').hidden = false
  $('logout').onclick = async () => {
    if (dirty && !confirm('저장하지 않은 변경을 지우고 로그아웃할까요?')) return
    dirty = false
    await db.auth.signOut({scope:'local'})
    location.reload()
  }
  $('login').onsubmit = async event => {
    event.preventDefault()
    const [email,password,button] = $('login').elements
    button.disabled = true
    try {
      const result = await db.auth.signInWithPassword({email:email.value.trim(),password:password.value})
      password.value = ''
      if (result.error) throw result.error
      const {data:manager,error} = await db.from('ayus_managers').select('id').single()
      if (error || manager.id !== result.data.user.id) throw Error()
      await start()
    } catch {
      $('notice').textContent = '로그인 정보와 관리자 권한을 확인하세요.'
    } finally { button.disabled = false }
  }
}
