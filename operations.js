window.managePosts=(posts,change)=>{
  const box=document.getElementById('posts')
  const draw=()=>{
    box.replaceChildren()
    if(!posts.length) box.textContent='등록된 공지가 없습니다.'
    posts.forEach(post=>{
      const panel=document.createElement('details')
      panel.innerHTML=`<summary></summary><label>제목<input name="title" maxlength="70"></label>
        <label>상세 내용<textarea name="body" rows="5" maxlength="3000"></textarea></label>
        <div class="pair"><label>게시 시작일<input name="start" type="date"></label>
        <label>게시 종료일<input name="end" type="date"></label></div>
        <label><input type="checkbox" name="urgent"> 긴급 공지</label><button>공지 삭제</button>`
      const caption=()=>{
        const today=holiday.today()
        const state=today<post.start?'예정':today>post.end?'종료':'게시 중'
        panel.querySelector('summary').textContent=(post.urgent?'긴급 · ':'')+state+' | '+(post.title || '새 공지')+' · '+post.start+' ~ '+post.end
      }
      caption()
      for(const input of panel.querySelectorAll('[name]')){
        const prop=input.type==='checkbox'?'checked':'value'
        input[prop]=post[input.name]
        input.oninput=()=>{post[input.name]=input[prop];caption();change()}
      }
      panel.querySelector('button').onclick=()=>{
        if(confirm('이 공지를 삭제할까요? 저장 및 공개 후 반영됩니다.')){
          posts.splice(posts.indexOf(post),1);draw();change()
        }
      }
      box.append(panel)
    })
  }
  draw()
  document.getElementById('newPost').onclick=()=>{
    posts.unshift({id:crypto.randomUUID(),title:'',body:'',start:holiday.today(),end:holiday.today(),urgent:false})
    draw();change()
    box.firstChild.open=true
    box.querySelector('input').focus()
  }
}

window.manageRequests=db=>{
  const $=id=>document.getElementById(id)
  const box=$('requests'), search=$('searchRequests'), filter=$('filterRequests')
  const status=text=>{$('requestStatus').textContent=text}
  const states=['신규 접수','상담 중','등록 완료','취소']
  const date=new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Seoul',dateStyle:'short',timeStyle:'short'})
  const format=r=>date.format(new Date(r.created_at))
  const drafts=new Map()
  let rows=[], visible=[], loaded=false, busy=false
  for(const state of states) filter.add(new Option(state,state))
  function setBusy(value){
    busy=value
    box.inert=value
    for(const el of [search,filter,$('getRequests')]) el.disabled=value
    $('export').disabled=value || !visible.length
  }
  function render(){
    const q=search.value.trim().toLowerCase().replace(/[\s-]/g,'')
    visible=rows.filter(r=>(!filter.value || r.status===filter.value) &&
      [r.name,r.phone,r.course,r.kind].some(s=>s.toLowerCase().replace(/[\s-]/g,'').includes(q)))
    status('신청 '+visible.length+'건'+(drafts.size?' · 저장 전 변경 '+drafts.size+'건':''))
    $('export').disabled=!visible.length
    box.innerHTML='<div class="requestLine titles"><span>신청일</span><span>신청자</span><span>연락처</span><span>신청 내용</span><span>처리 상태</span></div>'
    for(const r of visible){
      const card=document.createElement('div')
      card.className='requestCard'
      card.innerHTML=`<div class="requestLine"><time></time><button class="person" aria-expanded="false"></button><a></a>
        <span></span><select aria-label="처리 상태"></select></div>
        <div class="notes" hidden><p></p><label>상담 메모<textarea rows="3" maxlength="2000"></textarea></label>
        <button class="btn">저장</button><button class="remove">삭제</button></div>`
      const line=card.firstChild, notes=card.lastChild
      const [time,person,phone,course,select]=line.children
      time.textContent=format(r).split(' ')[0]
      person.textContent=r.name+' ⌄'
      phone.href='tel:'+r.phone.replace(/[^+0-9]/g,'')
      phone.textContent=r.phone.replace(/^(010)(\d{4})(\d{4})$/,'$1-$2-$3')
      course.textContent=r.kind+' · '+r.course
      const input=notes.querySelector('textarea')
      const draft=drafts.get(r.id) || r
      input.value=draft.memo
      notes.firstChild.textContent=format(r)+' 접수\n'+(r.message || '추가 문의 없음')
      const guardian=r.consent?.guardian
      let verified
      if (guardian) {
        course.textContent+=r.guardian_verified_at?' · 대리인 확인 완료':' · 대리인 확인 필요'
        const label=document.createElement('label')
        verified=document.createElement('input')
        verified.type='checkbox'
        verified.checked=draft.verified ?? !!r.guardian_verified_at
        label.className='guardianCheck'
        label.append(verified,document.createTextNode('법정대리인 '+guardian.name+' ('+guardian.phone+')에게 직접 연락해 동의를 확인했습니다.'))
        notes.insertBefore(label,input.parentElement)
      }
      if(Array.isArray(r.consent?.choices)){
        const details=document.createElement('details')
        const summary=document.createElement('summary')
        summary.textContent='접수 당시 약관과 동의 내역'
        details.append(summary)
        for(const item of r.consent.choices){
          if(!item)continue
          const text=document.createElement('p')
          text.textContent=item.title+' · '+(item.accepted?'동의':'미동의')+'\n'+item.text
          details.append(text)
        }
        notes.insertBefore(details,input.parentElement)
      }
      const expand=open=>{
        notes.hidden=!open
        person.setAttribute('aria-expanded',String(open))
      }
      person.onclick=()=>expand(notes.hidden)
      for(const state of states)select.add(new Option(state,state))
      select.value=draft.status
      select.dataset.state=select.selectedIndex
      if(drafts.has(r.id)) expand(true)
      select.onchange=input.oninput=()=>{
        select.dataset.state=select.selectedIndex
        expand(true)
        drafts.set(r.id,{status:select.value,memo:input.value,verified:verified?.checked})
        status('변경한 신청의 저장 버튼을 눌러 주세요.')
      }
      if(verified)verified.onchange=select.onchange
      async function commit(remove){
        if(!remove && guardian && !verified.checked && select.value==='등록 완료')
          return status('먼저 법정대리인에게 연락해 동의를 확인해 주세요.')
        if(busy || (remove && !confirm('이 신청과 상담 메모를 영구 삭제할까요? 수신한 이메일은 남습니다.')))return
        setBusy(true)
        try{
          const table=db.from('ayus_requests')
          const changes={status:select.value,memo:input.value,revision:crypto.randomUUID()}
          if(guardian)changes.guardian_verified_at=verified.checked?(r.guardian_verified_at || new Date().toISOString()):null
          const query=remove?table.delete():table.update(changes)
          const {error}=await query.eq('id',r.id).eq('revision',r.revision).select('id').single()
          if(error)throw error
          if(remove)rows=rows.filter(item=>item!==r)
          else Object.assign(r,changes)
          drafts.delete(r.id)
          render()
          status(remove?'신청을 삭제했습니다.':'신청 상태와 메모를 저장했습니다.')
        }catch{status('변경하지 못했습니다. 다른 기기의 수정 여부와 연결을 확인하세요.')}
        finally{setBusy(false)}
      }
      notes.querySelector('.btn').onclick=()=>commit(false)
      notes.querySelector('.remove').onclick=()=>commit(true)
      box.append(card)
    }
  }
  search.oninput=filter.onchange=()=>{if(loaded)render()}
  $('export').onclick=()=>window.exportRequests([
    ['신청일시','신청자','연락처','신청 유형','수업','문의 내용','처리 상태','상담 메모'],
    ...visible.map(r=>[format(r),r.name,r.phone,r.kind,r.course,r.message.split('[건강정보 수집 동의]')[0].trimEnd(),r.status,r.memo])
  ])
  window.addEventListener('beforeunload',e=>{if(drafts.size){e.preventDefault();e.returnValue=''}})
  async function load(force=false){
    if(!db)return status('관리자 로그인 후 신청 내역을 확인할 수 있습니다.')
    if(busy || (!force && drafts.size))return
    if(drafts.size && !confirm('저장하지 않은 상담 메모와 상태 변경을 지울까요?'))return
    setBusy(true)
    status('불러오는 중…')
    try{
      const items=[]
      while(true){
        const {data,error}=await db.from('ayus_requests').select('id,created_at,name,phone,kind,course,message,status,memo,revision,consent,guardian_verified_at')
          .order('created_at',{ascending:false}).order('id').range(items.length,items.length+499)
        if(error)throw error
        items.push(...data)
        if(data.length<500)break
      }
      rows=items
      drafts.clear()
      loaded=true
      render()
    }catch{status('신청 내역을 불러오지 못했습니다. 연결과 관리자 권한, requests.sql 적용 여부를 확인하세요.')}
    finally{setBusy(false)}
  }
  $('getRequests').onclick=()=>load(true)
  return load
}
