/**
 * 连接样本导入、分布拟合与参数回填界面。
 * @module fit-ui
 */

/**
 * 绘制样本与理论分布的对照图。
 *
 * @param {Object} fit 拟合数据
 * @param {boolean} qq 是否绘制分位数图
 * @param {Function} t 双语文案选择器
 * @returns {string} 图形标记
 */
function fitPlot({ points, curve }, qq, t) {
    const n = points.length,
        first = points[0],
        last = points.at(-1);
    const lo = Math.min(...first),
        hi = Math.max(...last);
    const frac = (x) => (x - lo) / (hi - lo);
    const X = (x) => (48 + 294 * frac(x)).toFixed(2),
        Y = (y) => (178 - 138 * y).toFixed(2);
    const short = (x) => Number(x.toPrecision(4));
    let marks = '',
        axes = '';
    for (let i = 0; i <= 4; i++) {
        const v = i / 4,
            y = Y(v);
        axes +=
            '<path stroke="#dbe4ed" d="M48 ' +
            y +
            'H342"/><text x="44" y="' +
            (+y + 4) +
            '" text-anchor="end">' +
            short(qq ? lo + (hi - lo) * v : v) +
            '</text>';
    }
    if (qq) {
        marks = '<path stroke="#de8034" stroke-width="2" d="M48 178L342 40"/>';
        const count = Math.min(n, 800);
        for (let j = 0; j < count; j++) {
            const i = Math.round((j * (n - 1)) / (count - 1));
            const [x, q] = points[i];
            marks += '<circle fill="#00796d" cx="' + X(q) + '" cy="' + Y(frac(x)) + '" r="2"/>';
        }
    } else {
        let path = 'M48 178';
        points.forEach(([x], i) => (path += 'H' + X(x) + 'V' + Y((i + 1) / n)));
        const theory = curve.map(([x, y]) => X(x) + ' ' + Y(y)).join(' ');
        marks =
            '<path fill="none" stroke="#00796d" stroke-width="1.7" d="' +
            path +
            'H342"/><polyline fill="none" stroke="#de8034" stroke-width="2" points="' +
            theory +
            '"/>';
    }
    const title = qq
        ? t('Q-Q · 横轴理论分位数，纵轴样本分位数', 'Q-Q · theoretical x, observed y')
        : t('累积分布 · 经验值与理论值', 'CDF · observed and fitted');
    return (
        '<svg role="img" aria-label="' +
        title +
        '" viewBox="0 0 374 208" fill="#304861" font-size="10"><text x="12" y="21" font-size="13" font-weight="bold">' +
        title +
        '</text>' +
        axes +
        '<svg x="48" y="39" style="width:294px" height="140" viewBox="48 39 294 140" overflow="hidden">' +
        marks +
        '</svg><text x="48" y="197">' +
        short(lo) +
        '</text><text x="342" y="197" text-anchor="end">' +
        short(hi) +
        '</text></svg>'
    );
}

/**
 * 打开指定输入行的分布拟合窗口。
 *
 * @param {Object} row 目标行
 */
function openFit(row) {
    const t = (zh, en) => (english() ? en : zh);
    const box = document.createElement('dialog');
    box.id = 'fitDialog';
    box.setAttribute('aria-labelledby', 'fitTitle');
    box.innerHTML = `
 <div class="flex"><h2 id="fitTitle"></h2><button id="fitClose">${t('关闭', 'Close')} ×</button></div>
 <p class="note">${t('文件仅在本机读取。支持 .xlsx 和 UTF-8 逗号分隔 CSV，最大 10 MB。请使用原始数值列，日期和百分比按 Excel 底层数值读取。', 'Local only · .xlsx or UTF-8 comma-separated CSV up to 10 MB. Use raw numbers. Excel dates and percentages use stored values.')}</p>
 <div class="flex"><input type="file" id="fitFile" accept=".csv,.xlsx" aria-label="${t('样本数据', 'Sample data')}">
 <label><input type="checkbox" checked id="fitHeader"> ${t('首行为表头', 'First row is a header')}</label></div>
 <div id="fitSource" hidden><div class="flex"><label>${t('工作表', 'Sheet')} <select id="fitSheet"></select></label>
 <label>${t('数据列', 'Column')} <select id="fitColumn"></select></label></div></div>
 <p hidden id="fitCheck"></p>
 <button id="fitStart" class="primary" disabled>${t('拟合并比较', 'Fit and compare')}</button>
 <p role="status" id="fitStatus"></p>
 <div id="fitResult" hidden>
 <div class="scroll"><table><thead><tr><th>${t('候选分布', 'Distribution')}</th><th>AIC ↓</th><th>BIC</th><th>K-S D</th><th>K-S p</th><th>A-D A²</th><th>A-D p</th></tr></thead><tbody id="fitList"></tbody></table></div>
 <p class="note">${t('假定样本独立同分布且连续。K-S 与 Anderson-Darling 的 p 值由 499 次参数自助抽样得出，每次重新拟合。均匀分布仅计算 A-D 时两端各外扩极差/(n−1)。估计边界时 AIC/BIC 仅供参考。', 'Assumes continuous IID data. K-S and Anderson-Darling p-values use 499 parametric bootstrap refits. Uniform AD alone expands both ends by range/(n−1). AIC/BIC are heuristic for fitted bounds.')}</p>
 <h2>${t('参数与 95% 置信区间', 'Parameters and 95% confidence intervals')}</h2>
 <p id="fitParams"></p>
 <p class="note">${t('绿色为样本，橙色为参考线或拟合曲线。', 'Green shows the sample. Orange shows the reference line or fitted curve.')}</p>
 <div id="fitPlots"></div><footer><button class="primary" id="fitApply"></button></footer></div>`;
    document.body.append(box);
    $('fitTitle').textContent =
        t('从数据拟合 · ', 'Fit data · ') + row.id + ' ' + displayField(row, 'name');
    const file = $('fitFile'),
        sheet = $('fitSheet'),
        column = $('fitColumn'),
        header = $('fitHeader'),
        start = $('fitStart'),
        check = $('fitCheck'),
        status = $('fitStatus'),
        result = $('fitResult'),
        apply = $('fitApply');
    let sheets,
        rows,
        values,
        job,
        chosen,
        version = 0;

    /**
     * 清除上次拟合结果。
     */
    function clear() {
        job?.terminate();
        job = null;
        chosen = null;
        result.hidden = check.hidden = start.disabled = true;
        status.textContent = '';
    }
    box.onclose = () => {
        version++;
        clear();
        box.remove();
    };
    $('fitClose').onclick = () => box.close();
    box.showModal();

    /**
     * 检查当前列并更新可用样本数。
     */
    function quality() {
        clear();
        if (!column.value) return;
        const q = sampleQuality(rows, +column.value, header.checked);
        values = q.values;
        const n = values.length;
        check.hidden = false;
        check.textContent = t(
            `有效 ${n} · 跳过空值 ${q.missing}、非数值或公式 ${q.invalid} · 保留重复值 ${q.ties}`,
            `Valid ${n} · Skipped ${q.missing} blank and ${q.invalid} invalid/formula · Retained ${q.ties} repeats`,
        );
        if (n) check.textContent += ' · [' + fmt(values[0]) + ', ' + fmt(values.at(-1)) + ']';
        if (q.ties)
            check.textContent += t('。重复值会影响连续分布检验。', ' Ties affect continuous tests.');
        if (n && values[0] <= 0)
            check.textContent += t(
                ' 含非正数，跳过对数正态。',
                ' Nonpositive values exclude lognormal.',
            );
        if (n < 8 || n > 10000)
            status.textContent = t(
                '需要 8 至 10,000 个有效观测值。',
                'Requires 8 to 10,000 valid observations.',
            );
        else if (values[0] === values.at(-1))
            status.textContent = t(
                '所有数值相同，建议直接使用常量。',
                'All values match. Use a constant.',
            );
        else start.disabled = false;
    }

    /**
     * 根据工作表刷新可选列。
     */
    function columns() {
        const prev = column.value,
            ids = new Set();
        column.replaceChildren();
        for (const row of rows)
            if (row)
                row.forEach((v, i) => {
                    if (v?.trim()) ids.add(i);
                });
        for (const i of [...ids].sort((a, b) => a - b)) {
            const name = header.checked ? rows[0]?.[i]?.slice(0, 50) : '';
            column.add(new Option('#' + (i + 1) + (name ? ' · ' + name : ''), i));
        }
        if (ids.has(+prev) && prev) column.value = prev;
        quality();
        if (!ids.size) status.textContent = t('工作表为空。', 'Empty sheet.');
    }

    /**
     * 读取当前工作表并更新列选择。
     */
    function read() {
        clear();
        rows = [];
        column.replaceChildren();
        try {
            rows = sheets[sheet.selectedIndex].read();
            columns();
        } catch {
            status.textContent = t('工作表无法读取。', 'Cannot read sheet.');
        }
    }
    file.onchange = async () => {
        const id = ++version;
        clear();
        rows = [];
        sheet.replaceChildren();
        column.replaceChildren();
        $('fitSource').hidden = true;
        if (!file.files.length) return;
        try {
            const data = await sampleSheets(file.files[0]);
            if (id !== version) return;
            if (!data.length) throw Error();
            sheets = data;
            sheets.forEach((s, i) => sheet.add(new Option(s.name, i)));
            $('fitSource').hidden = false;
            read();
        } catch {
            if (id === version)
                status.textContent = t(
                    '无法读取，请检查文件格式和大小。',
                    'Check file format and size.',
                );
        }
    };
    sheet.onchange = read;
    header.onchange = () => {
        if (sheet.options.length) columns();
    };
    column.onchange = quality;

    /**
     * 显示候选分布和拟合指标。
     *
     * @param {Array} fits 拟合结果
     */
    function compare(fits) {
        const best = fits.find((f) => f.kp >= 0.05 && f.ap >= 0.05);
        const label = (f) => tr(types[f.kind][0]);
        status.textContent = best
            ? t(
                    '推荐 ' + label(best) + ' · 两项 p ≥ 0.05 的候选中 AIC 最低。',
                    'Recommended ' + label(best) + ' · lowest AIC with both p ≥ 0.05.',
                )
            : t(
                    '暂无推荐。每个候选至少有一项 p < 0.05，请检查数据或考虑其他分布。',
                    'No recommendation. Each candidate has at least one p < 0.05.',
                );
        const list = $('fitList');
        list.replaceChildren();
        result.hidden = false;
        for (const f of fits) {
            const r = list.insertRow(),
                radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = 'fitChoice';
            radio.value = f.kind;
            radio.setAttribute('aria-label', label(f));
            r.insertCell().append(radio, ' ' + label(f) + (f === best ? ' ★' : ''));
            for (const key of ['aic', 'bic', 'ks', 'kp', 'ad', 'ap']) {
                const cell = r.insertCell();
                cell.textContent = f[key].toFixed(key.length === 3 ? 2 : 4);
                if (key.endsWith('p') && f[key] < 0.05) cell.className = 'bad';
            }

            /**
             * 展示当前候选分布的参数和诊断图。
             */
            function select() {
                chosen = f;
                radio.checked = true;
                for (const el of list.rows) el.classList.toggle('selected', el === r);
                $('fitParams').textContent = f.p
                    .map(
                        (v, i) =>
                            tr(types[f.kind][i + 1]) +
                            ' ' +
                            fmt(v) +
                            '  [' +
                            f.ci[i].map(fmt).join(', ') +
                            ']',
                    )
                    .join('　·　');
                $('fitPlots').innerHTML = fitPlot(f, true, t) + fitPlot(f, false, t);
                apply.textContent = t('将', 'Apply ') + label(f) + t('写入 ', ' to ') + row.id;
            }
            radio.onchange = select;
            r.onclick = (e) => {
                if (e.target !== radio) select();
            };
            if (f === (best || fits[0])) select();
        }
    }
    start.onclick = () => {
        clear();
        check.hidden = false;
        status.textContent = t('正在拟合并进行参数自助检验…', 'Fitting and running bootstrap tests…');
        const url = URL.createObjectURL(
            new Blob(
                ['const fit=(' + fitEngine.toString() + ')();onmessage=e=>postMessage(fit(e.data))'],
                { type: 'text/javascript' },
            ),
        );
        const w = (job = new Worker(url));
        URL.revokeObjectURL(url);

        /**
         * 结束计算并处理可用的拟合结果。
         *
         * @param {Array} fits 候选分布
         */
        function finish(fits) {
            if (job !== w) return;
            w.terminate();
            job = null;
            start.disabled = false;
            if (fits.length) compare(fits);
            else
                status.textContent = t(
                    '拟合失败，请检查数据范围。',
                    'Fit failed. Check the data range.',
                );
        }
        w.onerror = () => finish([]);
        w.onmessage = (e) => finish(e.data);
        w.postMessage(values);
    };
    apply.onclick = () => {
        if (!chosen || !model.rows.includes(row)) return;
        row.kind = chosen.kind;
        row.p = chosen.p.slice();
        box.close();
        change();
        render();
    };
}
