window.kakaoLink = value => {
  try {
    const url=new URL(value)
    if (url.protocol==='https:' && ['pf.kakao.com','open.kakao.com','kko.kakao.com'].includes(url.host)
        && url.pathname.length>1 && !url.username && !url.password) return url.href
  } catch {}
  return ''
}
window.displayLabel = (labels, key) => {
  const label = labels[key]
  return label && label !== ayus.legacyLabels[key] ? label : ayus.descriptions[key][0]
}

;(async () => {
  const page = document.body.dataset.page
  const admin = page === 'admin'
  const {url, publishableKey} = window.ayusConfig
  const local = !url && !publishableKey && ['localhost','127.0.0.1'].includes(location.hostname)
  const preview = local && location.port === (admin?'8782':'8781')
  const storageKey = 'ayus:' + new URL('.', location.href).pathname
  const message = text => {
    if (admin) document.querySelector('#notice').textContent = text
    else {
      const warning = document.querySelector('#warning') || document.createElement('p')
      warning.id = 'warning'
      warning.textContent = text
      document.querySelector('main').prepend(warning)
    }
  }
  const node = (tag, text) => {
    const el = document.createElement(tag)
    el.textContent = text
    return el
  }
  function render(data) {
    document.querySelector('#warning')?.remove()
    window.renderSocial(data.social)
    window.renderInfo(data)
    window.showPosts(data.bulletins || [])
    window.holiday.update(data.specials || {},data.info.email)
    if (!['schedule','contact'].includes(page) && !Object.hasOwn(ayus.descriptions,page)) return
    if (page === 'schedule') {
      document.querySelector('h1').textContent = data.title
      document.title = data.title + ' | ' + data.info.brand
      const list = document.createElement('div')
      list.className = 'week'
      if (data.note) list.append(node('p',data.note))
      const calendar = node('section','')
      monthView.draw(calendar,data,()=>render(data))
      list.append(calendar,node('h2',monthView.label()))
      const rows = monthView.rows(data)
      if (!rows.length) list.append(node('p','이 날짜에 등록된 수업이 없습니다.'))
      for (const [,time,name,state,memo] of rows) {
        const row = document.createElement('div')
        const info = node('div','')
        info.append(node('strong',name))
        if (memo) info.append(node('p',memo))
        row.append(node('time',time),info)
        if (state !== '정상') row.append(node('b',state))
        list.append(row)
      }
      document.querySelector('.page').replaceChildren(list)
    } else {
      const id = page === 'contact' ? 'registration' : page
      let text = data.text[id] ?? ayus.descriptions[id][1]
      if (id==='studio' || id==='about') text = text.replaceAll(ayus.info.street, data.info.street).replaceAll(ayus.info.name,data.info.name)
      if (page === 'teacher') {
        for (const role of ['director','teacher']) {
          const box=document.getElementById(role)
          const profile=(data.text[role] ?? ayus.descriptions[role][1]).trim()
          box.replaceChildren()
          if (!profile) box.append(node('p',ayus.descriptions[role][0]+'를 준비하고 있습니다.'))
          else for (const block of profile.split(/\n\s*\n/)) {
            const [name,...lines]=block.split('\n')
            box.append(node('h3',name),node('p',lines.join('\n')))
          }
        }
        return
      }
      if (ayus.subclasses[page]) {
        document.querySelector('.variants > p').textContent=text
        for (const el of document.querySelectorAll('[data-subclass]'))
          el.textContent=data.subclassNotes?.[el.dataset.subclass] || ''
        return
      }
      const fallback = '소개를 준비하고 있습니다.'
      const topic = document.querySelector('.topic')
      if (topic) {
        window.renderPolicy(topic,text,data.info.phone,page)
      } else document.querySelector('.page p').textContent = text || fallback
    }
  }
  const blank = {version:0, payload:{}}
  let db
  async function read() {
    if (preview) return (await fetch("/_preview",{cache:"no-store"})).json()
    if (local) return JSON.parse(localStorage.getItem(storageKey)) || blank
    const {data,error} = await db.from('ayus_site').select().eq('id',1).single()
    if (error) throw error
    return data
  }
  async function save(payload,version) {
    const next = {version:version+1,payload}
    if (preview) {
      const response = await fetch('/_preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(next)})
      if (response.status===409) return false
      if (!response.ok) throw Error()
      return true
    }
    if (local) {
      if ((await read()).version !== version) return false
      localStorage.setItem(storageKey,JSON.stringify(next))
      return true
    }
    const {data,error} = await db.from('ayus_site').update(next).eq('id',1).eq('version',version).select()
    if (error) throw error
    return data.length === 1
  }
  function unpack(row) {
    const value = {title:ayus.title, rows:ayus.rows, dates:{}, note:'', text:{}, ...row.payload}
    value.social = {...ayus.social, ...value.social}
    value.info = {...ayus.info, ...value.info}
    if(value.info.phone.replace(/\D/g,'')==='050713293926')value.info.phone=ayus.info.phone
    if (!/^[a-zA-Z0-9._+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(value.info.email)) value.info.email=ayus.info.email
    value.info.intake='form-email'
    value.labels ??= {}
    if (value.labels.rules === '수업 등록 및 수강규정') delete value.labels.rules
    if (value.title==='주간 시간표') value.title=ayus.title
    return value
  }
  if (!admin) render(unpack(blank))
  try {
    if (!local) {
      if (!url && !publishableKey) {
        if (admin) message('저장소 연결 전입니다. 로컬 시연은 미리보기 서버에서 열어 주세요.')
        return
      }
      if (!url || !publishableKey.startsWith('sb_publishable_')) throw Error()
      const {createClient} = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.95.3/+esm')
      db = createClient(url,publishableKey,{auth:{persistSession:false,detectSessionInUrl:false,autoRefreshToken:admin}})
    }
    if (admin) {
      await window.openEditor(db,async () => {
        const row = await read()
        return {version:row.version,data:unpack(row)}
      },save)
      return
    }
    let version = -1
    function accept(row) {
      if (row.version < version || (row.version === version && !document.querySelector('#warning'))) return
      render(unpack(row))
      version = row.version
    }
    async function refresh() {
      try { accept(await read()) }
      catch { message('최신 내용을 불러오지 못했습니다. 연결 후 다시 확인해 주세요.') }
    }
    if (preview) setInterval(() => { if (!document.hidden) refresh() },1000)
    else if (local) window.addEventListener('storage', refresh)
    else {
      db.channel('ayus-public').on('postgres_changes',
        {event:'UPDATE',schema:'public',table:'ayus_site'}, event => accept(event.new))
        .subscribe(status => { if (status === 'SUBSCRIBED') refresh() })
      setInterval(() => { if (!document.hidden) refresh() },60000)
    }
    window.addEventListener('pageshow',e => { if (e.persisted) refresh() })
    document.addEventListener('visibilitychange',() => { if (!document.hidden) refresh() })
    await refresh()
  } catch {
    message('저장소에 연결할 수 없습니다. 연결 설정과 인터넷 상태를 확인해 주세요.')
  }
})()
