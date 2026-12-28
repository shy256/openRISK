/**
 * 计算样本区间覆盖率并同步直方图选区。
 * @module interval
 */

// Keep sorted samples on the result only for the lifetime of this run.
/**
 * 初始化百分位区间并避免序列化原始样本。
 *
 * @param {Object} r 模拟结果
 */
function initInterval(r) {
    Object.defineProperty(r, 'samples', { enumerable: false });
    setIntervalBounds(r, null, [5, 95]);
}

/**
 * 根据实际值或百分位更新各箱内的样本数。
 *
 * @param {Object} r 模拟结果
 * @param {number[]|null} bounds 区间端点
 * @param {number[]} [percentiles] 百分位端点
 */
function setIntervalBounds(r, bounds, percentiles) {
    const y = r.samples,
        n = y.length;

    /**
     * 二分查找端点前的样本数。
     *
     * @param {number} value 端点
     * @param {boolean} inclusive 是否计入相等值
     * @returns {number} 样本数
     */
    function rank(value, inclusive) {
        let l = 0,
            h = n;
        while (l < h) {
            const m = (l + h) >> 1;
            if (y[m] < value || (inclusive && y[m] === value)) l = m + 1;
            else h = m;
        }
        return l;
    }

    /**
     * 在相邻有序样本之间插值。
     *
     * @param {number} p 百分位数
     * @returns {number} 对应数值
     */
    function quantile(p) {
        const k = ((n - 1) * p) / 100,
            i = Math.floor(k);
        return i === n - 1 ? y[i] : y[i] + (y[i + 1] - y[i]) * (k - i);
    }
    bounds ??= percentiles.map(quantile);
    const left = rank(bounds[0], false),
        end = rank(bounds[1], true);
    // Intersect each bin's sample ranks with [left,end), including ties at either limit.
    let offset = 0;
    const inside = r.bins.map((count) => {
        const start = offset;
        offset += count;
        return Math.max(0, Math.min(offset, end) - Math.max(start, left));
    });
    r.interval = {
        bounds,
        percentiles: percentiles || bounds.map((v) => (100 * rank(v, true)) / n),
        counts: [left, end - left, n - end],
        inside,
    };
}

/**
 * 绑定区间输入框和图形交互。
 *
 * @param {Object} r 模拟结果
 * @param {number} scale 显示比例
 * @param {string} unit 显示单位
 */
function mountInterval(r, scale, unit) {
    const panel = $('interval'),
        svg = $('chart').querySelector('svg');
    const presets = [90, 95, 99],
        labels = ['下限', '上限', '下分位概率 (%)', '上分位概率 (%)'];
    panel.innerHTML =
        '<div class="line"><strong>' +
        tr('概率区间分析') +
        '</strong><span></span>' +
        tr('中央区间') +
        presets.map((p) => '<button>' + p + '%</button>').join('') +
        '</div>' +
        '<div class="fields">' +
        labels
            .map(
                (s, i) =>
                    '<label>' +
                    tr(s) +
                    '<input type="number" step="any" required ' +
                    (i > 1 ? 'min="0" max="100"' : '') +
                    '></label>',
            )
            .join('') +
        '</div>' +
        '<div role="alert"></div><div class="probabilities" aria-live="polite">' +
        ['左侧概率', '区间概率', '右侧概率'].map((s) => '<div>' + tr(s) + '<b></b></div>').join('') +
        '</div>' +
        '<div class="hint">' +
        tr(
            '拖动图中手柄或编辑数值。绿色包含两端，蓝色为区间外。分位数按累计概率插值，重复值可能使实际概率偏离目标。',
        ) +
        '</div>';
    panel.querySelector('span').textContent = unit ? '(' + unit + ')' : '';
    const fields = [...panel.querySelectorAll('input')],
        buttons = panel.querySelectorAll('button');
    const bars = [...svg.querySelectorAll('rect')],
        max = Math.max(...r.bins);
    const selected = bars.map((bar) => {
        bar.setAttribute('fill', '#739bc4');
        const part = bar.cloneNode(false);
        part.setAttribute('fill', '#078577');
        part.style.pointerEvents = 'none';
        bar.after(part);
        return part;
    });
    const { lo, hi } = r;
    const handles = [];
    if (hi > lo)
        for (let i = 0; i < 2; i++) {
            const handle = document.createElementNS(svg.namespaceURI, 'g');
            handle.setAttribute('class', 'boundary');
            handle.innerHTML =
                '<path stroke="#00594f" pointer-events="none" stroke-width="1.6" d="M0 16V180"/>' +
                '<path stroke="transparent" stroke-width="13" d="M0 68V180"/>' +
                '<g transform="translate(0 ' +
                (i ? 55 : 25) +
                ')"><circle r="10" fill="#00594f" stroke="white"/><path d="M-2 -4v8M2 -4v8" stroke="white" stroke-width="1.6"/></g>';
            svg.append(handle);
            handles.push(handle);
            handle.onpointerdown = (e) => {
                e.preventDefault();
                handle.setPointerCapture(e.pointerId);
            };
            handle.onpointermove = (e) => {
                if (!handle.hasPointerCapture(e.pointerId)) return;
                const x = new DOMPoint(e.clientX, e.clientY).matrixTransform(
                    svg.getScreenCTM().inverse(),
                ).x;
                const value = x <= 48 ? lo : x >= 528 ? hi : lo + ((hi - lo) * (x - 48)) / 480;
                const pair = r.interval.bounds.slice();
                pair[i] = i ? Math.max(value, pair[0]) : Math.min(value, pair[1]);
                setIntervalBounds(r, pair);
                paint();
            };
        }

    /**
     * 刷新区间标记和覆盖率。
     *
     * @param {number} [editing=-1] 当前编辑的控件索引
     */
    function paint(editing = -1) {
        const { bounds, percentiles, inside, counts } = r.interval;
        $('word').disabled = $('print').disabled = false;
        panel.querySelector('[role=alert]').textContent = '';
        const values = [...bounds.map((x) => x / scale), ...percentiles];
        fields.forEach((field, i) => {
            if (Math.floor(i / 2) !== editing) field.value = values[i];
        });
        buttons.forEach((button, i) =>
            button.setAttribute(
                'aria-pressed',
                percentiles[0] === (100 - presets[i]) / 2 && percentiles[1] === 100 - percentiles[0],
            ),
        );
        panel
            .querySelectorAll('b')
            .forEach(
                (b, i) =>
                    (b.textContent =
                        ((counts[i] / r.samples.length) * 100).toFixed(
                            r.samples.length > 100000 ? 4 : 3,
                        ) + '%'),
            );
        selected.forEach((bar, i) => {
            const h = (164 * inside[i]) / max;
            bar.setAttribute('height', h);
            bar.setAttribute('y', 180 - h);
        });
        handles.forEach((handle, i) => {
            const x = 48 + 480 * Math.max(0, Math.min(1, (bounds[i] - lo) / (hi - lo)));
            handle.setAttribute('transform', 'translate(' + x + ' 0)');
        });
    }
    buttons.forEach(
        (button, i) =>
            (button.onclick = () => {
                const p = (100 - presets[i]) / 2;
                setIntervalBounds(r, null, [p, 100 - p]);
                paint();
            }),
    );
    fields.forEach(
        (field, i) =>
            (field.oninput = () => {
                const group = i >> 1;
                const pair = fields
                    .slice(group * 2, group * 2 + 2)
                    .map((f) => f.valueAsNumber * (group ? 1 : scale));
                if (
                    !pair.every(Number.isFinite) ||
                    pair[0] > pair[1] ||
                    (group && (pair[0] < 0 || pair[1] > 100))
                ) {
                    $('word').disabled = $('print').disabled = true;
                    panel.querySelector('[role=alert]').textContent = tr(
                        '请填写有效数值，下限不能大于上限，分位概率须在 0–100 之间。',
                    );
                    return;
                }
                setIntervalBounds(r, group ? null : pair, group ? pair : null);
                paint(group);
            }),
    );
    paint();
}
