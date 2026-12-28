/**
 * 用参数自助法评估候选分布的拟合优度。
 * @module fit
 */

// Self-contained for the offline Blob worker. All samples are sorted.
/**
 * 创建可独立传入工作线程的拟合器。
 *
 * @returns {Function} 按信息准则排序的拟合函数
 */
function fitEngine() {
    const B = 499;
    let seed = 73013;

    /**
     * 生成可复现的均匀随机数。
     *
     * @returns {number} 零到一之间的样本
     */
    function random() {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return (seed + 0.5) / 4294967296;
    }

    /**
     * 生成标准正态样本。
     *
     * @returns {number} 随机样本
     */
    function gaussian() {
        return Math.sqrt(-2 * Math.log(random())) * Math.cos(2 * Math.PI * random());
    }
    // Complementary error function approximation, evaluated on the smaller tail.
    /**
     * 近似计算标准正态累积分布。
     *
     * @param {number} z 标准化数值
     * @returns {number} 累计概率
     */
    function phi(z) {
        const x = Math.abs(z) / Math.SQRT2,
            t = 1 / (1 + 0.5 * x);
        const tail =
            0.5 *
            t *
            Math.exp(
                -x * x -
                    1.26551223 +
                    t *
                        (1.00002368 +
                            t *
                                (0.37409196 +
                                    t *
                                        (0.09678418 +
                                            t *
                                                (-0.18628806 +
                                                    t *
                                                        (0.27886807 +
                                                            t *
                                                                (-1.13520398 +
                                                                    t *
                                                                        (1.48851587 +
                                                                            t *
                                                                                (-0.82215223 +
                                                                                    t *
                                                                                        0.17087277)))))))),
            );
        return z === 0 ? 0.5 : z < 0 ? tail : 1 - tail;
    }

    /**
     * 二分求标准正态分位数。
     *
     * @param {number} u 累计概率
     * @returns {number} 标准分位数
     */
    function inverse(u) {
        let l = -8,
            h = 8;
        for (let i = 0; i < 36; i++) {
            const z = (l + h) / 2;
            if (phi(z) < u) l = z;
            else h = z;
        }
        return (l + h) / 2;
    }

    /**
     * 估计分布参数。
     *
     * @param {Array} x 有序样本
     * @param {boolean} uniform 是否拟合均匀分布
     * @returns {number[]} 上下限或均值与标准差
     */
    function estimate(x, uniform) {
        if (uniform) return [x[0], x.at(-1)];
        let mean = 0,
            m2 = 0,
            i = 0;
        const origin = x[Math.floor(x.length / 2)];
        for (const v of x) {
            const y = v - origin,
                d = y - mean;
            mean += d / ++i;
            m2 += d * (y - mean);
        }
        return [origin + mean, Math.sqrt(m2 / i)];
    }

    /**
     * 比较经验分布和理论分布。
     *
     * @param {Array} x 有序样本
     * @param {number[]} parameters 拟合参数
     * @param {boolean} uniform 是否为均匀分布
     * @returns {number[]} KS和AD统计量
     */
    function stats(x, [a, b], uniform) {
        const n = x.length;
        let ks = 0,
            ad = -n;
        for (let i = 0; i < n; i++) {
            const z = uniform ? (x[i] - a) / (b - a) : (x[i] - a) / b;
            const f = uniform ? z : phi(z);
            ks = Math.max(ks, (i + 1) / n - f, f - i / n);
            // For AD only, expand each fitted uniform endpoint by range/(n-1).
            const left = uniform ? (1 + (n - 1) * z) / (n + 1) : f;
            const right = uniform ? (1 + (n - 1) * (1 - z)) / (n + 1) : phi(-z);
            ad -=
                ((2 * i + 1) * Math.log(Math.max(Number.MIN_VALUE, left)) +
                    (2 * (n - i) - 1) * Math.log(Math.max(Number.MIN_VALUE, right))) /
                n;
        }
        return [ks, ad];
    }

    /**
     * 估计参数并通过重复抽样检验拟合优度。
     *
     * @param {Array} data 样本
     * @param {string} kind 分布类型
     * @returns {Object|null} 拟合结果或无效标记
     */
    function fit(data, kind) {
        const uniform = kind === 'uniform',
            log = kind === 'lognormal',
            n = data.length;
        const x = log ? data.map(Math.log) : data,
            p = estimate(x, uniform),
            [a, b] = p;
        const scale = uniform ? b - a : b;
        if (!(scale > 0 && Number.isFinite(scale)) || (log && (a + 8 * b > 709 || a - 8 * b < -744)))
            return null;
        const dev =
            2 * n * Math.log(scale) +
            (uniform ? 0 : n * (1 + Math.log(2 * Math.PI))) +
            (log ? 2 * x.reduce((s, v) => s + v, 0) : 0);
        const [ks, ad] = stats(x, p, uniform);
        let k = 1,
            d = 1;
        const location = [],
            spread = [];
        // Location-scale invariance allows standard draws even for log X.
        for (let j = 0; j < B; j++) {
            const sample = Float64Array.from({ length: n }, uniform ? random : gaussian).sort();
            const q = estimate(sample, uniform),
                [s, t] = stats(sample, q, uniform);
            if (s >= ks - 1e-14) k++;
            if (t >= ad) d++;
            if (!uniform) {
                location.push(a - (b * q[0]) / q[1]);
                spread.push(b / q[1]);
            }
        }

        /**
         * 原地排序自助抽样结果并提取两端分位数。
         * @param {number[]} v 参数估计样本
         * @returns {number[]} 置信区间端点
         */
        const interval = (v) => {
            v.sort((x, y) => x - y);
            return [v[12], v[B - 13]];
        };
        // Each uniform endpoint gap / sample range has survival (1+t)^(-(n-1)).
        const gap = scale * Math.expm1(-Math.log(0.05) / (n - 1));
        const ci = uniform
            ? [
                    [a - gap, a],
                    [b, b + gap],
                ]
            : [interval(location), interval(spread)];
        if (!ci.flat().every(Number.isFinite)) return null;
        const back = (z) => (log ? Math.exp(z) : z);
        const points = [],
            curve = [];
        for (let i = 0; i <= 200; i++) {
            const z = i / 20 - 5;
            curve.push(uniform ? [a + (scale * i) / 200, i / 200] : [back(a + b * z), phi(z)]);
        }
        for (let i = 0; i < n; i++) {
            const u = (i + 0.5) / n;
            points.push([data[i], uniform ? a + scale * u : back(a + b * inverse(u))]);
        }
        return {
            kind,
            p,
            ci,
            points,
            curve,
            aic: dev + 4,
            bic: dev + 2 * Math.log(n),
            ks,
            ad,
            kp: k / (B + 1),
            ap: d / (B + 1),
        };
    }
    return (data) => {
        const kinds = ['normal', 'uniform'];
        if (data[0] > 0) kinds.push('lognormal');
        return kinds
            .map((kind) => fit(data, kind))
            .filter(Boolean)
            .sort((a, b) => a.aic - b.aic);
    };
}
