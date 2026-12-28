function sampleCSV(text){
 const rows=[];
 let row=[],field='',quoted=false;
 for(let i=0;i<text.length;i++){
  const c=text[i];
  if(c==='"'){
   if(quoted&&text[i+1]==='"'){field+='"';i++}
   else if(!quoted&&field)throw Error();
   else quoted=!quoted
  }else if(!quoted&&(c===','||c==='\r'||c==='\n')){
   row.push(field);field='';
   if(c!==','){
    rows.push(row);row=[];
    if(c==='\r'&&text[i+1]==='\n')i++
   }
  }else field+=c
 }
 if(quoted)throw Error();
 if(row.length||field||text.endsWith('"'))rows.push([...row,field]);
 return rows
}
async function sampleSheets(file){
 if(file.size>10*1024**2)throw Error();
 if(/\.csv$/i.test(file.name)){
  const rows=sampleCSV(await file.text());
  return [{name:'CSV',read:()=>rows}]
 }
 if(!/\.xlsx$/i.test(file.name))throw Error();
 let total=0;
 const zip=fflate.unzipSync(new Uint8Array(await file.arrayBuffer()),{filter:f=>{
  if(!/^xl\/(workbook|_rels\/workbook\.xml\.rels|sharedStrings|worksheets\/sheet\d+)(\.xml)?$/.test(f.name))return false;
  total+=f.originalSize;
  if(total>32*1024**2)throw Error();
  return true
 }});
 function xml(key){
  if(!zip[key])throw Error();
  const doc=new DOMParser().parseFromString(fflate.strFromU8(zip[key]),'application/xml');
  if(doc.querySelector('parsererror'))throw Error();
  return doc
 }
 const shared=zip['xl/sharedStrings.xml']?Array.from(xml('xl/sharedStrings.xml').querySelectorAll('si'),s=>s.textContent):[];
 const rels=new Map(Array.from(xml('xl/_rels/workbook.xml.rels').querySelectorAll('Relationship'),r=>[r.getAttribute('Id'),r.getAttribute('Target')]));
 return Array.from(xml('xl/workbook.xml').querySelectorAll('sheet'),s=>{
  const target=rels.get(s.getAttribute('r:id'));
  return {name:s.getAttribute('name'),read(){
   const rows=[];
   for(const cell of xml(target.startsWith('/')?target.slice(1):'xl/'+target).querySelectorAll('sheetData c')){
    const [,letters,num]=/^([A-Z]+)(\d+)$/.exec(cell.getAttribute('r'));
    let col=0;
    for(const letter of letters)col=26*col+letter.charCodeAt(0)-64;
    if(col>16384||num>1048576)throw Error();
    const type=cell.getAttribute('t'),v=cell.querySelector('v')?.textContent;
    const value=cell.querySelector('f')?'#formula':type==='s'?shared[v]:
      type==='inlineStr'?cell.textContent:type==='b'?'#boolean':v;
    if(value!=null)(rows[num-1]??=[])[col-1]=value
   }
   return rows
  }}
 })
}
function sampleQuality(rows,col,header){
 const values=[];
 let missing=0,invalid=0;
 for(let i=header?1:0;i<rows.length;i++){
  const v=rows[i]?.[col]?.trim();
  if(!v)missing++;
  else if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v)||!Number.isFinite(+v))invalid++;
  else values.push(+v)
 }
 values.sort((a,b)=>a-b);
 return {values,missing,invalid,ties:values.length-new Set(values).size}
}
