/**
 * 管理数据来源、报告选项及可复现性存档。
 * @module research
 */

// Browser-only research controls. The Python viewer uses the default report.
/** 写入复现存档的程序版本。 */
const researchVersion = 'MC Web 1.1.0';
/** 来源信息字段及其标签。 */
const sourceFields = {
    reference: '文献来源',
    doi: 'DOI',
    year: '年份',
    basis: '数据依据',
    notes: '备注',
};

/**
 * 创建行级来源编辑按钮。
 *
 * @param {Object} row 模型行
 * @returns {HTMLButtonElement} 来源按钮
 */
function sourceButton(row) {
    const button = document.createElement('button');
    button.className = 'quick sourceOpen';
    button.textContent = tr('来源') + (row.source ? ' ✓' : '');
    button.title = tr('参数来源') + ' · ' + (row.source?.reference || row.id);
    button.onclick = () => {
        const dialog = $('sourceDialog'),
            fields = $('sourceFields');
        $('sourceTitle').textContent = tr('参数来源') + ' · ' + row.id + ' ' + displayField(row, 'name');
        fields.replaceChildren();
        for (const [key, title] of Object.entries(sourceFields)) {
            const label = document.createElement('label');
            const field = document.createElement(['year', 'doi'].includes(key) ? 'input' : 'textarea');
            label.textContent = tr(title);
            field.name = key;
            field.value = row.source?.[key] ?? '';
            label.append(field);
            fields.append(label);
        }
        $('sourceSave').onclick = () => {
            const source = {};
            for (const field of fields.querySelectorAll('input,textarea')) {
                if (field.value.trim()) source[field.name] = field.value.trim();
            }
            if (Object.keys(source).length) row.source = source;
            else delete row.source;
            dialog.close();
            change();
            render();
        };
        dialog.showModal();
    };
    return button;
}
/** 与模拟结果统计量顺序一致的列标题。 */
const statsTitles = ['均值', 'P5', '中位数', 'P95', '标准差', '负值占比'];

/**
 * 重建报告选项。
 *
 * @param {boolean} [keep=false] 是否保留已有选择
 */
function researchControls(keep = false) {
    const root = $('choices');
    const old = keep ? reportOptions() : null;
    root.replaceChildren();

    /**
     * 创建一组报告复选框。
     *
     * @param {string} title 标题
     * @param {Object} items 选项映射
     * @param {string} key 分组键
     */
    function group(title, items, key) {
        const box = document.createElement('fieldset'),
            legend = document.createElement('legend');
        legend.textContent = tr(title);
        box.append(legend);
        for (const [id, name] of Object.entries(items)) {
            const label = document.createElement('label'),
                input = document.createElement('input');
            input.type = 'checkbox';
            input.name = key;
            input.value = id;
            input.checked = !old || old[key].includes(id);
            input.onchange = () => {
                if (key === 'ids' && !root.querySelector('[name=ids]:checked')) {
                    input.checked = true;
                    alert(tr('请至少保留一项结果'));
                }
            };
            label.append(input, name);
            box.append(label);
        }
        root.append(box);
    }
    group(
        '报告章节与图表',
        Object.fromEntries(
            Object.entries({
                methods: '方法学说明',
                sources: '参数来源',
                assumptions: '模型假设',
                uncertainty: '不确定性说明',
                histogram: '分布图',
                bars: '敏感性排序图',
                sensitivity: '敏感性表格',
                interval: '概率区间',
                ...(snapshot.convergence ? { convergence: '收敛性分析' } : {}),
            }).map(([k, v]) => [k, tr(v)]),
        ),
        'sections',
    );
    group('描述性统计量', statsTitles.map(tr), 'stats');
    group('敏感性明细列', sensitivityColumns, 'columns');
    group(
        '报告项目',
        Object.fromEntries(
            snapshot.results.map((r) => {
                const row = model.rows.find((x) => x.id === r.id);
                return [r.id, r.id + ' · ' + displayField(row, 'name')];
            }),
        ),
        'ids',
    );
}

/**
 * 收集当前勾选的报告项目。
 *
 * @returns {Object} 报告配置
 */
function reportOptions() {
    const checked = (name) =>
        Array.from($('choices').querySelectorAll('input[name=' + name + ']:checked'), (x) => x.value);
    return {
        columns: checked('columns'),
        sections: checked('sections'),
        ids: checked('ids'),
        stats: checked('stats'),
    };
}

/**
 * 将数据来源和复现信息写入报告。
 *
 * @param {Object} context 模型、统计量和排版函数
 */
function researchNotes({
    model,
    inputs,
    results,
    cols,
    add,
    table,
    name,
    enabled,
    convergence,
    heading,
}) {
    const en = english();
    if (enabled('sources') && inputs.length) {
        heading('参数来源');
        table(
            tr('参数来源与数据依据'),
            [20, 30, 21, 29],
            4,
            ['输入', '文献来源', '年份 / DOI', '数据依据与备注'].map(tr),
            inputs.map((r) => {
                const s = r.source || {};
                return [
                    name(r.id),
                    s.reference || '—',
                    [s.year, s.doi].filter(Boolean).join(' / ') || '—',
                    [s.basis, s.notes && tr('备注') + ' · ' + s.notes].filter(Boolean).join(' ｜ ') ||
                        '—',
                ];
            }),
        );
    }
    if (enabled('assumptions')) {
        heading('模型假设');
        add(
            'Normal',
            en
                ? 'Random inputs are sampled independently. Each reference to a variable reuses its value within a run.'
                : '各随机输入独立抽样。同次模拟中，重复引用同一变量时使用同一取值。',
        );
        if (inputs.length)
            table(
                tr('参数范围'),
                [40, 60],
                2,
                [tr('输入'), tr('参数范围')],
                inputs.map((r) => {
                    const range =
                        r.kind === 'normal'
                            ? '(−∞, +∞)'
                            : r.kind === 'lognormal'
                                ? '(0, +∞)'
                                : r.kind === 'fixed'
                                ? String(r.p[0])
                                : '[' + r.p[0] + ', ' + r.p.at(-1) + ']';
                    return [name(r.id), range + ' ' + (r.unit || '')];
                }),
            );
        if (inputs.some((r) => ['normal', 'lognormal'].includes(r.kind)))
            add(
                'Note',
                en
                    ? 'Ranges are theoretical. The normal quantile grid spans −8 to +8 standard deviations, on the log scale for lognormal inputs.'
                    : '表中为理论范围。正态分位数网格限于均值上下 8 个标准差，对数正态在对数尺度上应用此限制。',
            );
        add(
            'Normal',
            en
                ? 'Formulas must be acyclic. Every evaluated operation must be finite. Division requires a nonzero divisor, log requires a positive argument and square root requires a nonnegative argument.'
                : '公式不得循环引用。每步计算结果须为有限值，除数不得为零，对数真数须为正，平方根的被开方数不得为负。',
        );
    }
    if (enabled('uncertainty')) {
        heading('不确定性说明');
        add(
            'Normal',
            en
                ? 'Input distributions propagate assumed variation and parameter uncertainty into the output spread. Output percentiles describe simulated outcomes. Fixed inputs contribute no variation.'
                : '输入分布将假定的自然变异或参数不确定性传递至输出。输出分位数描述模拟结果的分布，固定输入不贡献变异。',
        );
        add(
            'Normal',
            en
                ? 'Finite sampling introduces numerical uncertainty in estimated means and quantiles. More runs can reduce sampling error but cannot correct biased inputs or model assumptions.'
                : '有限抽样会使均值和分位数估计随随机种子波动。增加次数可减小抽样误差，无法消除输入偏差或模型假设带来的影响。',
        );
        if (convergence) {
            add(
                'Note',
                en
                    ? 'Across-seed ranges measure empirical stability only.'
                    : '不同种子间的极差仅反映经验稳定性。',
            );
        } else if (model.method === 'mc' && cols.includes(0)) {
            add(
                'Note',
                en
                    ? 'For independent runs the estimated standard error of the mean is the sample standard deviation divided by √N.'
                    : '普通独立抽样下，均值的估计标准误为样本标准差除以 √N。',
            );
            table(
                tr('均值标准误'),
                [45, 20, 35],
                2,
                [tr('项目'), tr('原始单位'), tr('均值标准误')],
                results.map((r) => [
                    name(r.id),
                    model.rows.find((x) => x.id === r.id).unit || '—',
                    String(+(r.stats[4] / Math.sqrt(model.n)).toPrecision(6)),
                ]),
            );
        } else
            add(
                'Note',
                en
                    ? 'Single seed only. Repeat with independent seeds to assess simulation error.'
                    : '本次仅使用一个种子，未量化模拟误差。可开启多种子收敛性分析评估估计值的波动。',
            );
    }
}

// The report draws only rectangles, lines and text. Keep SVG text editable.
/**
 * 创建与位图接口兼容的矢量画布。
 *
 * @param {number} height 图高（磅）
 * @returns {Object} 矢量画布和绘图方法
 */
function vectorChart(height) {
    const ns = 'http://www.w3.org/2000/svg',
        canvas = document.createElementNS(ns, 'svg');
    const measure = document.createElement('canvas').getContext('2d');
    measure.font = '10.5px "Times New Roman", SimSun, serif';

    /**
     * 批量设置图形属性。
     *
     * @param {Element} node 目标节点
     * @param {Object} values 属性映射
     * @returns {Element} 原节点
     */
    function attrs(node, values) {
        for (const [k, v] of Object.entries(values)) node.setAttribute(k, v);
        return node;
    }
    attrs(canvas, {
        width: '482pt',
        height: height + 'pt',
        viewBox: '0 0 482 ' + height,
        'font-family': 'Times New Roman, SimSun, serif',
        'font-size': 10.5,
    });

    /**
     * 创建图形并追加到画布。
     *
     * @param {string} tag 标签名
     * @param {Object} values 属性映射
     * @returns {SVGElement} 新图形
     */
    function draw(tag, values) {
        const node = attrs(document.createElementNS(ns, tag), values);
        canvas.append(node);
        return node;
    }
    const ctx = {
        fillStyle: '#fff',
        measureText: (value) => measure.measureText(value),

        /**
         * 用当前填充色绘制矩形，负宽度向左延伸。
         * @param {number} x 起点横坐标
         * @param {number} y 起点纵坐标
         * @param {number} w 宽度
         * @param {number} h 高度
         */
        fillRect(x, y, w, h) {
            draw('rect', {
                x: Math.min(x, x + w),
                y,
                width: Math.abs(w),
                height: h,
                fill: this.fillStyle,
            });
        },
    };
    ctx.fillRect(0, 0, 482, height);

    /**
     * 绘制矢量线段。
     *
     * @param {number} x1 起点横坐标
     * @param {number} y1 起点纵坐标
     * @param {number} x2 终点横坐标
     * @param {number} y2 终点纵坐标
     * @param {string} [stroke='#000'] 颜色
     * @param {number} [weight=0.7] 线宽
     * @param {Array} [dash=[]] 虚线间隔
     */
    function line(x1, y1, x2, y2, stroke = '#000', weight = 0.7, dash = []) {
        draw('line', {
            x1,
            y1,
            x2,
            y2,
            stroke,
            'stroke-width': weight,
            'stroke-dasharray': dash.join(' ') || 'none',
        });
    }

    /**
     * 添加矢量文字。
     *
     * @param {string|number} value 标签
     * @param {number} x 横坐标
     * @param {number} y 纵坐标
     * @param {string} [align='center'] 对齐方式
     * @param {number} [width=480] 最大宽度
     */
    function text(value, x, y, align = 'center', width = 480) {
        const t = draw('text', {
            x,
            y,
            'text-anchor': { center: 'middle', left: 'start', right: 'end' }[align],
            'dominant-baseline': 'central',
        });
        t.textContent = value;
        if (ctx.measureText(value).width > width)
            attrs(t, { textLength: width, lengthAdjust: 'spacingAndGlyphs' });
    }
    return { canvas, ctx, line, text };
}

// Replace the browser's default PNG density with pixels per metre.
/**
 * 写入印刷分辨率信息。
 *
 * @param {HTMLCanvasElement} canvas 源画布
 * @param {number} dpi 每英寸点数
 * @returns {Promise<Blob>} 带分辨率的图片
 */
async function publicationPNG(canvas, dpi) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve));
    const bytes = new Uint8Array(await blob.arrayBuffer()),
        view = new DataView(bytes.buffer);
    const chunk = new Uint8Array(21),
        data = new DataView(chunk.buffer);
    data.setUint32(0, 9);
    chunk.set([112, 72, 89, 115], 4);
    for (const offset of [8, 12]) data.setUint32(offset, Math.round(dpi / 0.0254));
    chunk[16] = 1;
    let crc = -1;
    for (const byte of chunk.subarray(4, 17)) {
        crc ^= byte;
        for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    data.setUint32(17, ~crc);
    const parts = [bytes.subarray(0, 33), chunk];
    for (let pos = 33; pos < bytes.length; ) {
        const end = pos + 12 + view.getUint32(pos);
        if (view.getUint32(pos + 4) !== 0x70485973) parts.push(bytes.subarray(pos, end));
        pos = end;
    }
    return new Blob(parts, { type: 'image/png' });
}

/**
 * 绑定科研存档导出操作。
 *
 * @param {Function} getSnapshot 快照读取器
 * @param {Function} selection 当前图表选择读取器
 */
function bindResearchExports(getSnapshot, selection) {
    $('picture').onclick = async () => {
        const data = getSnapshot();
        if (!data) return;
        try {
            const id = $('pick').value,
                kind = $('pictureKind').value,
                dpi = +$('resolution').value;
            data.options = { ids: [id], stats: [], sections: [kind, 'interval'] };
            const fig = reportBlocks(data, ...selection()).find((b) => b.type === 'Figure');
            if (!fig) return alert(tr('当前项目没有可绘制的敏感性指标'));
            const chart = fig.draw(dpi / 72);
            const file = dpi
                ? await publicationPNG(chart, dpi)
                : new Blob([new XMLSerializer().serializeToString(chart)], { type: 'image/svg+xml' });
            download(file, id + '_' + kind + (dpi ? '_' + dpi + 'dpi.png' : '.svg'));
        } catch (e) {
            alert(tr('报告导出失败，') + e.message);
        }
    };
    $('archive').onclick = async () => {
        const data = getSnapshot();
        if (!data) return;
        try {
            const [focus, metric] = selection();
            const report = reportDocx(reportBlocks(data, focus, metric));
            const json = (value) => fflate.strToU8(JSON.stringify(value, null, 2));
            const files = {
                'model.json': json(model),
                'results.csv': fflate.strToU8(resultsCSV(data.results)),
                'manifest.json': json({
                    version: researchVersion,
                    language: document.documentElement.lang,
                    method: model.method,
                    seed: model.seed,
                    actualRuns: data.model.n,
                    convergence: data.convergence,
                    focus,
                    metric,
                    options: data.options,
                    intervals: Object.fromEntries(data.results.map((r) => [r.id, r.interval?.bounds])),
                }),
            };
            files['report.docx'] = new Uint8Array(await report.arrayBuffer());
            download(
                new Blob([fflate.zipSync(files, { level: 1 })], { type: 'application/zip' }),
                'zip',
            );
        } catch (e) {
            alert(tr('报告导出失败，') + e.message);
        }
    };
}
