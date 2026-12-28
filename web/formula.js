/**
 * 将模型表达式解析为计算引擎使用的运算树。
 * @module formula
 */

/** 运算符下标与引擎的操作码一一对应，调整时需同步修改。 */
const ops = [
    '+',
    '-',
    '*',
    '/',
    '^',
    '<',
    '>',
    '<=',
    '>=',
    '==',
    '!=',
    'min',
    'max',
    'abs',
    'sqrt',
    'log',
    'exp',
    'where',
    'neg',
];
/**
 * 中止当前解析或计算。
 * @param {string} m 出错原因
 * @throws {Error} 可供界面展示的错误
 */
const fail = (m) => {
    throw Error(m);
};

/**
 * 解析公式并收集变量依赖。
 *
 * @param {string} expr 公式文本
 * @param {Set<string>} [refs=new Set()] 接收引用标识的集合
 * @returns {number|string|Array} 常量、变量或运算节点
 */
function parse(expr, refs = new Set()) {
    const tokens = expr.match(/(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?|[a-zA-Z]\w*|[<>!=]=|\S/g) || [];
    if (tokens.length > 512) fail('公式过长，请拆分');
    let i = 0;

    /**
     * 按运算优先级读取子表达式。
     *
     * @param {number} [level=0] 当前优先级
     * @returns {number|string|Array} 表达式节点
     */
    function read(level = 0) {
        let t = tokens[i++],
            node;
        if (t === '(') {
            node = read();
            if (tokens[i++] !== ')') fail('缺少右括号');
        } else if (t === '-' || t === '+') {
            node = read(4);
            if (t === '-') node = [18, node];
        } else if (Number.isFinite(Number(t))) node = Number(t);
        else if (t && /^[a-zA-Z]/.test(t)) {
            if (tokens[i] !== '(') {
                node = t;
                refs.add(t);
            } else {
                let op = ops.indexOf(t);
                if (op < 11) fail('未知函数 ' + t);
                i++;
                node = [op, read()];
                while (tokens[i] === ',') {
                    i++;
                    node.push(read());
                }
                if (tokens[i++] !== ')' || node.length !== (op === 17 ? 4 : op <= 12 ? 3 : 2))
                    fail(t + ' 参数有误');
            }
        } else fail('请检查公式内容');
        while (i < tokens.length) {
            const op = ops.indexOf(tokens[i]),
                p = op < 0 || op > 10 ? 0 : op === 4 ? 4 : op >= 5 ? 1 : op >= 2 ? 3 : 2;
            if (p <= level) break;
            i++;
            node = [op, node, read(op === 4 ? 3 : p)];
        }
        return node;
    }
    const tree = read();
    if (i !== tokens.length) fail('无法识别 ' + tokens[i]);
    return tree;
}
