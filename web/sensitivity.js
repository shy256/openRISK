/**
 * 计算输入对各输出的相关性和回归指标。
 * @module sensitivity
 */

// Input and output columns share the same iteration order. Never sort them in place.
/**
 * 按原始抽样次序配对输入与输出。
 *
 * @param {Map} inputs 输入样本列
 * @param {Map} outputs 输出样本列
 * @returns {Object} 按输出标识索引的分析结果
 */
function sensitivity(inputs, outputs) {
    const n = Math.min(100000, outputs.values().next().value.length);

    /**
     * 计算等长向量的内积。
     *
     * @param {Float64Array} a 左向量
     * @param {Float64Array} b 右向量
     * @returns {number} 内积
     */
    function dot(a, b) {
        let s = 0;
        for (let i = 0; i < a.length; i++) s += a[i] * b[i];
        return s;
    }

    /**
     * 将样本中心化并归一到单位长度。
     *
     * @param {Float64Array} x 样本列
     * @returns {Object} 单位向量和中心化后的范数
     */
    function normalize(x) {
        let mean = 0;
        const origin = x[0];
        for (const v of x) mean += (v - origin) / n;
        const z = Float64Array.from(x, (v) => v - origin - mean),
            norm = Math.sqrt(dot(z, z));
        for (let j = 0; j < n; j++) z[j] /= norm;
        return { z, norm };
    }

    /**
     * 计算平均秩、同值分组与分箱。
     *
     * @param {Float64Array} values 原始样本
     * @returns {Object|null} 列信息，常量列返回空值
     */
    function column(values) {
        const x = values.subarray(0, n),
            order = Uint32Array.from({ length: n }, (_, i) => i);
        order.sort((a, b) => x[a] - x[b]);
        if (x[order[0]] === x[order[n - 1]]) return null;
        const ranks = new Float64Array(n),
            codes = new Uint32Array(n),
            bins = new Uint8Array(n);
        let pairs = (n * (n - 1)) / 2;
        for (let i = 0, j; i < n; i = j) {
            j = i + 1;
            while (j < n && x[order[i]] === x[order[j]]) j++;
            pairs -= ((j - i) * (j - i - 1)) / 2;
            for (let k = i; k < j; k++) {
                const p = order[k];
                ranks[p] = (i + j + 1) / 2;
                codes[p] = i + 1;
                bins[p] = Math.floor(((i + j) * 5) / n);
            }
        }
        return { ...normalize(x), rank: normalize(ranks).z, order, codes, pairs, bins };
    }
    // Count concordant minus discordant pairs. Delay inserts for each tied X block.
    /**
     * 计算校正并列值的肯德尔秩相关系数。
     *
     * @param {Object} x 输入列信息
     * @param {Object} y 输出列信息
     * @returns {number} 秩相关系数
     */
    function kendall(x, y) {
        const tree = new Uint32Array(n + 1);

        /**
         * 查询树状数组的累计频次。
         *
         * @param {number} i 秩上界
         * @returns {number} 累计频次
         */
        function prefix(i) {
            let s = 0;
            for (; i; i -= i & -i) s += tree[i];
            return s;
        }
        let score = 0;
        for (let i = 0, j; i < n; i = j) {
            j = i;
            while (j < n && x.codes[x.order[j]] === i + 1) {
                const k = y.codes[x.order[j++]];
                score += prefix(k - 1) + prefix(k) - i;
            }
            for (let t = i; t < j; t++) for (let k = y.codes[x.order[t]]; k <= n; k += k & -k) tree[k]++;
        }
        return score / Math.sqrt(x.pairs * y.pairs);
    }

    /**
     * 按输入分箱计算输出的组间变异占比。
     *
     * @param {Object} x 输入列信息
     * @param {Object} y 输出列信息
     * @returns {number} 变异占比
     */
    function eta(x, y) {
        const sums = new Float64Array(10),
            counts = new Uint32Array(10);
        for (let i = 0; i < n; i++) {
            sums[x.bins[i]] += y.z[i];
            counts[x.bins[i]]++;
        }
        return sums.reduce((s, v, i) => s + (v * v) / (counts[i] || 1), 0);
    }

    /**
     * 对标准化列的相关矩阵求逆。
     *
     * @param {Array} X 输入列向量
     * @returns {Array|null} 逆矩阵，样本不足或近奇异时返回空值
     */
    function inverse(X) {
        const p = X.length;
        if (n <= p + 1) return null;
        const a = X.map((x, i) => [...X.map((y) => dot(x, y)), ...X.map((_, j) => +(i === j))]);
        for (let i = 0; i < p; i++) {
            const pivot = a[i][i];
            if (pivot < 1e-10) return null;
            for (let k = 0; k < 2 * p; k++) a[i][k] /= pivot;
            for (let j = 0; j < p; j++)
                if (j !== i) {
                    const factor = a[j][i];
                    for (let k = 0; k < 2 * p; k++) a[j][k] -= factor * a[i][k];
                }
        }
        return a.map((row) => row.slice(p));
    }

    /**
     * 估计回归系数和各输入的独立贡献。
     *
     * @param {Array} X 输入列向量
     * @param {Float64Array} y 输出向量
     * @param {Array|null} inv 相关矩阵的逆
     * @returns {Object} 相关系数和可估计的回归指标
     */
    function fit(X, y, inv) {
        const r = X.map((x) => dot(x, y));
        if (!inv) return { r };
        const b = inv.map((row) => dot(row, r)),
            e = y.slice();
        for (let j = 0; j < X.length; j++) for (let i = 0; i < n; i++) e[i] -= X[j][i] * b[j];
        const rss = dot(e, e),
            delta = b.map((v, i) => (v * v) / inv[i][i]);
        const partial = delta.map((v, i) =>
            rss + v > 1e-14 ? Math.sign(b[i]) * Math.sqrt(v / (rss + v)) : null,
        );
        return { r, b, delta, partial, r2: Math.max(0, 1 - rss) };
    }
    const cols = new Map(),
        result = Object.create(null);
    for (const [id, v] of inputs) {
        const x = column(v);
        if (x) cols.set(id, x);
    }
    let full;
    for (const [id, v] of outputs) {
        const item = (result[id] = { n, rows: [] }),
            y = inputs.has(id) ? cols.get(id) : column(v);
        if (!y) {
            item.note = '输出为常量';
            continue;
        }
        const ids = [...cols.keys()].filter((k) => k !== id);
        if (!ids.length) {
            item.note = '没有可用的变化输入';
            continue;
        }
        const X = ids.map((k) => cols.get(k).z),
            R = ids.map((k) => cols.get(k).rank);
        const inverses = cols.has(id) ? [inverse(X), inverse(R)] : (full ??= [inverse(X), inverse(R)]);
        const raw = fit(X, y.z, inverses[0]),
            rank = fit(R, y.rank, inverses[1]);
        item.r2 = raw.r2;
        item.rankR2 = rank.r2;
        ids.forEach((key, i) => {
            const x = cols.get(key);
            item.rows.push({
                id: key,
                pearson: raw.r[i],
                spearman: rank.r[i],
                tau: kendall(x, y),
                eta: eta(x, y),
                src: raw.b?.[i],
                slope: raw.b ? (raw.b[i] * y.norm) / x.norm : null,
                pcc: raw.partial?.[i],
                delta: raw.delta?.[i],
                srrc: rank.b?.[i],
                prcc: rank.partial?.[i],
            });
        });
    }
    return result;
}
