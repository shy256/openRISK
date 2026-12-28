const ops=['+','-','*','/','^','<','>','<=','>=','==','!=','min','max','abs','sqrt','log','exp','where','neg'];
const fail=m=>{throw Error(m)};
function parse(expr,refs=new Set()){
 const tokens=expr.match(/(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?|[a-zA-Z]\w*|[<>!=]=|\S/g)||[];
 if(tokens.length>512)fail('公式过长，请拆分');
 let i=0;
 function read(level=0){
  let t=tokens[i++],node;
  if(t==='('){node=read();if(tokens[i++]!==')')fail('缺少右括号')}
  else if(t==='-'||t==='+'){node=read(4);if(t==='-')node=[18,node]}
  else if(Number.isFinite(Number(t)))node=Number(t);
  else if(t&&/^[a-zA-Z]/.test(t)){
   if(tokens[i]!=='('){node=t;refs.add(t)}
   else{
    let op=ops.indexOf(t);
    if(op<11)fail('未知函数 '+t);
    i++;node=[op,read()];
    while(tokens[i]===','){i++;node.push(read())}
    if(tokens[i++]!==')'||node.length!==(op===17?4:op<=12?3:2))fail(t+' 参数有误');
   }
  }else fail('请检查公式内容');
  while(i<tokens.length){
   const op=ops.indexOf(tokens[i]),p=op<0||op>10?0:op===4?4:op>=5?1:op>=2?3:2;
   if(p<=level)break;
   i++;node=[op,node,read(op===4?3:p)];
  }
  return node
 }
 const tree=read();if(i!==tokens.length)fail('无法识别 '+tokens[i]);return tree
}
