/**
 * 将报告内容封装为可下载的Word文档。
 * @module docx
 */

// Offline WordprocessingML writer for the report blocks. All dimensions are in
// twips except font sizes (half points) and DrawingML coordinates (EMUs).
/**
 * 组装文档部件并压缩。
 *
 * @param {Array} blocks 报告内容块
 * @returns {Blob} 文档文件
 */
function reportDocx(blocks) {
    const files = {},
        rels = [],
        parts = [];
    const word = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
    const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
    const drawing = 'http://schemas.openxmlformats.org/drawingml/2006/';
    const pkg = 'http://schemas.openxmlformats.org/package/2006/';
    const xml = (s) =>
        String(s)
            .replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '')
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')
            .replaceAll('"', '&quot;');

    /**
     * 写入压缩包中的文本部件。
     *
     * @param {string} path 包内路径
     * @param {string} s 文本内容
     */
    function put(path, s) {
        files[path] = fflate.strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + s);
    }

    /**
     * 描述文档部件之间的引用。
     *
     * @param {string} id 关系标识
     * @param {string} type 关系类型
     * @param {string} target 目标路径
     * @returns {string} 关系元素
     */
    function relationship(id, type, target) {
        return `<Relationship Id="${id}" Type="${office}/${type}" Target="${target}"/>`;
    }

    /**
     * 注册并写入文档部件。
     *
     * @param {string} name 部件名
     * @param {string} type 部件类型
     * @param {string} body 部件内容
     */
    function part(name, type, body) {
        parts.push(
            `<Override PartName="/word/${name}.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.${type}+xml"/>`,
        );
        put('word/' + name + '.xml', body);
    }
    const width = 9640;
    const font =
        '<w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="宋体" w:cs="Times New Roman"/>';

    /**
     * 设置文字大小与粗细。
     *
     * @param {number} size 字号半磅数
     * @param {boolean} bold 是否加粗
     * @returns {string} 文字样式
     */
    function runStyle(size, bold) {
        return `<w:rPr>${font}${bold ? '<w:b/>' : ''}<w:color w:val="000000"/><w:sz w:val="${size}"/><w:szCs w:val="${size}"/><w:lang w:val="en-US" w:eastAsia="zh-CN"/></w:rPr>`;
    }
    // name, half points, bold, space before/after (pt), align, keep with next
    const styles = {
        Normal: ['Normal', 24, false, 0, 6],
        Title: ['Title', 36, true, 0, 6, 'center', true],
        Subtitle: ['Subtitle', 25, false, 0, 7, 'center', true],
        Meta: ['Run settings', 21, false, 0, 6, 'center', true],
        Heading1: ['heading 1', 29, true, 11, 6, 'left', true],
        TableTitle: ['Table title', 22, true, 7, 5, 'center', true],
        Caption: ['caption', 22, false, 4, 6, 'center'],
        Note: ['Report note', 21, false, 5, 5],
        Figure: ['Figure', 20, false, 6, 0, 'center', true],
        Cell: ['Table text', 20, false, 0, 0],
        Head: ['Table heading', 20, true, 0, 0, null, true],
        Footer: ['footer', 20, false, 0, 0, 'center'],
    };
    const styleXml = Object.entries(styles)
        .map(
            ([id, [name, size, bold, before, after, align, keep]]) =>
                `<w:style w:type="paragraph" ${id === 'Normal' ? 'w:default="1"' : ''} w:styleId="${id}">
    <w:name w:val="${name}"/>${id === 'Normal' ? '' : '<w:basedOn w:val="Normal"/>'}<w:next w:val="Normal"/>
    <w:pPr>${keep ? '<w:keepNext/>' : ''}<w:keepLines/>
     <w:spacing w:before="${before * 20}" w:after="${after * 20}" w:line="${['Figure', 'Cell', 'Head'].includes(id) ? 240 : 276}" w:lineRule="auto"/>
     ${align ? `<w:jc w:val="${align}"/>` : ''}${id === 'Heading1' ? '<w:outlineLvl w:val="0"/>' : ''}
    </w:pPr>${runStyle(size, bold)}</w:style>`,
        )
        .join('');
    part(
        'styles',
        'styles',
        `<w:styles xmlns:w="${word}"><w:docDefaults><w:rPrDefault>${runStyle(24, false)}</w:rPrDefault></w:docDefaults>${styleXml}</w:styles>`,
    );
    rels.push(relationship('styles', 'styles', 'styles.xml'));

    /**
     * 生成带样式的段落。
     *
     * @param {string} type 段落样式
     * @param {string} text 正文
     * @param {string} [properties=''] 附加属性
     * @param {string} [content=''] 自定义内容
     * @returns {string} 段落元素
     */
    function paragraph(type, text, properties = '', content = '') {
        return `<w:p><w:pPr><w:pStyle w:val="${type}"/>${properties}</w:pPr>${content || `<w:r><w:t xml:space="preserve">${xml(text)}</w:t></w:r>`}</w:p>`;
    }

    /**
     * 生成带重复表头的表格。
     *
     * @param {Object} block 表格布局与数据
     * @returns {string} 表格元素
     */
    function table({ widths, rows, left }) {
        const cols = widths.map((p) => Math.round((width * p) / 100));
        cols[0] += width - cols.reduce((s, v) => s + v, 0);
        const border = (side, size) => `<w:${side} w:val="single" w:sz="${size}" w:color="000000"/>`;
        const rule = '<w:tcBorders>' + border('bottom', 6) + '</w:tcBorders>';
        const data = rows.map((row, i) => {
            const cells = row.map((v, j) => {
                const p = paragraph(
                    i ? 'Cell' : 'Head',
                    v,
                    `<w:jc w:val="${j < left ? 'left' : 'right'}"/>`,
                );
                return `<w:tc><w:tcPr><w:tcW w:w="${cols[j]}" w:type="dxa"/>${i ? '' : rule}<w:vAlign w:val="center"/></w:tcPr>${p}</w:tc>`;
            });
            return `<w:tr><w:trPr><w:cantSplit/>${i ? '' : '<w:tblHeader/>'}</w:trPr>${cells.join('')}</w:tr>`;
        });
        return `<w:tbl><w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:jc w:val="center"/>
   <w:tblBorders>${border('top', 12)}<w:left w:val="nil"/>${border('bottom', 12)}<w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders>
   <w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="50" w:type="dxa"/><w:left w:w="48" w:type="dxa"/><w:bottom w:w="50" w:type="dxa"/><w:right w:w="48" w:type="dxa"/></w:tblCellMar>
   </w:tblPr><w:tblGrid>${cols.map((v) => `<w:gridCol w:w="${v}"/>`).join('')}</w:tblGrid>${data.join('')}</w:tbl>`;
    }
    let images = 0;

    /**
     * 嵌入图像并附上题注。
     *
     * @param {Object} block 绘图函数和题注
     * @returns {string} 图片和题注段落
     */
    function figure({ draw, text }) {
        // Encode and release one plot at a time even for a 100-row model.
        const canvas = draw(5);
        const id = ++images,
            file = 'media/plot' + id + '.png',
            cx = width * 635,
            cy = Math.round((cx * canvas.height) / canvas.width);
        files['word/' + file] = Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]), (c) =>
            c.charCodeAt(0),
        );
        canvas.width = canvas.height = 0;
        rels.push(relationship('plot' + id, 'image', file));
        const image = `<w:r><w:drawing><wp:inline>
   <wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${id}" name="Plot ${id}" descr="${xml(text)}"/>
   <a:graphic><a:graphicData uri="${drawing}picture"><pic:pic>
    <pic:nvPicPr><pic:cNvPr id="${id}" name="plot${id}.png"/><pic:cNvPicPr/></pic:nvPicPr>
    <pic:blipFill><a:blip r:embed="plot${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>
    <pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr>
   </pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`;
        return paragraph('Figure', '', '', image) + paragraph('Caption', text);
    }
    const body = blocks
        .map((b) =>
            b.type === 'Table'
                ? table(b)
                : b.type === 'Figure'
                    ? figure(b)
                    : paragraph(b.type, b.text, b.newPage ? '<w:pageBreakBefore/>' : ''),
        )
        .join('');
    part(
        'footer',
        'footer',
        `<w:ftr xmlns:w="${word}">${paragraph('Footer', '', '', '<w:fldSimple w:instr="PAGE"><w:r><w:t>1</w:t></w:r></w:fldSimple>')}</w:ftr>`,
    );
    rels.push(relationship('footer', 'footer', 'footer.xml'));
    part(
        'document',
        'document.main',
        `<w:document xmlns:w="${word}" xmlns:r="${office}" xmlns:wp="${drawing}wordprocessingDrawing" xmlns:a="${drawing}main" xmlns:pic="${drawing}picture">
  <w:body>${body}<w:sectPr><w:footerReference w:type="default" r:id="footer"/>
  <w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1247" w:right="1133" w:bottom="1247" w:left="1133" w:header="650" w:footer="650" w:gutter="0"/>
  </w:sectPr></w:body></w:document>`,
    );
    put(
        '_rels/.rels',
        `<Relationships xmlns="${pkg}relationships">${relationship('main', 'officeDocument', 'word/document.xml')}</Relationships>`,
    );
    put(
        'word/_rels/document.xml.rels',
        `<Relationships xmlns="${pkg}relationships">${rels.join('')}</Relationships>`,
    );
    put(
        '[Content_Types].xml',
        `<Types xmlns="${pkg}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/>${parts.join('')}</Types>`,
    );
    return new Blob([fflate.zipSync(files, { level: 1 })], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    });
}
