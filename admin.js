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
  for (const name of ayus.courses) $('courses').append(new Option(name,name))
  function showText() {
    for (const [group,keys] of Object.entries(ayus.groups)) {
      $(group).replaceChildren()
      for (const key of keys) {
        const [label,defaultText] = ayus.descriptions[key]
        const panel = document.createElement('div')
        panel.className = 'panel'
        const title = document.createElement('label')
        title.textContent = label
        const input = document.createElement('textarea')
        input.id = 'description-'+key
        input.rows = 4
        input.maxLength = 10000
        input.placeholder = label+' 설명을 입력해 주세요.'
        input.value = data.text[key] ?? defaultText
        input.oninput = () => {
          if (input.value === defaultText) delete data.text[key]
          else data.text[key] = input.value
          change()
        }
        title.append(input)
        panel.append(title)
        $(group).append(panel)
      }
    }
  }
  for (const key of ['note','title']) $(key).oninput = () => {
    data[key] = $(key).value
    change()
  }
  for (const tab of document.querySelectorAll('[data-tab]')) tab.onclick = () => {
    for (const el of document.querySelectorAll('[data-tab]')) {
      el.setAttribute('aria-pressed',el===tab)
      $(el.dataset.tab).hidden = el!==tab
    }
  }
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
    showText()
    draw()
    status('')
  }
  $('reload').onclick = () => {
    if (!dirty || confirm('저장하지 않은 변경을 지우고 최신 내용을 불러올까요?')) location.reload()
  }
  $('publish').onclick = async () => {
    if (!data.title.trim()) return status('시간표 제목을 입력하세요.')
    for (const [id,value] of Object.entries(data.text)) {
      if (!value.trim()) return status(ayus.descriptions[id][0]+' 설명을 입력하세요.')
    }
    if (busy) return
    busy = true
    $('editor').inert = true
    status('저장 중…')
    try {
      if (!await save(data,version)) return status('다른 변경이 있습니다. 작성 내용을 복사한 후 다시 불러오세요.')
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
