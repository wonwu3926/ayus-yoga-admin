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
  const nameOf = key => data.labels[key] || ayus.descriptions[key][0]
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
        if (key==='formId') data.info[key] = data.info[key].replace(/^https:\/\/formspree\.io\/f\//,'').replace(/\/$/,'')
        $('mailSettings').hidden = data.info.intake !== 'email'
        change()
      }
    }
    $('mailSettings').hidden = data.info.intake !== 'email'
    brand()
    courseOptions()
  }
  async function inbox(show=true) {
    const box = $('requests')
    if (!db) {
      box.textContent='관리자 접수함은 Supabase 연결 후 사용할 수 있습니다.'
      return false
    }
    try {
      const {data:items,error} = await db.from('ayus_requests').select('*').order('created_at',{ascending:false})
      if (error) throw error
      if (!show) return true
      box.textContent = items.length ? '' : '접수된 신청이 없습니다.'
      for (const item of items) {
        const card = document.createElement('article')
        const title = document.createElement('strong')
        title.textContent = (item.done?'처리 완료':'신규')+' · '+item.kind+' · '+item.name
        const text = document.createElement('p')
        text.textContent = [item.phone,item.course,item.message,new Date(item.created_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})].join('\n')
        card.append(title,text)
        for (const remove of [false,true]) {
          const button = document.createElement('button')
          button.textContent = remove?'삭제':item.done?'다시 열기':'처리 완료'
          button.onclick = async () => {
            if (remove && !confirm('이 신청을 영구 삭제할까요?')) return
            button.disabled=true
            const table = db.from('ayus_requests')
            const query = remove ? table.delete() : table.update({done:!item.done})
            const {error} = await query.eq('id',item.id).select('id').single()
            if (error) {
              button.disabled=false
              status('신청 변경에 실패했습니다.')
            } else await inbox()
          }
          card.append(button)
        }
        box.append(card)
      }
      return true
    } catch {
      box.textContent='접수함 연결을 확인하세요. 최초 설정 시 requests.sql 실행이 필요합니다.'
      return false
    }
  }
  $('getRequests').onclick = () => inbox()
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
    if (tab?.dataset.tab==='specials' && (!small || item==='roster')) $('event-refresh').click()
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
  function draw() {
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
    for (const field of document.querySelectorAll('[data-info][required]')) {
      if (!field.value.trim()) {
        navigate(field.closest('#basic,#intake').id,field.closest('[data-route]').dataset.route)
        field.focus()
        return status('필수 항목을 입력하세요.')
      }
    }
    if (!/^\+?[0-9 -]+$/.test(info.phone) || !/^\d{8,15}$/.test(info.phone.replace(/\D/g,''))) return status('기본 정보에서 전화번호를 확인하세요.')
    if (info.formId && !/^[a-zA-Z0-9_-]{4,64}$/.test(info.formId)) return status('신청 관리에서 Formspree 주소 또는 ID를 확인하세요.')
    if (info.intake==='email' && !info.formId) return status('신청 관리에서 Formspree 폼 주소를 입력하세요.')
    for (const keys of [ayus.groups.programs,ayus.groups.guides]) {
      if (keys.some(k=>data.labels[k]==='') || new Set(keys.map(nameOf)).size!==keys.length) return status('수업명과 안내 제목의 빈칸이나 중복을 확인하세요.')
    }
    for(const id of Object.values(data.social)) {
      if (id && !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,63}$/.test(id)) return status('기본 정보 · SNS에서 계정명을 확인해 주세요.')
    }
    if (!data.title.trim()) return status('시간표 제목을 입력하세요.')
    for (const [id,value] of Object.entries(data.text)) {
      if (id!=='teacher' && !value.trim()) return status(ayus.descriptions[id][0]+' 설명을 입력하세요.')
    }
    if (busy) return
    busy = true
    $('editor').inert = true
    status('저장 중…')
    try {
      if (new Blob([JSON.stringify(data)]).size > 750000) return status('저장 용량을 초과했습니다. 특강 이미지를 기본 그림으로 변경해 주세요.')
      if (db && Object.values(data.specials).some(event=>event.state==='open') && window.holidayChanged) {
        const {error} = await db.from('ayus_special_requests').select('id').limit(1)
        if (error) return status('특강 접수함 연결이 필요합니다. special.sql을 먼저 적용해 주세요.')
      }
      if (info.intake==='inbox' && !await inbox(false)) return status('접수함을 먼저 연결하거나 접수를 중지해 주세요.')
      if (!await save(data,version)) return status('다른 변경이 있습니다. 작성 내용을 복사한 후 다시 불러오세요.')
      brand()
      version++
      window.holidayChanged = false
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
