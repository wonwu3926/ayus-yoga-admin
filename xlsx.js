// Single-sheet XLSX. Inline strings preserve phone numbers and never execute formulas.
window.exportRequests=rows=>{
  const escape=value=>String(value).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const ns='http://schemas.openxmlformats.org/'
  const rel=ns+'officeDocument/2006/relationships'
  const sheet=ns+'spreadsheetml/2006/main'
  const type='application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const link=(kind,target)=>`<Relationships xmlns="${ns}package/2006/relationships"><Relationship Id="rId1" Type="${rel}/${kind}" Target="${target}"/></Relationships>`
  const data=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((val,j)=>
    `<c r="${String.fromCharCode(65+j)}${i+1}" t="inlineStr"><is><t xml:space="preserve">${escape(val)}</t></is></c>`).join('')+'</row>').join('')
  const cols=[23,15,20,17,36,45,16,45].map((w,i)=>`<col min="${i+1}" max="${i+1}" width="${w}" customWidth="1"/>`).join('')
  const files={
    '[Content_Types].xml':`<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/xl/workbook.xml" ContentType="${type}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${type}worksheet+xml"/></Types>`,
    '_rels/.rels':link('officeDocument','xl/workbook.xml'),
    'xl/workbook.xml':`<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="신청 내역" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels':link('worksheet','worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml':`<worksheet xmlns="${sheet}"><cols>${cols}</cols><sheetData>${data}</sheetData><autoFilter ref="A1:H${rows.length}"/></worksheet>`
  }
  // ZIP store mode, little-endian records.
  const encoder=new TextEncoder(), parts=[], directory=[]
  const u16=n=>[n&255,n>>>8&255]
  const u32=n=>[...u16(n),...u16(n>>>16)]
  let offset=0
  for(const [path,xml] of Object.entries(files)){
    const name=encoder.encode(path), bytes=encoder.encode(xml)
    let crc=-1
    for(const byte of bytes){
      crc^=byte
      for(let bit=0;bit<8;bit++) crc=(crc>>>1)^((crc&1)?0xedb88320:0)
    }
    const common=[20,0,0,0,0,0,0,0,33,0,...u32(~crc),...u32(bytes.length),...u32(bytes.length),...u16(name.length),0,0]
    const header=new Uint8Array([80,75,3,4,...common,...name])
    parts.push(header,bytes)
    directory.push(80,75,1,2,20,0,...common,...Array(10).fill(0),...u32(offset),...name)
    offset+=header.length+bytes.length
  }
  const count=Object.keys(files).length
  parts.push(new Uint8Array(directory),new Uint8Array([80,75,5,6,0,0,0,0,...u16(count),...u16(count),...u32(directory.length),...u32(offset),0,0]))
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob(parts,{type:type+'sheet'}))
  a.download='아유스_신청내역_'+holiday.today()+'.xlsx'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
