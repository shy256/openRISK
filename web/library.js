(()=>{
 const key='openrisk-library-v1',dialog=$('vault'),groups=$('localModels'),versions=$('localVersions');
 let raw,items=[],activeGroup='',activeVersion='';
 const selected=()=>items.find(item=>item.name===groups.value);
 const entry=()=>versions.value?selected()?.instances.find(item=>item.name===versions.value):selected();
 function notice(text='',error=false){
  $('vaultMessage').textContent=tr(text);
  $('vaultMessage').className=error?'error':''
 }
 function listVersions(name=''){
  const group=selected();
  versions.replaceChildren(new Option(tr('基础模型'),''));
  for(const item of group?.instances||[])versions.add(new Option(item.name,item.name));
  versions.value=name;
  if(versions.selectedIndex<0)versions.selectedIndex=0;
  versions.disabled=$('openLocal').disabled=$('removeLocal').disabled=$('storeInstance').disabled=!group;
  notice()
 }
 function listModels(name,version){
  groups.replaceChildren();
  for(const item of items)groups.add(new Option(item.name,item.name));
  if(!items.length)groups.add(new Option(tr('暂无模型'),''));
  groups.disabled=!items.length;
  groups.value=name;
  if(groups.selectedIndex<0)groups.selectedIndex=0;
  listVersions(version)
 }
 function unavailable(){
  notice('模型库不可用，请检查浏览器存储权限或空间，或下载 JSON。',true)
 }
 $('library').onclick=()=>{
  dialog.showModal();
  $('storeModel').disabled=true;
  try{
   raw=localStorage.getItem(key);
   items=JSON.parse(raw??'[]');
   if(!Array.isArray(items)||items.some(g=>!g?.name||!Array.isArray(g.instances)||g.instances.some(i=>!i?.name)))throw Error();
   listModels(activeGroup,activeVersion);
   $('storeModel').disabled=false
  }catch{items=[];listModels('');unavailable()}
 };
 $('closeVault').onclick=()=>dialog.close();
 groups.onchange=()=>listVersions();
 versions.onchange=()=>notice();
 function commit(next,group,version,saved){
  try{
   if(localStorage.getItem(key)!==raw)return notice('模型库已变更，请关闭后重新打开。',true);
   const data=JSON.stringify(next);
   localStorage.setItem(key,data);
   raw=data;
   items=JSON.parse(data)
  }catch{return unavailable()}
  listModels(group,version);
  activeGroup=groups.value;activeVersion=versions.value;
  if(saved)dirty=false;
  notice(saved?'已保存':'已删除')
 }
 function save(instance){
  const name=prompt(tr(instance?'实例名称':'模型名称'),instance?versions.value:$('title').value)?.trim();
  if(name==null)return;
  if(!name)return notice('名称不能为空',true);
  const next=structuredClone(items);
  const target=instance?next[groups.selectedIndex].instances:next;
  const existing=target.find(item=>item.name===name);
  if(existing){
   if(!confirm(tr('覆盖同名存档？')+'\n'+name))return;
   existing.model=model
  }else target.push(instance?{name,model}:{name,model,instances:[]});
  commit(next,instance?groups.value:name,instance?name:'',true)
 }
 $('storeModel').onclick=()=>save(false);
 $('storeInstance').onclick=()=>save(true);
 $('removeLocal').onclick=()=>{
  const instance=versions.value;
  if(!confirm(tr(instance?'删除实例？':'删除模型及其全部实例？')+'\n'+entry().name))return;
  const next=structuredClone(items);
  if(instance)next[groups.selectedIndex].instances.splice(versions.selectedIndex-1,1);
  else next.splice(groups.selectedIndex,1);
  commit(next,groups.value,'',false)
 };
 $('openLocal').onclick=()=>{
  if(!replaceOK())return;
  try{set(entry().model)}catch{return notice('模型格式无效',true)}
  activeGroup=groups.value;activeVersion=versions.value;
  dialog.close();
  if(model.rows.some(r=>r.out||r.kind==='expr'))run(false)
 }
})();
