// Input and output columns share the same iteration order. Never sort them in place.
function sensitivity(inputs, outputs) {
 const n=Math.min(100000,outputs.values().next().value.length);
 function dot(a,b){
  let s=0;
  for(let i=0;i<a.length;i++)s+=a[i]*b[i];
  return s
 }
 function normalize(x){
  let mean=0;
  const origin=x[0];
  for(const v of x)mean+=(v-origin)/n;
  const z=Float64Array.from(x,v=>(v-origin)-mean),norm=Math.sqrt(dot(z,z));
  for(let j=0;j<n;j++)z[j]/=norm;
  return {z,norm}
 }
 function column(values){
  const x=values.subarray(0,n),order=Uint32Array.from({length:n},(_,i)=>i);
  order.sort((a,b)=>x[a]-x[b]);
  if(x[order[0]]===x[order[n-1]])return null;
  const ranks=new Float64Array(n),codes=new Uint32Array(n),bins=new Uint8Array(n);
  let pairs=n*(n-1)/2;
  for(let i=0,j;i<n;i=j){
   j=i+1;
   while(j<n&&x[order[i]]===x[order[j]])j++;
   pairs-=(j-i)*(j-i-1)/2;
   for(let k=i;k<j;k++){
    const p=order[k];
    ranks[p]=(i+j+1)/2;codes[p]=i+1;bins[p]=Math.floor((i+j)*5/n)
   }
  }
  return {...normalize(x),rank:normalize(ranks).z,order,codes,pairs,bins}
 }
 // Count concordant minus discordant pairs. Delay inserts for each tied X block.
 function kendall(x,y){
  const tree=new Uint32Array(n+1);
  function prefix(i){let s=0;for(;i;i-=i&-i)s+=tree[i];return s}
  let score=0;
  for(let i=0,j;i<n;i=j){
   j=i;
   while(j<n&&x.codes[x.order[j]]===i+1){
    const k=y.codes[x.order[j++]];
    score+=prefix(k-1)+prefix(k)-i
   }
   for(let t=i;t<j;t++)for(let k=y.codes[x.order[t]];k<=n;k+=k&-k)tree[k]++
  }
  return score/Math.sqrt(x.pairs*y.pairs)
 }
 function eta(x,y){
  const sums=new Float64Array(10),counts=new Uint32Array(10);
  for(let i=0;i<n;i++){sums[x.bins[i]]+=y.z[i];counts[x.bins[i]]++}
  return sums.reduce((s,v,i)=>s+v*v/(counts[i]||1),0)
 }
 function inverse(X){
  const p=X.length;
  if(n<=p+1)return null;
  const a=X.map((x,i)=>[...X.map(y=>dot(x,y)),...X.map((_,j)=>+(i===j))]);
  for(let i=0;i<p;i++){
   const pivot=a[i][i];
   if(pivot<1e-10)return null;
   for(let k=0;k<2*p;k++)a[i][k]/=pivot;
   for(let j=0;j<p;j++)if(j!==i){
    const factor=a[j][i];
    for(let k=0;k<2*p;k++)a[j][k]-=factor*a[i][k]
   }
  }
  return a.map(row=>row.slice(p))
 }
 function fit(X,y,inv){
  const r=X.map(x=>dot(x,y));
  if(!inv)return {r};
  const b=inv.map(row=>dot(row,r)),e=y.slice();
  for(let j=0;j<X.length;j++)for(let i=0;i<n;i++)e[i]-=X[j][i]*b[j];
  const rss=dot(e,e),delta=b.map((v,i)=>v*v/inv[i][i]);
  const partial=delta.map((v,i)=>rss+v>1e-14?Math.sign(b[i])*Math.sqrt(v/(rss+v)):null);
  return {r,b,delta,partial,r2:Math.max(0,1-rss)}
 }
 const cols=new Map(),result=Object.create(null);
 for(const [id,v] of inputs){
  const x=column(v);if(x)cols.set(id,x)
 }
 let full;
 for(const [id,v] of outputs){
  const item=result[id]={n,rows:[]},y=inputs.has(id)?cols.get(id):column(v);
  if(!y){item.note='输出为常量';continue}
  const ids=[...cols.keys()].filter(k=>k!==id);
  if(!ids.length){item.note='没有可用的变化输入';continue}
  const X=ids.map(k=>cols.get(k).z),R=ids.map(k=>cols.get(k).rank);
  const inverses=cols.has(id)?[inverse(X),inverse(R)]:(full??=[inverse(X),inverse(R)]);
  const raw=fit(X,y.z,inverses[0]),rank=fit(R,y.rank,inverses[1]);
  item.r2=raw.r2;item.rankR2=rank.r2;
  ids.forEach((key,i)=>{
   const x=cols.get(key);
   item.rows.push({id:key,pearson:raw.r[i],spearman:rank.r[i],tau:kendall(x,y),eta:eta(x,y),
     src:raw.b?.[i],slope:raw.b?raw.b[i]*y.norm/x.norm:null,pcc:raw.partial?.[i],
     delta:raw.delta?.[i],srrc:rank.b?.[i],prcc:rank.partial?.[i]})
  })
 }
 return result
}
