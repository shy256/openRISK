/**
 * 在后台执行模型采样、公式求值及收敛检查。
 * @module worker
 */

importScripts('sensitivity.js');
importScripts('formula.js');

/**
 * 汇总样本并在副本上计算分位数。
 *
 * @param {Float64Array} x 样本列
 * @param {string} id 输出标识
 * @returns {Object} 统计量、直方图及有序样本
 */
function summarize(x, id) {
    let mean = 0,
        m2 = 0,
        count = 0,
        neg = 0;
    for (const v of x) {
        if (!Number.isFinite(v)) fail(id + ' 数值超出范围');
        const d = v - mean;
        mean += d / ++count;
        m2 += d * (v - mean);
        if (v < 0) neg++;
    }
    if (!Number.isFinite(m2)) fail(id + ' 方差超出范围');
    const y = x.slice().sort(),
        lo = y[0],
        hi = y[count - 1];

    /**
     * 在排序后的相邻样本之间线性插值。
     * @param {number} p 大于零且小于一的累计概率
     * @returns {number} 样本分位数
     */
    const q = (p) => {
        let k = (count - 1) * p,
            i = Math.floor(k);
        return y[i] + (y[i + 1] - y[i]) * (k - i);
    };
    const bins = Array(48).fill(0);
    for (const v of y) bins[hi === lo ? 24 : Math.min(47, Math.floor(((v - lo) / (hi - lo)) * 48))]++;
    return {
        id,
        lo,
        hi,
        bins,
        samples: y,
        stats: [mean, q(0.05), q(0.5), q(0.95), Math.sqrt(m2 / (count - 1)), neg / count],
    };
}

/**
 * 执行一轮模拟并按需提取监测指标。
 *
 * @param {Object} model 模型参数
 * @param {WebAssembly.Exports} w 引擎接口
 * @param {string[]} [monitor] 待监测的输出标识
 * @returns {Object|Array} 完整结果或监测值
 */
function sampleModel({ rows, n, seed, method }, w, monitor) {
    if (!Number.isInteger(n) || n < 100 || n > 1000000) fail('模拟次数应为 100 至 1,000,000 的整数');
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
        fail('种子范围为 0 至 4294967295 的整数');
    if (!rows.length || rows.length > 100 || !rows.some((r) => r.out || r.kind === 'expr'))
        fail('需要 1 至 100 行，并添加公式或勾选一个输出');

    w.seed(seed);
    let top = Number(w.__heap_base),
        free = [],
        values = new Map(),
        index = new Map(),
        busy = new Set();

    /**
     * 优先复用空闲的样本缓冲区。
     *
     * @returns {number} 线性内存中的字节偏移
     */
    function alloc() {
        if (free.length) return free.pop();
        const p = top;
        top += n * 8;
        if (top > 256 * 1024 ** 2) fail('内存需求超过 256 MB，请减少模拟次数');
        if (top > w.memory.buffer.byteLength)
            w.memory.grow(Math.ceil((top - w.memory.buffer.byteLength) / 65536));
        return p;
    }
    const view = (p) => new Float64Array(w.memory.buffer, p, n);
    for (const r of rows) {
        const { id, kind, p } = r;
        if (!/^[A-Za-z]\w*$/.test(id) || index.has(id) || ops.includes(id))
            fail('标识无效、重复或与函数重名：' + id);
        index.set(id, r);
        if (kind === 'expr') continue;
        const t = ['fixed', 'pert', 'uniform', 'tri', 'normal'].indexOf(
            kind === 'lognormal' ? 'normal' : kind,
        );
        if (t < 0 || p.length !== [1, 3, 2, 3, 2][t] || !p.every(Number.isFinite))
            fail(id + ' 请填全参数');
        if ((t === 1 || t === 3) && (p[0] > p[1] || p[1] > p[2]))
            fail(id + ' 需要最小值 ≤ 众数 ≤ 最大值');
        if ((t === 2 && p[0] > p[1]) || (t === 4 && p[1] <= 0)) fail(id + ' 请检查上下限或标准差');
        const ptr = alloc();
        w.sample(ptr, n, method === 'lhs', t, p[0], p[1] ?? 0, p[2] ?? 0);
        if (kind === 'lognormal') {
            const x = view(ptr);
            for (let i = 0; i < n; i++) {
                x[i] = Math.exp(x[i]);
                if (!Number.isFinite(x[i]) || !x[i]) fail(id + ' 数值超出范围');
            }
        }
        values.set(id, ptr);
    }

    /**
     * 递归计算表达式并回收临时缓冲区。
     *
     * @param {number|string|Array} tree 表达式节点
     * @param {string} id 公式标识
     * @returns {number} 结果列地址
     */
    function evaluate(tree, id) {
        if (typeof tree === 'string') return values.get(tree);
        if (typeof tree === 'number') {
            const p = alloc();
            view(p).fill(tree);
            return p;
        }
        const args = tree.slice(1).map((t) => evaluate(t, id)),
            p = alloc();
        const bad = w.calc(p, n, tree[0], args[0], args[1] ?? args[0], args[2] ?? args[0]);
        if (bad) fail(id + ' 第 ' + bad + ' 次出现除零、溢出或无效运算');
        args.forEach((a, i) => {
            if (typeof tree[i + 1] !== 'string') free.push(a);
        });
        return p;
    }

    /**
     * 按依赖顺序计算变量并检测循环引用。
     *
     * @param {string} id 变量标识
     * @returns {number} 缓存的样本列地址
     */
    function resolve(id) {
        if (values.has(id)) return values.get(id);
        if (!index.has(id)) fail('未定义变量 ' + id);
        if (busy.has(id)) fail('循环引用 ' + id);
        busy.add(id);
        let tree;
        const refs = new Set();
        try {
            tree = parse(index.get(id).expr, refs);
        } catch (e) {
            fail(id + ' · ' + e.message);
        }
        // Resolve dependencies before evaluating to keep the two recursion depths separate.
        for (const ref of refs) resolve(ref);
        const p = evaluate(tree, id);
        busy.delete(id);
        values.set(id, p);
        return p;
    }
    for (const r of rows) resolve(r.id);
    const columns = (list) => new Map(list.map((r) => [r.id, view(values.get(r.id))]));
    const inputs = columns(rows.filter((r) => r.kind !== 'expr' && r.kind !== 'fixed'));
    // Intermediate formulas need their own paired statistics in the full report.
    const outputs = columns(rows.filter((r) => r.out || r.kind === 'expr'));
    if (monitor)
        return monitor.map((id) => {
            const s = summarize(outputs.get(id), id).stats;
            return [s[0], s[3], s[5]];
        });
    const results = Array.from(outputs, ([id, x]) => summarize(x, id));
    const analysis = sensitivity(inputs, outputs);
    return { results, analysis };
}
// Each checkpoint is a complete design, never a prefix of an LHS sample.
/**
 * 计算相对变化量并处理零基准。
 *
 * @param {number} delta 差值
 * @param {number} base 基准值
 * @returns {number} 相对变化幅度
 */
function relative(delta, base) {
    return delta === 0 ? 0 : base === 0 ? Infinity : Math.abs(delta / base);
}

/**
 * 初始化引擎并按配置检查收敛。
 *
 * @param {Object} model 模拟模型
 * @returns {Promise<Object>} 模拟结果及可选的收敛历史
 */
async function simulate(model) {
    const {
        instance: { exports: w },
    } = await WebAssembly.instantiate(await (await fetch('engine.wasm')).arrayBuffer(), { env: Math });
    const c = model.convergence;
    if (!c?.enabled) return sampleModel(model, w);
    const { rows, n: limit, seed } = model;
    const { repeats, tolerance, probability, auto } = c;
    if (!Number.isInteger(limit) || limit < 100 || limit > 1000000)
        fail('模拟次数应为 100 至 1,000,000 的整数');
    if (!Number.isInteger(seed) || seed < 0 || seed > 4294967295)
        fail('种子范围为 0 至 4294967295 的整数');
    if (
        !Number.isInteger(repeats) ||
        repeats < 2 ||
        repeats > 10 ||
        ![tolerance, probability].every((x) => Number.isFinite(x) && x > 0 && x <= 100) ||
        typeof auto !== 'boolean'
    )
        fail('重复次数须为 2–10 的整数，两项容差须大于 0 且不超过 100。');
    const selected = rows.some((r) => r.out);
    const ids = rows.filter((r) => (selected ? r.out : r.kind === 'expr')).map((r) => r.id);
    const seeds = Array.from({ length: repeats }, (_, i) => (seed + i) >>> 0);
    const steps = [1000, 5000, 10000, 50000, 100000, 250000, 500000, 750000].filter((n) => n < limit);
    if (limit <= 5000) steps.unshift(...[100, 500].filter((n) => n < limit));
    steps.push(limit);
    const history = [];
    let streak = 0,
        total = 0;
    for (const n of steps) {
        const runs = seeds.map((s, index) => {
            postMessage({ progress: { n, index: index + 1, repeats } });
            total += n;
            return sampleModel({ ...model, n, seed: s }, w, ids);
        });
        const metrics = ids.map((id, i) => {
            const values = runs[0][i],
                previous = history.at(-1)?.metrics[i].values;
            const bounds = [];
            const spread = values.map((v, j) => {
                const estimates = runs.map((run) => run[i][j]);
                const lo = Math.min(...estimates),
                    hi = Math.max(...estimates);
                bounds.push([lo, hi]);
                const range = hi - lo;
                return j === 2 ? range : relative(range, v);
            });
            const change = previous
                ? values.map((v, j) =>
                        j === 2 ? Math.abs(v - previous[j]) : relative(v - previous[j], previous[j]),
                    )
                : null;
            const pass =
                !!change &&
                spread.every(
                    (d, j) => Math.max(d, change[j]) * 100 <= (j === 2 ? probability : tolerance),
                );
            return { id, values, bounds, spread, change, pass };
        });
        streak = metrics.every((m) => m.pass) ? streak + 1 : 0;
        history.push({ n, metrics, streak });
        if (n === limit || (auto && streak >= 2)) {
            // Replay the primary seed once to retain paired samples only for the final analysis.
            const result = sampleModel({ ...model, n }, w);
            return { ...result, convergence: { history, seeds, limit, total, converged: streak >= 2 } };
        }
    }
}
onmessage = async (e) => {
    try {
        const data = await simulate(e.data);
        postMessage(
            data,
            data.results.map((r) => r.samples.buffer),
        );
    } catch (err) {
        postMessage({ error: err.message });
    }
};
