/**
 * 展示重复模拟的统计波动与收敛趋势。
 * @module convergence
 */

// Shared by the live view, print and Word. Decisions always use unrounded values.
/**
 * 整理收敛阈值和各轮统计量。
 *
 * @param {Object} model 模型
 * @param {Object} convergence 检查记录
 * @returns {Object} 表格与曲线共用的数据
 */
function convergenceView(model, { history, seeds, limit, total, converged }) {
    const { auto, tolerance, probability } = model.convergence;
    const last = history.at(-1),
        ids = last.metrics.map((m) => m.id);
    const count = (n) => n.toLocaleString('en-US');
    const state =
        history.length < 3
            ? '检查点不足'
            : !converged
                ? '达到上限，未收敛'
                : last.n < limit
                ? '已提前停止'
                : '上限处已收敛';
    const yes = (b) => tr(b ? '是' : '否');
    const notes = [
        tr(state) +
            ' · N = ' +
            count(last.n) +
            ' · ' +
            tr('连续达标档数') +
            ' ' +
            last.streak +
            ' · ' +
            tr('自动停止') +
            ' ' +
            yes(auto),
        tr('每种子上限') +
            ' ' +
            count(limit) +
            ' · ' +
            tr('各档合计样本数') +
            ' ' +
            count(total) +
            ' · ' +
            tr('独立重复种子') +
            ' ' +
            seeds.join(', '),
        tr('判定项目') + ' ' + ids.join(', '),
        english()
            ? `All outputs must pass two successive stages. Both stage change and seed range must be ≤ ${tolerance}% for the mean and P95, and ≤ ${probability} percentage points for P(X < 0).`
            : `所有判定项目须连续两档达标。均值和 P95 的档间变化与种子极差均须 ≤ ${tolerance}%，负值概率的两项差值均须 ≤ ${probability} 个百分点。`,
        english()
            ? 'Each stage uses complete independent designs across seeds. Results use the first seed. Cells show absolute change / seed range, divided for mean and P95 by the absolute previous / current primary estimate respectively. A zero denominator passes only for zero difference. This measures empirical stability, not confidence coverage. Zero observed events do not rule out rare events.'
            : '每档按各种子独立完整抽样，结果取首个种子。表中“变化 / 极差”分别为主种子相邻档绝对差和同档各种子最大值与最小值之差。均值和 P95 分别用上一档和本档主种子估计值的绝对值归一化，分母为零时仅零差值达标。此判据衡量经验稳定性，不保证置信水平。未观察到负值也不能排除罕见事件。',
    ];
    const labels = [tr('均值'), 'P95', tr('负值概率')];
    const head = [
        tr('模拟次数'),
        ...labels,
        ...labels.map(
            (s, j) =>
                s +
                ' ' +
                (english() ? 'Δ / range' : '变化 / 极差') +
                (j === 2 ? ' (' + tr('百分点') + ')' : ' (%)'),
        ),
        tr('本项达标'),
    ];
    const num = (x) => (!Number.isFinite(x) ? '∞' : String(+x.toPrecision(6)));
    const format = (v, j) => (j === 2 ? num(v * 100) + '%' : num(v));
    const rows = (id) =>
        history.map(({ n, metrics }) => {
            const { values, change, spread, pass } = metrics[ids.indexOf(id)];
            return [
                count(n),
                ...values.map(format),
                ...spread.map((d, j) => (change ? num(change[j] * 100) : '—') + ' / ' + num(d * 100)),
                change ? yes(pass) : '—',
            ];
        });
    return { notes, ids, head, rows, labels, format, count };
}

/**
 * 绘制单项统计量的变化范围。
 *
 * @param {Object} cv 展示配置
 * @param {Array} history 检查历史
 * @param {number} index 输出索引
 * @param {number} j 统计量索引
 * @returns {string} 曲线标记
 */
function convergenceCurve(cv, history, index, j) {
    const points = history.map(({ n, metrics }) => {
        const { values, bounds } = metrics[index];
        return { n, value: values[j], low: bounds[j][0], high: bounds[j][1] };
    });
    const lo = Math.min(...points.map((p) => p.low)),
        hi = Math.max(...points.map((p) => p.high));
    const x = (i) => (points.length === 1 ? 180 : 90 + (i * 250) / (points.length - 1));
    const y = (v) => (hi === lo ? 72 : 125 - (106 * (v - lo)) / (hi - lo));
    const label = (v) => cv.format(v, j);
    const path = (key) => points.map((p, i) => x(i) + ',' + y(p[key]));
    const tick = (v, pos) =>
        `<text x="81" y="${pos + 4}" text-anchor="end">${label(v)}</text><path stroke="#cedce5" d="M88 ${pos}H343"/>`;
    const line = ['#06796b', '#315997', '#b35023'][j];
    return `<div><b>${cv.labels[j]}</b><svg viewBox="0 0 360 160" font-size="12" fill="#415368" role="img" aria-label="${cv.labels[j]}">
 ${tick(lo, y(lo))}${lo === hi ? '' : tick(hi, y(hi))}
 <polygon fill="${line}" opacity=".13" points="${path('high').concat(path('low').reverse()).join(' ')}"/>
 <polyline fill="none" stroke="${line}" stroke-width="2" points="${path('value').join(' ')}"/>
 ${points
        .map(
            (
                p,
                i,
            ) => `<g><title>N = ${cv.count(p.n)} · ${label(p.value)} [${label(p.low)}, ${label(p.high)}]</title>
 <path d="M${x(i)} ${y(p.low)}V${y(p.high)}" stroke="${line}" opacity=".45"/>
 <circle cx="${x(i)}" cy="${y(p.value)}" r="4" fill="${line}"/></g>`,
        )
        .join('')}
 <text x="${x(0)}" y="150" text-anchor="middle">${cv.count(points[0].n)}</text>
 ${points.length > 1 ? '<text x="345" y="150" text-anchor="end">' + cv.count(points.at(-1).n) + '</text>' : ''}</svg></div>`;
}

/**
 * 更新选中输出的收敛面板。
 *
 * @param {Element} root 容器
 * @param {Object} snapshot 模拟快照
 * @param {string} id 输出标识
 */
function renderConvergence(root, { model, convergence }, id) {
    root.hidden = !convergence;
    root.replaceChildren();
    if (!convergence) return;
    const cv = convergenceView(model, convergence),
        index = cv.ids.indexOf(id);

    /**
     * 向收敛面板插入文本元素。
     * @param {string} tag 标签名
     * @param {string} text 文本
     * @param {Element} [parent=root] 容器
     * @returns {HTMLElement} 新增元素
     */
    const append = (tag, text, parent = root) => {
        const el = document.createElement(tag);
        el.textContent = text;
        parent.append(el);
        return el;
    };
    append('h2', tr('收敛性分析') + ' · ' + id);
    append('p', cv.notes[0]).style.fontWeight = 'bold';
    if (index < 0) append('p', tr('未参与本次收敛判定'));
    else {
        const curves = append('div', '');
        curves.id = 'curves';
        curves.innerHTML = cv.labels
            .map((_, j) => convergenceCurve(cv, convergence.history, index, j))
            .join('');
        const unit = displayField(
            model.rows.find((r) => r.id === id),
            'unit',
        );
        append(
            'p',
            (english()
                ? 'Stages are equally spaced. Lines show the first seed and shading spans all seeds.'
                : '横轴按模拟次数分档等距排列，折线为主种子估计，阴影为各种子取值范围。') +
                ' ' +
                tr('原始单位') +
                ' ' +
                (unit || '—'),
        ).className = 'hint';
        const wrap = append('div', '');
        wrap.className = 'scroll';
        const table = append('table', '', wrap);
        const head = table.createTHead().insertRow(),
            body = table.createTBody();
        for (const title of cv.head) append('th', title, head);
        for (const row of cv.rows(id)) {
            const tr = body.insertRow();
            for (const cell of row) tr.insertCell().textContent = cell;
        }
    }
    for (const line of cv.notes.slice(1)) append('p', line).className = 'hint';
}
