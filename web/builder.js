/**
 * 提供公式编辑、变量筛选与引用检查。
 * @module builder
 */

/**
 * 为指定行打开公式编辑器。
 *
 * @param {Object} row 模型行
 * @param {Element} field 公式输入框
 */
function openBuilder(row, field) {
    const dialog = $('builder'),
        draft = $('draft'),
        lookup = $('lookup'),
        issue = $('issue');
    $('builderTitle').textContent = tr('快速输入') + ' · ' + row.id + ' ' + displayField(row, 'name');
    draft.value = field.value;
    issue.textContent = '';
    draft.oninput = () => (issue.textContent = '');
    lookup.value = '';
    lookup.placeholder = tr('搜索标识或名称');
    // Follow reverse references once, including forward references in the table.
    const users = new Map(),
        blocked = new Set([row.id]);
    for (const r of model.rows) {
        if (r === row || r.kind !== 'expr') continue;
        const refs = new Set();
        try {
            parse(r.expr, refs);
        } catch {
            continue;
        }
        for (const id of refs) {
            if (!users.has(id)) users.set(id, []);
            users.get(id).push(r.id);
        }
    }
    for (const id of blocked) for (const user of users.get(id) || []) blocked.add(user);

    /**
     * 在光标处插入表达式或包裹选区。
     *
     * @param {string} text 插入内容
     * @param {boolean} [wrap=false] 是否包裹选区
     */
    function insert(text, wrap = false) {
        const start = draft.selectionStart,
            end = draft.selectionEnd;
        const selected = wrap ? draft.value.slice(start, end) : '';
        const prefix = wrap ? text + '(' + selected : text;
        const commas = text === 'where' ? ', , ' : ['min', 'max'].includes(text) ? ', ' : '';
        draft.setRangeText(prefix + (wrap ? commas + ')' : ''), start, end, 'end');
        const pos = start + prefix.length + (selected ? (commas ? 2 : 1) : 0);
        draft.focus();
        draft.setSelectionRange(pos, pos);
        issue.textContent = '';
    }

    /**
     * 添加公式快捷按钮。
     *
     * @param {Element} parent 容器
     * @param {string} label 按钮文字
     * @param {Function} action 点击处理函数
     */
    function button(parent, label, action) {
        const b = document.createElement('button');
        b.textContent = label;
        b.onclick = action;
        parent.append(b);
        return b;
    }

    /**
     * 根据检索词刷新可引用变量。
     */
    function list() {
        const q = lookup.value.trim().toLowerCase(),
            box = $('refs');
        box.replaceChildren();
        for (const expr of [false, true]) {
            const matches = model.rows.filter(
                (r) =>
                    r !== row &&
                    (r.kind === 'expr') === expr &&
                    (r.id + ' ' + displayField(r, 'name')).toLowerCase().includes(q),
            );
            if (!matches.length) continue;
            const heading = document.createElement('small');
            heading.textContent = tr(expr ? '计算公式' : '输入变量');
            box.append(heading);
            for (const r of matches) {
                const b = button(box, displayField(r, 'name'), () => insert(r.id)),
                    id = document.createElement('b');
                id.textContent = r.id;
                b.prepend(id);
                b.disabled = blocked.has(r.id) || !/^[a-zA-Z]\w*$/.test(r.id) || ops.includes(r.id);
                b.title = blocked.has(r.id)
                    ? tr('会造成循环引用')
                    : expr
                        ? r.expr
                        : displayField(r, 'unit') || '';
            }
        }
        if (!box.childElementCount) box.textContent = tr('无匹配项');
    }
    lookup.oninput = list;
    list();
    $('keys').replaceChildren();
    $('functions').replaceChildren();
    for (const key of [...ops.slice(0, 5), '()', ...ops.slice(5, 11), '(', ')', ','])
        button($('keys'), key, () => (key === '()' ? insert('', true) : insert(key)));
    for (const fn of ops.slice(11, -1)) {
        const b = button($('functions'), fn, () => insert(fn, true));
        b.title =
            fn === 'where'
                ? 'where(A > B, A, B)'
                : fn + (['min', 'max'].includes(fn) ? '(A, B)' : '(A)');
    }
    $('discard').onclick = () => dialog.close();
    $('applyExpr').onclick = () => {
        const expr = draft.value.replace(/[\r\n]+/g, ' '),
            refs = new Set();
        try {
            parse(expr, refs);
            for (const id of refs) {
                if (blocked.has(id)) fail('循环引用 ' + id);
                if (!model.rows.some((r) => r.id === id)) fail('未定义变量 ' + id);
            }
        } catch (e) {
            issue.textContent = translateStatus(e.message);
            draft.focus();
            return;
        }
        dialog.close();
        field.focus();
        if (field.value !== expr) {
            field.value = expr;
            field.dispatchEvent(new Event('input', { bubbles: true }));
        }
    };
    dialog.showModal();
    draft.focus();
    draft.setSelectionRange(field.selectionStart, field.selectionEnd);
}
