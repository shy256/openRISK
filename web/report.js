/**
 * 从模拟快照生成图表、报告内容和打印页面。
 * @module report
 */

// The browser model and the Python results page supply the same snapshot.
// Chart coordinates are points on an A4 sheet, rasterized at 360 dpi.
/**
 * 创建统一坐标系的绘图接口。
 *
 * @param {number} height 图高（磅）
 * @param {number} dpiScale 像素倍率，零表示矢量图
 * @returns {Object} 画布与绘图方法
 */
function reportChart(height, dpiScale) {
    if (dpiScale === 0) return vectorChart(height);
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(482 * dpiScale);
    canvas.height = Math.round(height * dpiScale);
    const ctx = canvas.getContext('2d');
    ctx.scale(dpiScale, dpiScale);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 482, height);
    ctx.font = '10.5px "Times New Roman", SimSun, "宋体", serif';
    ctx.textBaseline = 'middle';

    /**
     * 在指定位置绘制标签。
     *
     * @param {string|number} value 标签
     * @param {number} x 横坐标
     * @param {number} y 纵坐标
     * @param {string} [align='center'] 对齐方式
     * @param {number} [width=480] 最大宽度
     */
    function text(value, x, y, align = 'center', width = 480) {
        ctx.fillStyle = '#000';
        ctx.textAlign = align;
        ctx.fillText(value, x, y, width);
    }

    /**
     * 绘制指定线型的线段。
     *
     * @param {number} x 起点横坐标
     * @param {number} y 起点纵坐标
     * @param {number} u 终点横坐标
     * @param {number} v 终点纵坐标
     * @param {string} [color='#000'] 颜色
     * @param {number} [weight=0.7] 线宽
     * @param {Array} [dash=[]] 虚线间隔
     */
    function line(x, y, u, v, color = '#000', weight = 0.7, dash = []) {
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.setLineDash(dash);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(u, v);
        ctx.stroke();
    }
    return { canvas, ctx, text, line };
}

/**
 * 绘制频率分布和选定区间。
 *
 * @param {Object} result 输出分布
 * @param {number} n 样本量
 * @param {string} unit 显示单位
 * @param {number} scale 数值除数
 * @param {number} dpiScale 像素倍率
 * @returns {HTMLCanvasElement|SVGElement} 直方图
 */
function reportHistogram({ lo, hi, bins, stats, id, interval }, n, unit, scale, dpiScale) {
    const fixed = lo === hi;
    const bottom = fixed ? 102 : 136;
    const { canvas, ctx, text, line } = reportChart(bottom + 41, dpiScale);
    const left = 37,
        right = 459,
        top = 24,
        w = right - left,
        h = bottom - top;
    const freq = (100 * Math.max(...bins)) / n;
    const step = 10 ** Math.floor(Math.log10(freq / 4));
    const ymax = Math.min(100, Math.ceil(freq / 4 / step) * 4 * step);
    const X = (v) => left + w * ((v - lo) / (hi - lo)),
        Y = (p) => bottom - (h * p) / ymax;
    text(tr('频率（%）'), 6, 10, 'left');
    for (let i = 0; i <= 4; i++) {
        const p = (ymax * i) / 4;
        line(left, Y(p), right, Y(p), '#c7cdd1', 0.45);
        text(+p.toPrecision(4), left - 5, Y(p), 'right');
    }
    text(id + (unit ? tr('（') + unit + tr('）') : ''), (left + right) / 2, bottom + 33, 'center', 418);
    ctx.fillStyle = interval ? (interval.counts[1] ? '#078577' : '#739bc4') : '#0072b2';
    if (fixed) {
        ctx.fillRect(left + w / 2 - 15, top, 30, h);
        line(left, top, left, bottom);
        line(left, bottom, right, bottom);
        text(+(lo / scale).toPrecision(8), left + w / 2, bottom + 12);
        return canvas;
    }
    const a = bins.length;
    bins.forEach((count, i) => {
        if (interval) {
            const mid = interval.inside[i],
                x = left + (w * i) / a + 0.25;
            ctx.fillStyle = '#739bc4';
            ctx.fillRect(x, Y((100 * count) / n), w / a - 0.5, bottom - Y((100 * count) / n));
            ctx.fillStyle = '#078577';
            ctx.fillRect(x, Y((100 * mid) / n), w / a - 0.5, bottom - Y((100 * mid) / n));
            return;
        }
        const y = Y((100 * count) / n);
        ctx.fillRect(left + (w * i) / a + 0.25, y, w / a - 0.5, bottom - y);
    });
    if (interval)
        for (const v of interval.bounds)
            if (v >= lo && v <= hi) line(X(v), top, X(v), bottom, '#00594f', 1);
    if (lo < 0 && hi > 0) line(X(0), top, X(0), bottom, '#000', 0.85);
    line(left, top, left, bottom);
    line(left, bottom, right, bottom);
    const gap = (hi - lo) / 5,
        base = 10 ** Math.floor(Math.log10(gap));
    const stride = [1, 2, 2.5, 5, 10].find((t) => t * base >= gap) * base;
    const first = Math.ceil(lo / stride);
    for (let i = 0; i <= 5; i++) {
        const v = (first + i) * stride;
        if (v > hi) break;
        const x = X(v),
            tick = v / scale;
        line(x, bottom, x, bottom + 3);
        text(
            Math.abs(tick) >= 1e5 || (Math.abs(tick) > 0 && Math.abs(tick) < 0.001)
                ? tick.toExponential(2)
                : +tick.toPrecision(7),
            x,
            bottom + 12,
            'center',
            44,
        );
    }
    const mean = X(stats[0]);
    line(mean, top, mean, bottom, '#d55e00', 1.6, [4, 2.2]);
    line(395, 10, 416, 10, '#d55e00', 1.6, [4, 2.2]);
    text(tr('均值'), 422, 10, 'left');
    if (interval)
        for (const v of interval.bounds)
            if (v >= lo && v <= hi) line(X(v), top, X(v), bottom, '#00594f', 1);
    if (lo < 0 && hi > 0) {
        line(328, 10, 349, 10);
        text(tr('零点'), 355, 10, 'left');
    }
    return canvas;
}

/**
 * 绘制敏感性排序图。
 *
 * @param {Array} rows 排序结果
 * @param {string} key 指标键
 * @param {boolean} unsigned 是否为非负指标
 * @param {Map} labels 模型行索引
 * @param {Function} fmt 数值格式化函数
 * @param {number} dpiScale 像素倍率
 * @returns {HTMLCanvasElement|SVGElement} 条形图
 */
function reportBars(rows, key, unsigned, labels, fmt, dpiScale) {
    const base = rows.length * 19 + 7;
    const { canvas, ctx, text, line } = reportChart(base + 24, dpiScale);
    const left = 212,
        right = 422,
        zero = unsigned ? left : (left + right) / 2;
    const max = Math.max(...rows.map((r) => Math.abs(r[key]))) || 1;
    // Correlations have a natural unit scale. Slopes and standardized regression
    // coefficients can exceed one, so label the actual plotted limits.
    const limit = ['spearman', 'pearson', 'tau', 'pcc', 'prcc', 'eta', 'delta'].includes(key) ? 1 : max;
    const span = right - zero;
    for (const s of unsigned ? [0, 0.5, 1] : [-1, -0.5, 0, 0.5, 1]) {
        const x = zero + s * span;
        line(x, 5, x, base, '#c7cdd1', 0.45);
        text(+(s * limit).toPrecision(3), x, base + 11, 'center', 46);
    }
    rows.forEach((r, i) => {
        const v = r[key],
            y = 15 + i * 19;
        let label = labels.get(r.id).name;
        if (label && ctx.measureText(r.id + '  ' + label).width > 205) label = '';
        text(r.id + (label ? '  ' + label : ''), 2, y, 'left', 201);
        text(fmt(v), 480, y, 'right', 50);
        ctx.fillStyle = v < 0 ? '#d55e00' : '#0072b2';
        ctx.fillRect(zero, y - 5.6, (span * v) / limit, 11.2);
    });
    line(zero, 5, zero, base);
    line(left, base, right, base);
    return canvas;
}

/** 报告中敏感性指标对应的列名。 */
const sensitivityColumns = {
    pearson: 'Pearson',
    spearman: 'Spearman',
    tau: 'τ-b',
    pcc: 'PCC',
    prcc: 'PRCC',
    slope: 'OLS',
    src: 'SRC',
    srrc: 'SRRC',
    delta: 'ΔR²',
    eta: 'η²',
};

/**
 * 按导出设置组织报告内容。
 *
 * @param {Object} snapshot 结果快照
 * @param {string} selected 选中输出
 * @param {string} key 敏感性指标
 * @returns {Array} 有序内容块
 */
function reportBlocks({ model, results, analysis, convergence, options }, selected, key) {
    const enabled = (k) => !options || options.sections.includes(k);
    const cols = options ? options.stats.map(Number) : [0, 1, 2, 3, 4, 5];
    if (options) results = results.filter((r) => options.ids.includes(r.id));
    if (!enabled('sensitivity') && !enabled('bars')) analysis = null;
    const labels = new Map(model.rows.map((r) => [r.id, r]));
    const focus = results.find((r) => r.id === selected) || results.at(-1);
    const name = (id) => id + (labels.get(id).name ? '  ' + labels.get(id).name : '');
    const blocks = [];
    const add = (type, text, newPage = false) => blocks.push({ type, text, newPage });
    let tables = 0,
        figures = 0;

    /**
     * 追加带编号的表格。
     *
     * @param {string} title 标题
     * @param {Array} widths 列宽
     * @param {number} left 左对齐列数
     * @param {Array} head 表头
     * @param {Array} rows 数据行
     */
    function table(title, widths, left, head, rows) {
        add('TableTitle', tr('表 ') + ++tables + '　' + title);
        blocks.push({ type: 'Table', widths, left, rows: [head, ...rows] });
    }

    /**
     * 追加带编号的插图。
     *
     * @param {Function} draw 绘图函数
     * @param {string} caption 题注
     */
    function figure(draw, caption) {
        blocks.push({ type: 'Figure', draw, text: tr('图 ') + ++figures + '　' + caption });
    }
    const number = (x) => x.toLocaleString('en-US');
    const percent = (x) => (x * 100).toFixed(model.n > 100000 ? 4 : 3) + '%';
    const fmt = (v) =>
        !Number.isFinite(v)
            ? '—'
            : Math.abs(v) >= 1e4 || (Math.abs(v) > 0 && Math.abs(v) < 0.0001)
                ? v.toExponential(3)
                : v.toFixed(4);

    /**
     * 根据量级选择单位并格式化统计量。
     *
     * @param {Object} r 输出结果
     * @returns {Object} 比例、单位和显示值
     */
    function display(r) {
        const raw = labels.get(r.id).unit || '';
        const scale =
            raw === '比例' || raw === 'fraction'
                ? 0.01
                : (raw === '元' || raw === 'CNY') && Math.abs(r.stats[0]) >= 1e8
                    ? 1e8
                    : 1;
        const values = r.stats.slice(0, 5).map((x) => x / scale);
        const unit = scale === 0.01 ? '%' : scale === 1 ? raw : tr('亿元');

        /**
         * 按统计量的数量级选择显示精度。
         * @param {number} v 换算单位后的数值
         * @returns {string} 格式化结果
         */
        const format = (v) => {
            const a = Math.abs(v);
            if (a >= 1e6 || (a > 0 && a < 0.0001)) return v.toExponential(3);
            return v.toFixed(a >= 1000 ? 2 : a > 0 && a < 0.1 ? 6 : 4);
        };
        return { scale, unit, values: values.map(format) };
    }
    const { unit, values } = display(focus),
        id = focus.id;
    const fixed = focus.lo === focus.hi;
    const method = model.method === 'lhs' ? tr('拉丁超立方抽样') : tr('普通蒙特卡洛抽样');
    const count = number(model.n),
        neg = focus.stats[5];
    add('Title', tr('蒙特卡洛模拟报告'));
    add('Subtitle', model.title || tr('未命名模型'));
    add('Meta', method + tr('　　模拟 ') + count + tr(' 次　　随机种子 ') + model.seed);
    add('Heading1', tr('1　模拟结果'));
    const subject = labels.get(id).name || id;
    const unitText = (u) => (u && u !== '%' ? ' ' + u : u);
    const measure = (i) => values[i] + unitText(unit);
    if (cols.length === 6) {
        if (fixed)
            add(
                'Normal',
                subject +
                    tr('在全部 ') +
                    count +
                    tr(' 次模拟中均为 ') +
                    measure(0) +
                    tr('，样本标准差为 0。'),
            );
        else
            add(
                'Normal',
                subject +
                    tr('的模拟均值为 ') +
                    measure(0) +
                    tr('，中位数为 ') +
                    measure(2) +
                    tr('。第 5 至第 95 百分位数为 ') +
                    measure(1) +
                    tr(' 至 ') +
                    measure(3) +
                    tr('。共有 ') +
                    number(Math.round(neg * model.n)) +
                    tr(' 次模拟的结果低于零，占 ') +
                    percent(neg) +
                    tr('。'),
            );
    }
    if (cols.length) {
        const titles = [tr('均值'), 'P5', tr('中位数'), 'P95', tr('标准差'), tr('负值占比')];
        table(
            tr('各项目的描述性统计量'),
            [31, 9, ...cols.map(() => 60 / cols.length)],
            2,
            [tr('项目'), tr('单位'), ...cols.map((i) => titles[i])],
            results.map((r) => {
                const d = display(r),
                    values = [...d.values, percent(r.stats[5])];
                return [name(r.id), d.unit || '—', ...cols.map((i) => values[i])];
            }),
        );
        if (cols.length === 6)
            add('Note', tr('注　P5 和 P95 分别为第 5 和第 95 百分位数。标准差采用样本标准差。'));
    }
    const [metric, desc] = translatedMetrics()[key];
    const unsigned = key === 'eta' || key === 'delta';
    const details = results.map((r) => {
        const d = analysis?.[r.id];
        const ranked = (d?.rows || [])
            .filter((row) => Number.isFinite(row[key]))
            .sort((a, b) => Math.abs(b[key]) - Math.abs(a[key]));
        return { r, d, ranked };
    });
    const sample = (n) => (n < model.n ? tr('前 ') : ' ') + number(n) + tr(' 组配对样本');
    if (analysis) {
        if (enabled('sensitivity'))
            table(
                tr('敏感性分析汇总（') + metric + tr('）'),
                [11, 41, 14, 17, 17],
                2,
                [tr('项目'), tr('绝对值最大的输入'), tr('指标值'), tr('线性 R²'), tr('秩回归 R²')],
                details.map(({ r, d, ranked }) => [
                    r.id,
                    ranked.length ? name(ranked[0].id) : '—',
                    fmt(ranked[0]?.[key]),
                    fmt(d?.r2),
                    fmt(d?.rankR2),
                ]),
            );
        add(
            'Note',
            tr('注　') + desc + tr('仅分析有变异的输入，并排除输出自身。破折号表示指标未定义。'),
        );
        if (enabled('bars'))
            add(
                'Normal',
                tr('敏感性分析使用每项模拟结果的') +
                    sample(details[0].d.n) +
                    tr('。') +
                    (unsigned
                        ? tr('条形按数值降序排列。')
                        : tr('条形按绝对值降序排列。蓝色向右表示正值，朱红色向左表示负值。')) +
                    tr('统计关联不能用于推断因果关系。'),
            );
        if (enabled('histogram'))
            add(
                'Note',
                tr(
                    '分布图的纵轴表示各区间的样本频率。朱红色虚线标记均值，跨越零点时用黑色实线标记零点。',
                ),
            );
    }
    const inputs = model.rows.filter((r) => r.kind !== 'expr'),
        formulas = model.rows.filter(
            (r) => r.kind === 'expr' && (!options || options.ids.includes(r.id)),
        );

    /**
     * 缩短图表中的数字标签。
     * @param {number} v 指标值
     * @returns {string} 适合列宽的标签
     */
    const compact = (v) => {
        const s = fmt(v);
        if (!s.includes('e')) return s.length > 8 ? v.toFixed(2) : s;
        return v.toExponential(2).replace('e+', 'e');
    };
    let section = 1;
    if (convergence && enabled('convergence')) {
        const cv = convergenceView(model, convergence);
        add('Heading1', ++section + '　' + tr('收敛性分析'));
        for (const line of cv.notes) add('Normal', line);
        for (const id of cv.ids) {
            if (options && !options.ids.includes(id)) continue;
            const unit = labels.get(id).unit;
            table(
                name(id) + (unit ? ' (' + unit + ')' : ''),
                [12, 12, 12, 12, 13, 13, 13, 13],
                0,
                cv.head,
                cv.rows(id),
            );
        }
    }
    for (const { r, d, ranked } of details) {
        const { unit, scale, values } = display(r);
        const row = labels.get(r.id);
        const constant = r.lo === r.hi;
        add('Heading1', ++section + '　' + name(r.id), !constant || results.length >= 5);
        if (row.kind === 'expr')
            add('Note', r.id + ' = ' + row.expr + (row.unit ? '　（' + row.unit + tr('）') : ''));
        const suffix = unitText(unit);
        if (cols.length === 6) {
            if (constant)
                add('Normal', tr('全部模拟结果均为 ') + values[0] + suffix + tr('，样本标准差为 0。'));
            else
                add(
                    'Normal',
                    tr('均值为 ') +
                        values[0] +
                        suffix +
                        tr('，中位数为 ') +
                        values[2] +
                        suffix +
                        tr('。P5 至 P95 为 ') +
                        values[1] +
                        (unit === '%' ? '%' : '') +
                        tr(' 至 ') +
                        values[3] +
                        suffix +
                        tr('。'),
                );
        }
        if (r.interval && enabled('interval')) {
            const bounds = r.interval.bounds.map((x) => +(x / scale).toPrecision(15));
            const probs = r.interval.counts.map((c) => percent(c / model.n));
            add(
                'Normal',
                tr('选定闭区间') +
                    ' [' +
                    bounds.join(', ') +
                    ']' +
                    suffix +
                    '　' +
                    ['左侧概率', '区间概率', '右侧概率']
                        .map((key, i) => tr(key) + ' ' + probs[i])
                        .join(' · '),
            );
        }
        if (enabled('histogram'))
            figure(
                (dpi) => reportHistogram(r, model.n, unit, scale, dpi),
                name(r.id) + tr('的模拟分布'),
            );
        if (!d) continue;
        if (!d.rows.length) {
            add(
                'Normal',
                tr('敏感性分析使用') +
                    sample(d.n) +
                    tr('。') +
                    (tr(d.note) || tr('没有可用的变化输入')) +
                    tr('，无法估计敏感性指标。'),
            );
            continue;
        }
        if (ranked.length) {
            const top = ranked.slice(0, 12);
            const best = top[0];
            const strength = unsigned ? tr('数值最大') : tr('绝对值最大');
            add(
                'Normal',
                name(best.id) + tr('的') + metric + strength + tr('，为 ') + fmt(best[key]) + tr('。'),
            );
            if (enabled('bars'))
                figure(
                    (dpi) => reportBars(top, key, unsigned, labels, fmt, dpi),
                    name(r.id) +
                        tr('的') +
                        metric +
                        (ranked.length > top.length ? tr('（前 12 项）') : ''),
                );
        } else add('Note', metric + tr('在本次模拟中未定义。'));
        if (!enabled('sensitivity')) continue;
        const keys = options?.columns ?? Object.keys(sensitivityColumns);
        const widths =
            keys.length === 10
                ? [6, 9, 11, 9, 9, 9, 10, 9, 9, 9, 10]
                : [16, ...keys.map(() => 84 / keys.length)];
        if (keys.length)
            table(
                r.id + tr(' 的敏感性分析结果'),
                widths,
                1,
                [tr('输入'), ...keys.map((k) => sensitivityColumns[k])],
                d.rows.map((x) => [x.id, ...keys.map((k) => compact(x[k]))]),
            );
        add(
            'Note',
            tr('注　分析样本量为 ') +
                number(d.n) +
                tr('。线性回归 R² 为 ') +
                fmt(d.r2) +
                tr('，秩回归 R² 为 ') +
                fmt(d.rankR2) +
                tr('。'),
        );
    }
    const heading = (title) => add('Heading1', ++section + '　' + tr(title));
    if (options)
        researchNotes({ model, inputs, results, cols, add, table, name, enabled, convergence, heading });
    if (enabled('methods')) {
        if (options) {
            heading('方法学说明');
            add(
                'Normal',
                researchVersion +
                    ' · ' +
                    method +
                    ' · N = ' +
                    model.n +
                    ' · ' +
                    tr('随机种子') +
                    ' ' +
                    (convergence?.seeds || [model.seed]).join(', '),
            );
            add(
                'Normal',
                model.method === 'lhs'
                    ? english()
                        ? 'For each random input, one probability was sampled per equal-probability stratum, transformed by the inverse CDF and shuffled independently.'
                        : '每个随机输入的累积概率区间等分为 N 层，各层随机取一点，经逆分布函数转换后独立随机打乱。'
                    : english()
                        ? 'Independent uniform draws were transformed using each input’s inverse CDF.'
                        : '对各随机输入独立生成均匀随机数，利用逆分布函数转换为输入样本。',
            );
            if (convergence)
                add(
                    'Note',
                    english()
                        ? 'Reported results use the first seed at the final stage.'
                        : '报告结果采用末档第一个种子的样本。',
                );
        } else
            add(
                'Heading1',
                ++section + tr('　模型设定与指标说明'),
                results.length >= 3 || details.some((x) => x.d?.rows.length),
            );
        if (inputs.length) {
            const kinds = {
                fixed: tr('常量'),
                pert: 'PERT',
                tri: tr('三角'),
                uniform: tr('均匀'),
                normal: tr('正态'),
                lognormal: tr('对数正态'),
            };
            const param = (x) => (options ? String(x) : String(+x.toPrecision(12)));
            const detail = inputs.map((r) => {
                const p = r.p.map(param);
                const vals =
                    r.kind === 'lognormal'
                        ? [tr('ln 均值') + ' ' + p[0], tr('ln 标准差') + ' ' + p[1], '—']
                        : r.kind === 'normal'
                            ? [tr('均值 ') + p[0], tr('标准差 ') + p[1], '—']
                            : r.kind === 'fixed'
                            ? [p[0], '—', '—']
                            : r.kind === 'uniform'
                                ? [p[0], '—', p[1]]
                                : p;
                return [
                    name(r.id) + (r.unit ? tr('（') + r.unit + tr('）') : ''),
                    kinds[r.kind],
                    ...vals,
                ];
            });
            const bounded =
                inputs.every((r) => ['pert', 'tri', 'fixed'].includes(r.kind)) &&
                inputs.some((r) => r.kind !== 'fixed');
            const head = bounded
                ? [tr('最小值'), tr('众数'), tr('最大值')]
                : [tr('参数 1'), tr('参数 2'), tr('参数 3')];
            if (bounded) for (const row of detail) if (row[1] === tr('常量')) row[3] = row[4] = row[2];
            table(
                tr('输入变量与分布参数'),
                [40, 9, 17, 17, 17],
                2,
                [tr('输入'), tr('分布'), ...head],
                detail,
            );
            const notes = [];
            const has = (k) => inputs.some((r) => r.kind === k);
            if (!bounded && (has('pert') || has('tri')))
                notes.push(
                    (has('pert') && has('tri')
                        ? tr('PERT 和三角分布')
                        : has('pert')
                            ? tr('PERT 分布')
                            : tr('三角分布')) + tr('的参数依次为最小值、众数和最大值。'),
                );
            if (has('pert')) notes.push(tr('PERT 权重为 4。'));
            if (has('uniform')) notes.push(tr('均匀分布的参数 1 和参数 3 分别为下限和上限。'));
            if (has('fixed') && !bounded) notes.push(tr('常量只列固定值。'));
            add(
                'Note',
                tr('注　') +
                    (inputs.some((r) => r.kind !== 'fixed') ? tr('各随机输入独立抽样。') : '') +
                    notes.join('') +
                    tr('参数按模型原始单位列示。'),
            );
        }
        if (formulas.length) {
            table(
                tr('计算公式与输出选择'),
                [32, 46, 12, 10],
                4,
                [tr('变量'), tr('表达式'), tr('单位'), tr('输出')],
                formulas.map((r) => [name(r.id), r.expr, r.unit || '—', r.out ? tr('是') : tr('否')]),
            );
            const scales = results.map((r) => display(r).scale);
            add(
                'Note',
                tr('注　同一标识在各公式中引用同一组样本。') +
                    (scales.includes(1e8) ? tr('均值绝对值达到 1 亿元的金额以亿元展示。') : '') +
                    (scales.includes(0.01) ? tr('比例以百分数展示。') : ''),
            );
        }
        if (analysis) {
            add(
                'Normal',
                tr(
                    'Pearson 和 Spearman 分别衡量线性相关和秩相关。Kendall τ-b 衡量排序一致性，并校正并列值。PCC 和 PRCC 分别为偏相关和偏秩相关系数。',
                ),
            );
            add(
                'Normal',
                tr(
                    'OLS 为原始单位下的多元回归斜率，SRC 和 SRRC 分别为标准化回归和标准化秩回归系数。ΔR² 是剔除单个输入后线性回归 R² 的下降量。η² 是按输入平均秩分成至多十组后，组间平方和占总平方和的比例。',
                ),
            );
        }
    }
    return blocks;
}

// Use the same blocks for the browser print dialog. Isolate the paper from the
// interactive tables, controls and the sensitivity panel's shadow tree.
/**
 * 将报告排版到打印页面。
 *
 * @param {Array} blocks 报告内容块
 */
function printPaper(blocks) {
    const paper = document.createElement('article');
    paper.id = 'printPaper';
    const style = document.createElement('style');
    style.textContent = `
 #printPaper{display:none}
 @page{size:A4 portrait;margin:22mm 20mm}
 @media print {
  body:has(#printPaper){margin:0;padding:0;background:white;max-width:none}
  body:has(#printPaper)>:not(#printPaper){display:none!important}
  #printPaper{display:block;color:black;font:12pt/1.35 "Times New Roman",SimSun,"宋体",serif;overflow-wrap:anywhere;print-color-adjust:exact}
  #printPaper p{margin:0 0 6pt;break-inside:avoid}
  #printPaper .Title,#printPaper .Subtitle,#printPaper .Meta,#printPaper .Heading1,#printPaper .TableTitle{break-after:avoid}
  #printPaper .Title{font-size:18pt;text-align:center;font-weight:bold}
  #printPaper .Subtitle{font-size:12.5pt;text-align:center}
  #printPaper .Meta{text-align:center;font-size:10.5pt}
  #printPaper .Heading1{font-size:14.5pt;font-weight:bold;margin:11pt 0 6pt}
  #printPaper .TableTitle{font-weight:bold;text-align:center;margin:7pt 0 5pt;font-size:11pt}
  #printPaper .Note{font-size:10.5pt;margin:5pt 0}
  #printPaper table{border-collapse:collapse;table-layout:fixed;width:100%;border-block:1.5pt solid black;white-space:normal;margin:0;font:10pt/1.18 "Times New Roman",SimSun,"宋体",serif}
  #printPaper tr{break-inside:avoid;background:white}
  #printPaper thead{display:table-header-group;break-after:avoid}
  #printPaper :is(td,th){padding:2.5pt 2pt;text-align:right;color:black;border:0;background:white;font-size:10pt;white-space:normal}
  #printPaper th{border-bottom:.75pt solid black}
  #printPaper .left{text-align:left}
  #printPaper figure{break-inside:avoid;text-align:center;font-size:11pt;margin:6pt 0}
  #printPaper canvas{display:block;width:100%;margin-bottom:4pt}
 }`;
    paper.append(style);
    for (const b of blocks) {
        if (b.type === 'Table') {
            const t = document.createElement('table');
            const group = document.createElement('colgroup');
            for (const width of b.widths) {
                const col = document.createElement('col');
                col.style.width = width + '%';
                group.append(col);
            }
            t.append(group);
            const head = t.createTHead(),
                body = t.createTBody();
            b.rows.forEach((row, i) => {
                const tr = (i ? body : head).insertRow();
                row.forEach((v, j) => {
                    const cell = document.createElement(i ? 'td' : 'th');
                    cell.textContent = v;
                    if (j < b.left) cell.className = 'left';
                    tr.append(cell);
                });
            });
            paper.append(t);
        } else if (b.type === 'Figure') {
            const fig = document.createElement('figure'),
                caption = document.createElement('figcaption');
            caption.textContent = b.text;
            fig.append(b.draw(blocks.length > 250 ? 2 : 4), caption);
            paper.append(fig);
        } else {
            const p = document.createElement('p');
            p.className = b.type;
            p.textContent = b.text;
            if (b.newPage) p.style.breakBefore = 'page';
            paper.append(p);
        }
    }
    document.body.append(paper);
}

/**
 * 绑定报告导出和打印事件。
 *
 * @param {Function} getSnapshot 当前快照读取器
 */
function bindReport(getSnapshot) {
    const el = (id) => document.getElementById(id);

    /**
     * 获取当前敏感性分析选项。
     *
     * @returns {Array} 输出标识和指标键
     */
    function selection() {
        const root = el('sensitivity')?.shadowRoot;
        return [
            root?.querySelector('#output')?.value,
            root?.querySelector('#metric')?.value || 'spearman',
        ];
    }
    if (el('archive')) bindResearchExports(getSnapshot, selection);
    el('word').onclick = () => {
        const data = getSnapshot();
        if (!data) return;
        try {
            const [id, key] = selection();
            const file = reportDocx(reportBlocks(data, id, key));
            const a = document.createElement('a');
            const title = String(data.model.title || tr('模型'))
                .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
                .slice(0, 80);
            a.download = title + '_' + data.model.method + '_' + data.model.n + tr('_模拟报告.docx');
            a.href = URL.createObjectURL(file);
            a.click();
            setTimeout(() => URL.revokeObjectURL(a.href), 10000);
        } catch (e) {
            alert(tr('报告导出失败，') + e.message);
        }
    };
    el('print').onclick = () => window.print();
    window.addEventListener('beforeprint', () => {
        el('printPaper')?.remove();
        const data = getSnapshot();
        if (data) printPaper(reportBlocks(data, ...selection()));
    });
    window.addEventListener('afterprint', () => el('printPaper')?.remove());
}
