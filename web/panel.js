/**
 * 管理敏感性指标选择、排名图与导出。
 * @module panel
 */

/** 各敏感性指标的名称和解释。 */
const sensitivityMetrics = {
    spearman: ['Spearman 秩相关', '比较输入与输出的排名，适合单调关系。'],
    pearson: ['Pearson 相关', '衡量原始数值间的线性关系。'],
    tau: ['Kendall τ-b', '根据样本对的排序一致性衡量单调关系，校正并列值。'],
    pcc: ['PCC 偏相关', '剔除其余输入的线性影响后，比较两个残差的相关性。'],
    prcc: ['PRCC 偏秩相关', '先转为平均秩，再控制其余输入的秩。'],
    src: ['SRC 标准化回归', '多元线性回归中，输入增加一个标准差对应的输出标准差变化。'],
    srrc: ['SRRC 标准化秩回归', '对输入和输出的平均秩标准化后进行多元回归。'],
    slope: [
        'OLS 回归斜率',
        '其他输入不变时，输入每增加一个原始单位对应的输出变化。单位不同的斜率不宜直接比较。',
    ],
    delta: ['ΔR² 独立解释量', '移除该输入时线性模型 R² 的下降量。共享解释量使各项之和未必等于总 R²。'],
    eta: [
        'η² 分组相关比',
        '按输入平均秩分成最多十组，计算组间平方和占比。可发现 U 形关系，小样本可能偏高。',
    ],
};

/**
 * 翻译指标名称和说明。
 *
 * @returns {Object} 按指标键索引的文案
 */
function translatedMetrics() {
    return Object.fromEntries(
        Object.entries(sensitivityMetrics).map(([key, pair]) => [key, pair.map(tr)]),
    );
}

/**
 * 初始化或清空敏感性面板。
 *
 * @param {Element} host 容器
 * @param {Object|null} data 分析结果
 * @param {Object} [labels] 变量标签
 * @param {string} [selected] 所选输出
 * @param {Function} [onPick] 选择回调
 */
function sensitivityPanel(host, data, labels, selected, onPick) {
    host.hidden = !data;
    const root = host.shadowRoot || host.attachShadow({ mode: 'open' });
    const previous = root.querySelector('#metric')?.value;
    root.replaceChildren();
    if (!data) return;
    const metrics = translatedMetrics();
    root.innerHTML = `<style>
 :host{display:block;margin:20px 0;font:14px/1.65 "Microsoft YaHei",sans-serif;color:#1c3448}
 :host([hidden]){display:none}
 article{background:white;border:1px solid #dfe5ed;border-radius:4px;padding:20px}
 header,.bar{display:flex;align-items:center;gap:12px}header{flex-wrap:wrap}
 strong{font-size:18px;margin-right:auto}
 select,button{font:inherit;border:1px solid #d0dce7;color:#254359;background:white;padding:7px;border-radius:2px;max-width:100%;cursor:pointer}
 #output{max-width:min(320px,100%)}
 p,small{color:#586d81;font-size:13px}#fit{color:#00786c;font-weight:bold}
 .bar{display:grid;grid-template-columns: minmax(120px,32%) 1fr 92px;margin:9px 0}
 .bar span{overflow-wrap:anywhere}.bar b{text-align:right;font-variant-numeric:tabular-nums}
 .track{height:22px;position:relative;background:#f3f6fa;border-radius:0px}
 .track:after{content:'';position:absolute;left:50%;height:100%;border-left:1px solid #758898}
 .unsigned:after{left:0}
 i{position:absolute;top:3px;height:16px;border-radius:0px;background:#0072b2}
 details{margin-top:15px}summary{cursor:pointer;color:#086e68}
 .scroll{overflow:auto}table{white-space:nowrap;border-collapse:collapse;font-size:13px;text-align:right;width:100%}
 table{border-block:1.5pt solid black}
 th,td{padding:8px}th{border-bottom:.75pt solid black}th:first-child,td:first-child{text-align:left}
 table,.bar{font-family:"Times New Roman",SimSun,"宋体",serif;color:black}
 </style><article><header><strong>敏感性分析</strong><select id="output" aria-label="分析输出"></select><select id="metric" aria-label="分析方法"></select><button>导出全部 CSV ↓</button></header>
 <p id="fit"></p><p id="desc"></p><div id="bars"></div>
 <small>超过 10 万次时仅取前 10 万次分析。仅分析变化的输入，排除输出自身。按绝对值排序。缺少变异、样本不足或共线时，未定义项显示为 —。关联强度不代表因果效应。</small>
 <details><summary>查看全部指标</summary><div class="scroll"><table></table></div></details></article>`;
    bindText(root)();
    const find = (s) => root.querySelector(s),
        output = find('#output'),
        metric = find('#metric');
    const name = (id) => id + ' · ' + (labels[id] || id);
    for (const id of Object.keys(data)) output.add(new Option(name(id), id));
    output.value = selected;
    const keys = Object.keys(metrics);
    for (const k of keys) metric.add(new Option(metrics[k][0], k));
    if (previous) metric.value = previous;
    const fmt = (v) =>
        !Number.isFinite(v)
            ? '—'
            : Math.abs(v) >= 1e4 || (Math.abs(v) > 0 && Math.abs(v) < 0.0001)
                ? v.toExponential(3)
                : v.toFixed(4);

    /**
     * 按当前输出与指标刷新排序结果。
     */
    function render() {
        const d = data[output.value],
            k = metric.value,
            unsigned = k === 'eta' || k === 'delta';
        const rows = d.rows
            .slice()
            .sort(
                (a, b) =>
                    (Number.isFinite(b[k]) ? Math.abs(b[k]) : -1) -
                    (Number.isFinite(a[k]) ? Math.abs(a[k]) : -1),
            );
        find('#fit').textContent =
            tr('分析样本 ') +
            d.n.toLocaleString() +
            tr('　·　线性回归 R² ') +
            fmt(d.r2) +
            tr('　·　秩回归 R² ') +
            fmt(d.rankR2);
        find('#desc').textContent =
            tr(d.note) ||
            metrics[k][1] +
                (unsigned ? tr(' 数值越大，解释量越高。') : tr(' 蓝色向右为正，朱红色向左为负。'));
        const chart = find('#bars'),
            table = find('table');
        chart.replaceChildren();
        table.replaceChildren();
        const head = table.insertRow();
        for (const t of [tr('输入'), ...keys.map((k) => metrics[k][0])]) {
            const th = document.createElement('th');
            th.textContent = t;
            head.append(th);
        }
        const scale = Math.max(...rows.map((r) => Math.abs(r[k]) || 0), Number.MIN_VALUE);
        for (const r of rows) {
            const row = document.createElement('div'),
                v = r[k],
                w = Number.isFinite(v) ? (Math.abs(v) / scale) * (unsigned ? 100 : 50) : 0;
            row.className = 'bar';
            row.innerHTML = '<span></span><div class="track"><i></i></div><b></b>';
            row.firstChild.textContent = name(r.id);
            row.lastChild.textContent = fmt(v);
            if (unsigned) row.children[1].classList.add('unsigned');
            const bar = row.querySelector('i');
            bar.style.width = w + '%';
            bar.style.left = (unsigned ? 0 : v < 0 ? 50 - w : 50) + '%';
            if (v < 0) bar.style.background = '#d55e00';
            chart.append(row);
            const tr = table.insertRow();
            for (const t of [name(r.id), ...keys.map((k) => fmt(r[k]))]) tr.insertCell().textContent = t;
        }
    }
    output.onchange = () => {
        render();
        onPick?.(output.value);
    };
    metric.onchange = render;
    find('button').onclick = () => {
        const quote = (x) =>
            typeof x === 'number'
                ? String(x)
                : '"' +
                    String(x ?? '')
                        .replace(/^\s*[=+@-]/, "'$&")
                        .replaceAll('"', '""') +
                    '"';
        const lines = [
            [
                tr('输出'),
                tr('输入'),
                tr('样本数'),
                tr('线性R²'),
                tr('秩R²'),
                ...keys.map((k) => metrics[k][0]),
                tr('说明'),
            ],
        ];
        for (const [id, d] of Object.entries(data)) {
            for (const r of d.rows.length ? d.rows : [{}])
                lines.push([
                    name(id),
                    r.id ? name(r.id) : '',
                    d.n,
                    d.r2,
                    d.rankR2,
                    ...keys.map((k) => r[k]),
                    tr(d.note),
                ]);
        }
        const a = document.createElement('a');
        a.download = tr('敏感性分析.csv');
        a.href = URL.createObjectURL(
            new Blob(['\ufeff' + lines.map((line) => line.map(quote).join(',')).join('\r\n')], {
                type: 'text/csv',
            }),
        );
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    };
    render();
}
