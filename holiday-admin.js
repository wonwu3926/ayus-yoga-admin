window.manageHolidays = (events,db,change) => {
  const $=id=>document.getElementById(id)
  const {poster,state,season,today}=window.holiday
  const picker=$('event-filter')
  function button(label,fn) {
    const b=document.createElement('button')
    b.type='button'
    b.textContent=label
    b.onclick=fn
    return b
  }
  function changed() {
    window.holidayChanged=true
    change()
    list()
  }
  function list() {
    const old=picker.value
    picker.replaceChildren(new Option('전체 특강',''))
    $('events').textContent=Object.keys(events).length?'':'등록된 특강이 없습니다. 특강 추가에서 여름방학 또는 겨울방학을 선택하세요.'
    for(const [id,e] of Object.entries(events).sort((a,b)=>b[1].start.localeCompare(a[1].start))) {
      const row=document.createElement('article')
      row.className='panel event'
      row.innerHTML='<h3></h3><p></p>'
      row.firstChild.textContent=season(e)+' · '+e.title+' · '+state(e)
      row.lastChild.textContent='접수 '+e.start+' ~ '+e.end+'　정원 '+e.capacity+'명'
      picker.add(new Option(e.title+' · '+e.first,id))
      row.append(button('수정',()=>edit(id)),button('복사',()=>edit(null,e)),
        button(e.state==='open'?'마감':'모집 열기',()=>{
          if(e.state!=='open' && today()>e.end) return alert('접수 기간이 지났습니다. 일정을 수정하거나 복사하세요.')
          e.state=e.state==='open'?'closed':'open'
          changed()
        }),
        button('삭제',()=>{
          if(confirm(e.title+' 특강을 삭제할까요? 신청자 명단은 별도로 보관됩니다.')) {
            delete events[id]
            changed()
          }
        }))
      $('events').append(row)
    }
    picker.value=old
    if (picker.selectedIndex<0) picker.selectedIndex=0
  }
  const editor=document.createElement('dialog')
  editor.id='holiday-editor'
  document.body.append(editor)
  editor.innerHTML=`<form>
    <div class="bar"><h2>방학 특강</h2><button type="button" aria-label="닫기">×</button></div>
    <div class="holiday-columns"><div>
    <label>테마<select name="theme"><option value="summer">여름방학</option><option value="winter">겨울방학</option></select></label>
    <label>특강명<input required maxlength="50" name="title"></label>
    <label>접수 상태<select name="state"><option value="hidden">비공개</option><option value="open">기간에 맞춰 모집</option><option value="closed">모집 마감</option></select></label>
    <div class="pair"><label>팝업 시작<input type="date" name="show" required></label><label>팝업 종료<input type="date" name="hide" required></label></div>
    <div class="pair"><label>접수 시작<input type="date" name="start" required></label><label>접수 종료<input type="date" name="end" required></label></div>
    <div class="pair"><label>수업 시작<input type="date" name="first" required></label><label>수업 종료<input type="date" name="last" required></label></div>
    <div class="pair"><label>정원 (명)<input type="number" min="1" max="1000" name="capacity" required></label>
    <label>수강료<input name="fee" placeholder="예) 15만 원" maxlength="40" required></label></div>
    <label>특강 설명<textarea name="description" rows="4" maxlength="3000" placeholder="대상, 요일, 수업 시간, 준비물 등"></textarea></label>
    <label>대표 이미지 (선택)<input type="file" accept="image/jpeg,image/png,image/webp"></label>
    <button type="button" id="default-art">기본 일러스트 사용</button>
    </div><div><h3>상세 화면 미리보기</h3><div id="sample"></div></div></div>
    <p>한국 시간 기준으로 종료일까지 포함합니다. 적용 후 저장 및 공개를 눌러 주세요.</p>
    <div class="bar"><button type="button" id="cancel-special">취소</button><button class="btn" type="submit">특강에 적용</button></div>
    </form>`
  const form=editor.querySelector('form')
  const file=form.querySelector('[type=file]')
  const submit=form.querySelector('[type=submit]')
  const names=[...form.elements].filter(el=>el.name)
  let key,art
  const values=()=>({...Object.fromEntries(names.map(el=>[el.name,el.value.trim()])),image:art})
  function preview() { $('sample').replaceChildren(poster(values(),true)) }
  function edit(id,copy) {
    key=id
    form.reset()
    const source=events[id] || copy || {theme:'summer',title:'키즈 플라잉 요가',state:'hidden'}
    for(const el of names) el.value=source[el.name] || ''
    if(copy) form.elements.state.value='hidden'
    art=source.image || ''
    preview()
    editor.showModal()
    editor.scrollTop=0
  }
  $('new-special').onclick=()=>edit(null)
  $('cancel-special').onclick=editor.querySelector('button').onclick=()=>editor.close()
  form.oninput=preview
  $('default-art').onclick=()=>{art='';file.value='';preview()}
  file.onchange=async()=>{
    if(!file.files.length)return
    submit.disabled=true
    file.disabled=true
    const original=file.files[0]
    try {
      const pic=await createImageBitmap(original)
      const canvas=document.createElement('canvas')
      const scale=Math.min(1,960/Math.max(pic.width,pic.height))
      canvas.width=pic.width*scale
      canvas.height=pic.height*scale
      canvas.getContext('2d').drawImage(pic,0,0,canvas.width,canvas.height)
      pic.close()
      const url=canvas.toDataURL('image/jpeg',0.73)
      if (url.length>200000) throw Error()
      if(file.files[0]===original) art=url
    } catch {alert('이미지를 읽을 수 없거나 용량이 너무 큽니다. 작은 사진을 선택하세요.');file.value=''}
    finally {submit.disabled=false;file.disabled=false;preview()}
  }
  form.onsubmit=ev=>{
    ev.preventDefault()
    const e=values()
    if(!e.title || !e.fee) return alert('특강명과 수강료를 입력하세요.')
    if(e.show>e.hide || e.start>e.end || e.first>e.last || e.show>e.start || e.hide>e.end)
      return alert('각 시작일과 종료일을 확인해 주세요. 팝업은 접수 시작일 이전 또는 당일에 열고, 접수 종료일까지 닫아 주세요.')
    events[key || crypto.randomUUID()]=e
    editor.close()
    changed()
  }
  async function roster() {
    const root=$('roster')
    if (!db) {root.textContent='저장소 연결 후 신청자를 확인할 수 있습니다.';return}
    root.textContent='명단을 불러오고 있습니다.'
    let query=db.from('ayus_special_requests').select('*').order('created_at',{ascending:false})
    if(picker.value) query=query.eq('special_id',picker.value)
    const {data,error}=await query
    if(error) {root.textContent='특강 접수함 연결이 필요합니다.';return}
    root.textContent='총 '+data.length+'명'
    for(const item of data) {
      const row=document.createElement('article')
      const text=document.createElement('p')
      text.textContent=[item.title,item.guardian_name+' · '+item.contact,item.message,new Date(item.created_at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}),item.done?'확인 완료':'신규 신청'].filter(Boolean).join('\n')
      row.append(text)
      for(const remove of [false,true]) row.append(button(remove?'삭제':item.done?'다시 열기':'확인 완료',async()=>{
        if(remove && !confirm('신청 내역을 삭제하고 한 자리를 비울까요?')) return
        const table=db.from('ayus_special_requests')
        const {error}=await (remove?table.delete():table.update({done:!item.done})).eq('id',item.id).select('id').single()
        if(error) alert('처리하지 못했습니다. 다시 확인해 주세요.')
        else roster()
      }))
      root.append(row)
    }
  }
  picker.onchange=$('event-refresh').onclick=roster
  list()
}
