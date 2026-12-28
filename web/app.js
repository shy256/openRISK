const $=id=>document.getElementById(id);
const types={pert:['PERT','最小值','众数','最大值'],fixed:['常量','数值'],uniform:['均匀','下限','上限'],normal:['正态','均值','标准差'],lognormal:['对数正态','ln 均值','ln 标准差'],tri:['三角','最小值','众数','最大值']};
let template,analysis,model,example,worker,snapshot,results=[],formula=false,dirty=false,last='';
const tabs=[$('inputTab'),$('outputTab')];
function showTab(active,focus=true){
 for(const tab of tabs){
  const selected=tab===active;
  tab.setAttribute('aria-selected',selected);
  tab.tabIndex=selected?0:-1;
  $(tab.getAttribute('aria-controls')).hidden=!selected
 }
 if(focus)active.focus()
}
for(const tab of tabs){
 tab.onclick=()=>showTab(tab);
 tab.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
  e.preventDefault();
  showTab(e.key==='Home'?tabs[0]:e.key==='End'?tabs[1]:tabs.find(t=>t!==tab))
 }
}
$('back').onclick=()=>showTab(tabs[0]);
const refreshText=bindText(document);
let message='';
function status(t,e=false){message=t;$('status').textContent=translateStatus(t);$('status').className=e?'error':''}
function stop(){$('empty').hidden=false;worker?.terminate();worker=null;$('run').textContent=tr('▶　运行模拟')}
function countOutputs(){
 $('count').textContent=english()?model.rows.filter(r=>r.out).length+' selected for display and CSV export. Customize reports on the Output tab.':
 '已勾选 '+model.rows.filter(r=>r.out).length+' 项用于查看和导出 CSV。可在输出页自定义报告。';
}
function reset(){
 countOutputs();
 $('report').hidden=true;$('empty').hidden=false;
 $('stability').replaceChildren();snapshot=analysis=null;sensitivityPanel($('sensitivity'),null);
 stop();results=[];$('summary').replaceChildren();$('pick').replaceChildren();$('chart').replaceChildren();$('interval').replaceChildren();
 $('word').disabled=$('print').disabled=$('export').disabled=true;
 status('模型已更新，请运行模拟。')
}
function change(){
 reset();dirty=true;
 try{localStorage.setItem('openrisk-v1',JSON.stringify(model))}catch{status('草稿保存失败，请手动保存模型',true)}
}
function set(m){
 if(!m||!Array.isArray(m.rows)||m.rows.length>100||!['mc','lhs'].includes(m.method)||m.rows.some(r=>!r||typeof r.id!=='string'||typeof r.name!=='string'||typeof r.out!=='boolean'||typeof r.kind!=='string'||(r.unit!=null&&typeof r.unit!=='string')||(r.kind==='expr'?typeof r.expr!=='string':!Object.hasOwn(types,r.kind)||!Array.isArray(r.p))))throw Error('模型格式无效');
 if(m.convergence!=null&&typeof m.convergence.enabled!=='boolean')throw Error('模型格式无效');
 for(const {source} of m.rows){
  if(source!=null&&(typeof source!=='object'||Array.isArray(source)||Object.values(source).some(v=>typeof v!=='string')))throw Error('模型格式无效')
 }
 model=structuredClone(m);
 const config={enabled:false,repeats:4,tolerance:1,probability:0.5,auto:true,...model.convergence};
 if(model.convergence)model.convergence=config;
 for(const key of ['enabled','repeats','tolerance','probability','auto']){
  const input=$('cv'+key[0].toUpperCase()+key.slice(1)),flag=input.type==='checkbox';
  if(flag)input.checked=config[key]===true;
  else input.value=config[key];
  input.oninput=()=>{
   config[key]=flag?input.checked:input.value===''?null:input.valueAsNumber;
   $('cvOptions').hidden=!config.enabled;
   model.convergence=config;change()
  }
 }
 $('cvOptions').hidden=!config.enabled;
 template=[example].find(t=>t&&t.rows.every(original=>model.rows.some(r=>r.id===original.id&&r.kind===original.kind)));
 formula=false;showTab(tabs[0],false);
 for(let id of ['title','n','seed','method']){
  $(id).value=id==='title'?displayField(model,id):model[id];$(id).oninput=()=>{model[id]=$(id).type==='number'?($(id).value===''?null:+$(id).value):$(id).value;change()}
 }
 last=model.rows.filter(r=>r.out).at(-1)?.id;render();change();dirty=false
}
function field(r,k,hint,number=false){
 const el=document.createElement('input');el.placeholder=hint;el.setAttribute('aria-label',hint);el.title=String(displayField(r,k)??hint);
 if(number){el.type='number';el.step='any'}
 el.value=displayField(r,k)??'';el.oninput=()=>{r[k]=number?(el.value===''?null:+el.value):el.value;el.title=el.value;change()};return el
}
function render(){
 $('detail').textContent=tr('悬停或选中一行查看完整内容');
 const rows=$('rows'),num=model.rows.filter(r=>r.kind==='expr').length;
 $('inputs').textContent=tr('输入变量')+'  '+(model.rows.length-num);$('formulas').textContent=tr('计算公式')+'  '+num;
 $('inputs').className=formula?'':'active';$('formulas').className=formula?'active':'';
 $('inputs').setAttribute('aria-pressed',!formula);$('formulas').setAttribute('aria-pressed',formula);
 $('add').textContent=formula?tr('＋ 添加公式'):tr('＋ 添加变量');
 rows.innerHTML='<div class="row head"><span>标识</span><span>名称</span><span>'+(formula?tr('单位'):tr('分布'))+'</span><span>'+(formula?tr('表达式'):tr('参数'))+'</span><span>输出</span></div>';
 bindText(rows)();
 for(const r of model.rows.filter(r=>(r.kind==='expr')===formula)){
  const row=document.createElement('div');row.className='row';row.append(field(r,'id',tr('标识')),field(r,'name',tr('变量名称')));
  if(formula){
   const f=field(r,'expr',tr('如 A * B'));f.className='formula';const cell=document.createElement('div'),open=document.createElement('button');
   cell.className='flex';open.className='quick';open.textContent=tr('快速输入');
   open.onclick=()=>openBuilder(r,f);cell.append(f,open);
   row.append(field(r,'unit',tr('单位')),cell)
  }else{
   const s=document.createElement('select'),p=document.createElement('div');p.className='flex';s.setAttribute('aria-label',tr('分布'));
   for(const k in types)s.add(new Option(tr(types[k][0]),k));s.value=r.kind;
   s.onchange=()=>{r.kind=s.value;r.p=types[r.kind].slice(1).map(()=>null);change();render()};
   types[r.kind].slice(1).forEach((t,i)=>{const label=document.createElement('label');label.textContent=tr(t);label.append(field(r.p,i,tr(t),true));p.append(label)});
   const fit=document.createElement('button');
   fit.className='quick fitOpen';fit.textContent=english()?'Fit data':'从数据拟合';
   fit.onclick=()=>openFit(r);const actions=document.createElement('div');actions.className='sourceActions';
   actions.append(fit,sourceButton(r));p.append(actions);
   row.append(s,p)
  }
  const out=document.createElement('input');out.type='checkbox';out.checked=r.out;out.title=tr('设为输出');out.onchange=()=>{r.out=out.checked;change()};
  const del=document.createElement('button');del.textContent='×';del.title=tr('删除该行');del.onclick=()=>{model.rows.splice(model.rows.indexOf(r),1);change();render()};
  const detail=()=>{$('detail').textContent=r.id+' · '+displayField(r,'name')+'　'+(formula?r.expr:r.p.map((v,i)=>tr(types[r.kind][i+1])+' '+(v??'—')).join('　'))};
  row.onfocusin=row.onmouseenter=detail;row.addEventListener('input',detail);
  const flag=document.createElement('label'),caption=document.createElement('span');
  flag.className='flag';caption.textContent=tr('输出');flag.append(out,caption);
  row.append(flag,del);rows.append(row)
 }
}
$('inputs').onclick=()=>{formula=false;render()};$('formulas').onclick=()=>{formula=true;render()};
$('add').onclick=()=>{
 let i=1;while(model.rows.some(r=>r.id==='X'+i))i++;
 model.rows.push({id:'X'+i,name:'',kind:formula?'expr':'pert',p:[0,.5,1],expr:'',out:formula});
 change();render();$('rows').lastChild.firstChild.focus()
}
const fmt=x=>x!==0&&(Math.abs(x)<.0001||Math.abs(x)>=1e12)?x.toExponential(4):x.toLocaleString('zh-CN',{maximumSignificantDigits:7});
function display(){
 last=$('pick').value;
 const res=results.find(r=>r.id===last);if(!res)return;
 const {lo,hi,bins,stats}=res,r=model.rows.find(x=>x.id===last);
 const scale=(r.unit==='元'||r.unit==='CNY')&&Math.abs(stats[0])>=1e8?1e8:1;
 const unit=scale>1?tr('亿元'):displayField(r,'unit')||'';
 const max=Math.max(...bins),v=x=>fmt(x/scale);
 let svg='<svg viewBox="0 0 540 220">';
 for(let i=0;i<=4;i++){
  const y=180-41*i;
  svg+='<path stroke="#e4eaf0" d="M48 '+y+'h480"/><text x="40" y="'+(y+4)+'" text-anchor="end" font-size="11">'+(25*i*max/snapshot.model.n).toFixed(1)+'%</text>'
 }
 bins.forEach((b,i)=>{
  let a=lo+(hi-lo)*i/48,c=lo+(hi-lo)*(i+1)/48,h=164*b/max;
  svg+='<rect x="'+(48+i*10)+'" y="'+(180-h)+'" width="9.5" height="'+h+'" fill="#0072b2"><title>'+v(a)+' ~ '+v(c)+' · '+b+(english()?' runs':' 次')+'</title></rect>'
 });
 if(hi>lo)svg+='<path stroke="#d55e00" stroke-width="2" stroke-dasharray="4 3" d="M'+(48+480*(stats[0]-lo)/(hi-lo))+' 10v170"/>';
 for(let i of (hi===lo?[2]:[0,1,2,3,4]))svg+='<text x="'+(48+i*120)+'" y="202" font-size="11" text-anchor="'+(i===0?'start':i===4?'end':'middle')+'">'+v(lo+(hi-lo)*i/4)+'</text>';
 $('chart').innerHTML='<div>'+svg+'</svg><div class="hint">纵轴为区间频率，虚线表示均值。悬停查看次数。</div></div><div class="chartStats"><small>模拟均值</small><div class="metric">'+v(stats[0])+' <small id="unit"></small></div><div class="numbers">'+['P5',tr('中位数'),'P95',tr('标准差'),tr('负值占比'),tr('模拟次数')].map((s,i)=>'<div><small>'+s+'</small><b>'+(i===5?fmt(snapshot.model.n):i===4?(100*stats[5]).toFixed(3)+'%':v(stats[i+1]))+'</b></div>').join('')+'</div></div>';
 bindText($('chart'))();
 $('unit').textContent=unit;
 mountInterval(res,scale,unit);
 renderConvergence($('stability'),snapshot,last);
 sensitivityPanel($('sensitivity'),analysis,Object.fromEntries(model.rows.map(r=>[r.id,displayField(r,'name')])),last,id=>{
  $('pick').value=id;display()
 });
 $('summary').replaceChildren();
 for(let x of results){
  let tr=$('summary').insertRow(),row=model.rows.find(r=>r.id===x.id);
  tr.className=last===x.id?'selected':'';
  for(let t of [row.id+'　'+displayField(row,'name'),displayField(row,'unit')||'—',...x.stats.slice(0,5).map(fmt),(x.stats[5]*100).toFixed(3)+'%'])tr.insertCell().textContent=t;
  tr.onclick=()=>{$('pick').value=x.id;display()}
 }
}
$('pick').onchange=display;
function showResults(){
 const chosen=new Set(model.rows.filter(r=>r.out).map(r=>r.id));
 $('scope').hidden=!chosen.size||chosen.size===snapshot.results.length;
 results=snapshot.results.filter(r=>!chosen.size||$('showAll').checked||chosen.has(r.id));
 analysis=Object.fromEntries(results.map(r=>[r.id,snapshot.analysis[r.id]]));
 const pick=$('pick');
 pick.replaceChildren();
 for(const x of results){
  const r=model.rows.find(r=>r.id===x.id);
  pick.add(new Option(x.id+' · '+displayField(r,'name'),x.id))
 }
 pick.value=results.some(r=>r.id===last)?last:results.at(-1).id;
 display()
}
$('showAll').onchange=showResults;
function run(openOutput=true){
 if(worker){reset();status('已停止');return}
 reset();$('empty').hidden=true;status('正在模拟…');$('run').textContent=tr('■　停止模拟');
 const w=worker=new Worker('worker.js'),start=performance.now();
 w.onerror=e=>{stop();status(e.message,true)};
 w.onmessage=({data})=>{
  if(w!==worker)return;
  if(data.progress){
   const {n,index,repeats}=data.progress;
   return status('收敛检查 · '+fmt(n)+' × '+index+'/'+repeats)
  }
  stop();if(data.error)return status(data.error,true);
  data.results.forEach(initInterval);
  snapshot={model:{...model,n:data.convergence?.history.at(-1).n??model.n},...data};
  researchControls();$('showAll').checked=false;
  status('已完成 · '+fmt(snapshot.model.n)+' 次 · '+((performance.now()-start)/1000).toFixed(2)+' 秒');
  $('word').disabled=$('print').disabled=$('export').disabled=false;showResults();
  $('report').hidden=false;$('empty').hidden=true;
  if(openOutput)showTab(tabs[1])
 };w.postMessage(model)
}
$('run').onclick=()=>run();
bindReport(()=>{
 if($('outputPanel').hidden||!snapshot||$('word').disabled)return null;
 return {...snapshot,options:reportOptions(),model:{...snapshot.model,title:$('title').value,rows:model.rows.map(r=>({...r,name:displayField(r,'name'),unit:displayField(r,'unit')}))}}
});
function download(text,ext){
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text]));a.download=($('title').value||tr('模型'))+'.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
$('save').onclick=()=>{download(JSON.stringify(model,null,2),'json');dirty=false};
function resultsCSV(items){
 let lines=[tr('标识,名称,单位,均值,P5,中位数,P95,标准差,负值比例')];
 const quote=s=>'"'+String(s).replace(/^\s*[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
 for(const x of items){const r=model.rows.find(r=>r.id===x.id);lines.push([x.id,quote(displayField(r,'name')),quote(displayField(r,'unit')||''),...x.stats].join(','))}
 return '\ufeff'+lines.join('\r\n')
}
$('export').onclick=()=>download(resultsCSV(results),'csv')
const replaceOK=()=>!dirty||confirm(tr('当前草稿将被替换，是否继续？'));
$('blank').onclick=()=>{if(replaceOK())set({title:tr('新模型'),n:10000,seed:42,method:'lhs',rows:[]})};
$('demo').onclick=()=>{if(replaceOK()){set(example);run()}};
$('load').onclick=()=>$('file').click();
$('file').onchange=async()=>{
 const f=$('file').files[0];$('file').value='';if(!f||!replaceOK())return;
 try{
  if(f.size>64000000)throw Error('文件超过 64 MB');
  set(JSON.parse(await f.text()));run()
 }catch(e){status('导入失败 · '+e.message,true)}
};
// Localize only unchanged built-in fields. Keep the saved model and sampled data intact.
function displayField(row,key){
 const value=row[key];
 if(!english()||!template||!['name','unit','title'].includes(key))return value;
 const original=row===model?template:template.rows.find(r=>r.id===row.id);
 return original && original[key]===value?tr(value):value
}
function refreshLanguage(){
 refreshText();
 $('language').textContent=english()?'中文':'English';
 $('language').lang=english()?'zh':'en';
 if(!model)return;
 $('title').value=displayField(model,'title');
 $('run').textContent=tr(worker?'■　停止模拟':'▶　运行模拟');
 $('status').textContent=translateStatus(message);
 countOutputs();render();
 if(snapshot){researchControls(true);showResults()}
}
$('language').onclick=()=>{
 const lang=english()?'zh':'en';
 document.documentElement.lang=lang;
 try{localStorage.setItem('openrisk-lang',lang)}catch{}
 refreshLanguage()
};
try{if(localStorage.getItem('openrisk-lang')==='en')document.documentElement.lang='en'}catch{}
refreshLanguage();
(async()=>{
 example=await (await fetch('example.json')).json();
 try{const saved=localStorage.getItem('openrisk-v1');set(saved?JSON.parse(saved):example);dirty=!!saved}catch{set(example)}
 if(model.rows.some(r=>r.out||r.kind==='expr'))run(false)
})();
