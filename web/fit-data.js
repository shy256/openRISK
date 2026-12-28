/**
 * 读取CSV与Excel样本并统计数据质量。
 * @module fit-data
 */

/**
 * 解析带引号的分隔文本。
 *
 * @param {string} text 文件内容
 * @returns {Array} 样本行
 */
function sampleCSV(text) {
    const rows = [];
    let row = [],
        field = '',
        quoted = false;
    for (let i = 0; i < text.length; i++) {
        const c = text[i];
        if (c === '"') {
            if (quoted && text[i + 1] === '"') {
                field += '"';
                i++;
            } else if (!quoted && field) throw Error();
            else quoted = !quoted;
        } else if (!quoted && (c === ',' || c === '\r' || c === '\n')) {
            row.push(field);
            field = '';
            if (c !== ',') {
                rows.push(row);
                row = [];
                if (c === '\r' && text[i + 1] === '\n') i++;
            }
        } else field += c;
    }
    if (quoted) throw Error();
    if (row.length || field || text.endsWith('"')) rows.push([...row, field]);
    return rows;
}

/**
 * 按文件类型创建工作表读取器。
 *
 * @param {File} file 样本文件
 * @returns {Promise<Array>} 可读取的工作表
 */
async function sampleSheets(file) {
    if (file.size > 10 * 1024 ** 2) throw Error();
    if (/\.csv$/i.test(file.name)) {
        const rows = sampleCSV(await file.text());
        return [{ name: 'CSV', read: () => rows }];
    }
    if (!/\.xlsx$/i.test(file.name)) throw Error();
    let total = 0;
    const zip = fflate.unzipSync(new Uint8Array(await file.arrayBuffer()), {
        filter: (f) => {
            if (
                !/^xl\/(workbook|_rels\/workbook\.xml\.rels|sharedStrings|worksheets\/sheet\d+)(\.xml)?$/.test(
                    f.name,
                )
            )
                return false;
            total += f.originalSize;
            if (total > 32 * 1024 ** 2) throw Error();
            return true;
        },
    });

    /**
     * 从工作簿中解析指定部件。
     *
     * @param {string} key 部件路径
     * @returns {Document} 解析后的文档
     */
    function xml(key) {
        if (!zip[key]) throw Error();
        const doc = new DOMParser().parseFromString(fflate.strFromU8(zip[key]), 'application/xml');
        if (doc.querySelector('parsererror')) throw Error();
        return doc;
    }
    const shared = zip['xl/sharedStrings.xml']
        ? Array.from(xml('xl/sharedStrings.xml').querySelectorAll('si'), (s) => s.textContent)
        : [];
    const rels = new Map(
        Array.from(xml('xl/_rels/workbook.xml.rels').querySelectorAll('Relationship'), (r) => [
            r.getAttribute('Id'),
            r.getAttribute('Target'),
        ]),
    );
    return Array.from(xml('xl/workbook.xml').querySelectorAll('sheet'), (s) => {
        const target = rels.get(s.getAttribute('r:id'));
        return {
            name: s.getAttribute('name'),

            /**
             * 按工作表中的单元格地址恢复稀疏行。
             * @returns {Array} 以原始行列索引排列的单元格文本
             */
            read() {
                const rows = [];
                for (const cell of xml(
                    target.startsWith('/') ? target.slice(1) : 'xl/' + target,
                ).querySelectorAll('sheetData c')) {
                    const [, letters, num] = /^([A-Z]+)(\d+)$/.exec(cell.getAttribute('r'));
                    let col = 0;
                    for (const letter of letters) col = 26 * col + letter.charCodeAt(0) - 64;
                    if (col > 16384 || num > 1048576) throw Error();
                    const type = cell.getAttribute('t'),
                        v = cell.querySelector('v')?.textContent;
                    const value = cell.querySelector('f')
                        ? '#formula'
                        : type === 's'
                            ? shared[v]
                            : type === 'inlineStr'
                            ? cell.textContent
                            : type === 'b'
                                ? '#boolean'
                                : v;
                    if (value != null) (rows[num - 1] ??= [])[col - 1] = value;
                }
                return rows;
            },
        };
    });
}

/**
 * 提取有效数值并统计缺失、无效和重复值。
 *
 * @param {Array} rows 样本行
 * @param {number} col 列索引
 * @param {boolean} header 是否跳过表头
 * @returns {Object} 样本及质量统计
 */
function sampleQuality(rows, col, header) {
    const values = [];
    let missing = 0,
        invalid = 0;
    for (let i = header ? 1 : 0; i < rows.length; i++) {
        const v = rows[i]?.[col]?.trim();
        if (!v) missing++;
        else if (!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(v) || !Number.isFinite(+v)) invalid++;
        else values.push(+v);
    }
    values.sort((a, b) => a - b);
    return { values, missing, invalid, ties: values.length - new Set(values).size };
}
