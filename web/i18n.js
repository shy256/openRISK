/**
 * 管理界面、示例与运行状态的中英文转换。
 * @module i18n
 */

/**
 * 判断当前界面语言。
 * @returns {boolean} 是否使用英文
 */
const english = () => document.documentElement.lang === 'en';
/** 以中文原文为键的英文界面文案。 */
const translations = {
    敏感性明细列: 'Sensitivity detail columns',
    均值标准误: 'Standard error of the mean',
    来源: 'Source',
    参数来源: 'Parameter sources',
    文献来源: 'Reference',
    年份: 'Year',
    数据依据: 'Data basis',
    备注: 'Notes',
    保存来源: 'Save source',
    当前项目: 'Current item',
    图片类型: 'Chart type',
    图片格式: 'Image format',
    分布图: 'Histogram',
    敏感性排序图: 'Sensitivity ranking',
    自定义报告: 'Customize report',
    报告章节与图表: 'Sections and figures',
    方法学说明: 'Methods',
    模型假设: 'Model assumptions',
    不确定性说明: 'Uncertainty',
    敏感性表格: 'Sensitivity tables',
    概率区间: 'Probability interval',
    描述性统计量: 'Descriptive statistics',
    报告项目: 'Report items',
    参数来源与数据依据: 'References and data basis',
    数据依据与备注: 'Data basis and notes',
    参数范围: 'Parameter range',
    随机种子: 'Random seed',
    '导出图片 ↓': 'Export figure ↓',
    '可复现性存档 ↓': 'Reproducibility archive ↓',
    '年份 / DOI': 'Year / DOI',
    当前项目没有可绘制的敏感性指标: 'No defined sensitivity values for this item.',
    请至少保留一项结果: 'Keep at least one result.',
    'Word、打印及存档中的报告使用以下设置。排序图沿用下方分析方法。单独导出 CSV 仅含当前显示项，存档包含完整模型和全部结果。':
        'Settings apply to Word, print and the archived report. Rankings use the method below. CSV exports visible items. The archive includes the full model and all results.',
    收敛性分析: 'Convergence analysis',
    独立重复次数: 'Independent runs',
    '均值与 P95 容差 (%)': 'Mean and P95 tolerance (%)',
    '负值概率容差（百分点）': 'Negative probability tolerance (pp)',
    达标自动停止: 'Stop when stable',
    '顶部次数为每个种子的上限。各档重新抽样，全部勾选项（未勾选时为全部公式）的档间变化与种子间极差连续两档达标才判定收敛。建议上限至少 10,000。':
        'Runs above is the cap per seed. Each stage resamples. All selected outputs (all formulas if none selected) must meet both change and seed range limits twice in a row. A cap of at least 10,000 is recommended.',
    '重复次数须为 2–10 的整数，两项容差须大于 0 且不超过 100。':
        'Use 2–10 integer runs and tolerances above 0 and at most 100.',
    '收敛检查 · ': 'Checking convergence · ',
    负值概率: 'P(X < 0)',
    均值相对变化: 'Mean change',
    概率变化: 'Prob. change',
    本项达标: 'Pass',
    种子极差: 'Seed range',
    'P95 相对变化': 'P95 change',
    未参与本次收敛判定: 'Excluded from this convergence check',
    已提前停止: 'Stopped early',
    上限处已收敛: 'Stable at cap',
    '达到上限，未收敛': 'Cap reached without convergence',
    检查点不足: 'Insufficient checkpoints',
    原始单位: 'Original units',
    自动停止: 'Auto-stop',
    主种子: 'Primary seed',
    每种子上限: 'Cap per seed',
    各档合计样本数: 'Total samples across stages',
    连续达标档数: 'Consecutive passes',
    判定项目: 'Monitored outputs',
    百分点: 'pp',
    独立重复种子: 'Independent seeds',
    本项: 'Output',

    选定闭区间: 'Selected inclusive interval',
    左侧概率: 'Below',
    区间概率: 'Within',
    右侧概率: 'Above',
    概率区间分析: 'Probability interval',
    中央区间: 'Central interval',
    '下分位概率 (%)': 'Lower percentile (%)',
    '上分位概率 (%)': 'Upper percentile (%)',
    '请填写有效数值，下限不能大于上限，分位概率须在 0–100 之间。':
        'Enter ordered bounds and percentiles from 0 to 100.',
    '拖动图中手柄或编辑数值。绿色包含两端，蓝色为区间外。分位数按累计概率插值，重复值可能使实际概率偏离目标。':
        'Drag the handles or edit the fields. Green includes both endpoints. Blue is outside. Interpolated percentiles and ties can affect observed coverage.',
    本地模型库: 'Local library',
    关闭: 'Close',
    已存模型: 'Saved models',
    模型或实例: 'Model or instance',
    '仅保存在当前浏览器。清除网站数据前，请下载 JSON 备份。打开时按保存的参数重新模拟。':
        'Stored in this browser only. Download JSON backups before clearing site data. Opening a model reruns the simulation with its saved settings.',
    打开所选: 'Open selection',
    删除所选: 'Delete selection',
    '保存当前编辑内容。实例独立保存到上方选中的模型下。':
        'Save the current editor contents. Instances are independent copies under the selected model.',
    保存为本地模型: 'Save as local model',
    保存为实例: 'Save as instance',
    暂无模型: 'No saved models',
    基础模型: 'Base model',
    实例名称: 'Instance name',
    '覆盖同名存档？': 'Overwrite the existing copy?',
    '删除模型及其全部实例？': 'Delete the model and all its instances?',
    '删除实例？': 'Delete this instance?',
    已保存: 'Saved',
    已删除: 'Deleted',
    '模型库不可用，请检查浏览器存储权限或空间，或下载 JSON。':
        'Library unavailable. Check browser storage permissions and space or download JSON.',
    '模型库已变更，请关闭后重新打开。': 'Library changed. Close and reopen it.',
    名称不能为空: 'Enter a name',
    快速输入: 'Quick entry',
    搜索标识或名称: 'Search ID or name',
    运算符: 'Operators',
    函数: 'Functions',
    应用: 'Apply',
    取消: 'Cancel',
    无匹配项: 'No matches',
    '点击插入，选中文本后可用函数包裹。': 'Click to insert. Select text to wrap it in a function.',
    会造成循环引用: 'Would create a circular reference',
    openRISK: 'openRISK',
    '蒙特卡洛模拟 · 本地计算': 'Monte Carlo simulation · Runs locally',
    新建模型: 'New model',
    载入示例: 'Load example',
    导入模型: 'Import model',
    '保存模型 ↓': 'Save model ↓',
    模型名称: 'Model name',
    抽样方法: 'Sampling method',
    拉丁超立方: 'Latin hypercube',
    普通蒙特卡洛: 'Monte Carlo',
    次数: 'Runs',
    种子: 'Seed',
    '▶　运行模拟': '▶ Run simulation',
    '■　停止模拟': '■ Stop simulation',
    风险模拟: 'Risk simulation',
    输入: 'Inputs',
    输出: 'Outputs',
    '＋ 添加变量': '＋ Add variable',
    '＋ 添加公式': '＋ Add formula',
    公式语法与建模说明: 'Formula syntax and modeling guide',
    暂无模拟结果: 'No results yet',
    '在输入页添加公式或勾选需要统计的变量，然后运行模拟。':
        'Add a formula or select an output on the Inputs tab, then run the simulation.',
    返回输入: 'Back to inputs',
    概率分布: 'Probability distribution',
    同时查看未勾选的公式: 'Include unchecked formulas',
    查看输出: 'Select output',
    输出汇总: 'Output summary',
    '导出 Word 报告 ↓': 'Export Word report ↓',
    '打印 / 保存 PDF': 'Print / Save PDF',
    '导出 CSV ↓': 'Export CSV ↓',
    单位: 'Unit',
    均值: 'Mean',
    中位数: 'Median',
    标准差: 'Std. dev.',
    负值占比: 'Below zero',
    '标识以英文字母开头，可含数字和下划线，区分大小写。输入独立抽样，同一标识复用相同样本。PERT 权重为 4。百分比请用小数。':
        'Identifiers are case-sensitive. Start with a letter (A–Z or a–z), followed by letters, digits or underscores. Inputs are sampled independently. Each reference to an identifier uses the same samples. PERT weight is 4. Enter percentages as decimals.',
    '可用 + − * / ^、括号、比较符、min、max、sqrt、abs、log、exp 和 where。例如 where(A > B, A-B, 0)。条件两侧均会计算。勾选“输出”可查看任意一行的统计结果。修改标识时请同步更新引用。':
        'Use + − * / ^, parentheses, comparisons, min, max, sqrt, abs, log, exp and where. Example: where(A > B, A-B, 0). Both branches are evaluated. Select Output to view statistics for a row. Update references when renaming identifiers.',
    '可导入本工具保存的 JSON 模型。可在本地模型库中保存模型和实例，或用“保存模型”下载 JSON 备份。':
        'Import JSON saved by this tool. Save models and instances in the local library or use Save model to download a JSON backup.',
    '报告包含所有计算公式和已勾选的输入变量，逐项绘制分布图并进行敏感性分析。排序图采用下方选定的分析方法。CSV 导出当前显示的项目。':
        'Reports include distributions and sensitivity analyses for all formulas and selected inputs. Rankings use the method selected below. CSV includes only the items currently shown.',
    最小值: 'Minimum',
    众数: 'Mode',
    最大值: 'Maximum',
    常量: 'Fixed',
    数值: 'Value',
    均匀: 'Uniform',
    对数正态: 'Lognormal',
    'ln 均值': 'Mean of ln X',
    'ln 标准差': 'SD of ln X',
    下限: 'Lower bound',
    上限: 'Upper bound',
    正态: 'Normal',
    三角: 'Triangular',
    标识: 'ID',
    名称: 'Name',
    分布: 'Distribution',
    表达式: 'Expression',
    参数: 'Parameters',
    变量名称: 'Variable name',
    '如 A * B': 'e.g. A * B',
    设为输出: 'Include in outputs',
    删除该行: 'Delete row',
    悬停或选中一行查看完整内容: 'Hover over or select a row to see its details.',
    输入变量: 'Variables',
    计算公式: 'Formulas',
    模拟均值: 'Simulation mean',
    模拟次数: 'Runs',
    '纵轴为区间频率，虚线表示均值。悬停查看次数。':
        'The y-axis shows relative frequency. The dashed line marks the mean. Hover over a bar for its count.',
    '模型已更新，请运行模拟。': 'Model updated. Run the simulation to refresh results.',
    '草稿保存失败，请手动保存模型': 'Could not save the draft. Save the model manually.',
    模型格式无效: 'Invalid model format',
    已停止: 'Stopped',
    '正在模拟…': 'Running…',
    模型: 'Model',
    '当前草稿将被替换，是否继续？': 'Replace the current draft?',
    新模型: 'New model',
    '文件超过 64 MB': 'File exceeds 64 MB',
    '标识,名称,单位,均值,P5,中位数,P95,标准差,负值比例':
        'ID,Name,Unit,Mean,P5,Median,P95,Std. dev.,Fraction below zero',
    '星湾音乐节 · 单场盈亏风险（虚构示例）': 'Star Bay Festival · Profit (example)',
    购票需求: 'Ticket demand',
    场地容量: 'Venue capacity',
    平均净票价: 'Net ticket price',
    人均周边毛利: 'Merchandise margin per guest',
    人均现场服务成本: 'Service cost per guest',
    场地租金: 'Venue rental',
    演出与舞台费用: 'Performance and stage costs',
    宣传费用: 'Marketing costs',
    预计售票量: 'Expected ticket sales',
    票务净收入: 'Net ticket revenue',
    固定成本合计: 'Total fixed costs',
    人均边际贡献: 'Contribution per guest',
    保本售票量: 'Break-even ticket sales',
    单场利润: 'Event profit',
    单场亏损额: 'Event loss',
    人: 'people',
    '元/人': 'CNY/person',
    元: 'CNY',
    亿元: '100M CNY',
    比例: 'fraction',
    'Spearman 秩相关': 'Spearman rank correlation',
    '比较输入与输出的排名，适合单调关系。':
        'Compares input and output ranks to measure monotonic relationships.',
    'Pearson 相关': 'Pearson correlation',
    '衡量原始数值间的线性关系。': 'Measures linear association between the original values.',
    'Kendall τ-b': 'Kendall τ-b',
    '根据样本对的排序一致性衡量单调关系，校正并列值。':
        'Measures agreement in pairwise ordering, adjusting for ties.',
    'PCC 偏相关': 'PCC · Partial correlation',
    '剔除其余输入的线性影响后，比较两个残差的相关性。':
        'Correlates residuals after removing the linear effects of other inputs.',
    'PRCC 偏秩相关': 'PRCC · Partial rank correlation',
    '先转为平均秩，再控制其余输入的秩。':
        'Uses average ranks and controls for the ranks of other inputs.',
    'SRC 标准化回归': 'SRC · Standardized regression',
    '多元线性回归中，输入增加一个标准差对应的输出标准差变化。':
        'Change in output standard deviations per standard deviation of an input in multiple linear regression.',
    'SRRC 标准化秩回归': 'SRRC · Standardized rank regression',
    '对输入和输出的平均秩标准化后进行多元回归。':
        'Fits a multiple regression to standardized average ranks of inputs and outputs.',
    'OLS 回归斜率': 'OLS slope',
    '其他输入不变时，输入每增加一个原始单位对应的输出变化。单位不同的斜率不宜直接比较。':
        'Output change per unit of input, holding other inputs constant. Slopes in different units are not directly comparable.',
    'ΔR² 独立解释量': 'ΔR² · Unique contribution',
    '移除该输入时线性模型 R² 的下降量。共享解释量使各项之和未必等于总 R²。':
        'Decrease in linear R² when this input is removed. Shared contributions mean the sum may differ from total R².',
    'η² 分组相关比': 'η² · Correlation ratio',
    '按输入平均秩分成最多十组，计算组间平方和占比。可发现 U 形关系，小样本可能偏高。':
        'Fraction of variation between up to ten groups based on average input ranks. Detects U-shaped relationships and may overestimate effects in small samples.',
    敏感性分析: 'Sensitivity analysis',
    分析输出: 'Analysis output',
    分析方法: 'Analysis method',
    '导出全部 CSV ↓': 'Export all to CSV ↓',
    查看全部指标: 'View all metrics',
    样本数: 'Sample size',
    '线性R²': 'Linear R²',
    '秩R²': 'Rank R²',
    说明: 'Notes',
    输出为常量: 'The output is constant',
    没有可用的变化输入: 'No varying inputs available',
    '敏感性分析.csv': 'Sensitivity.csv',
    '超过 10 万次时仅取前 10 万次分析。仅分析变化的输入，排除输出自身。按绝对值排序。缺少变异、样本不足或共线时，未定义项显示为 —。关联强度不代表因果效应。':
        'Uses the first 100,000 runs at most. Only varying inputs are included, excluding the output itself. Results are ranked by absolute value. A dash indicates insufficient variation, too few samples or collinearity. Association does not imply causation.',
    '分析样本 ': 'Sample size: ',
    '　·　线性回归 R² ': ' · Linear R² ',
    '　·　秩回归 R² ': ' · Rank R² ',
    ' 数值越大，解释量越高。': ' Larger values explain more variation.',
    ' 蓝色向右为正，朱红色向左为负。':
        ' Blue bars point right for positive values. Orange bars point left for negative values.',
    '公式过长，请拆分': 'Formula too long. Split it into smaller formulas.',
    缺少右括号: 'Missing closing parenthesis',
    '未知函数 ': 'Unknown function: ',
    ' 参数有误': ' has invalid arguments',
    请检查公式内容: 'Check the formula',
    '无法识别 ': 'Unrecognized token: ',
    ' 数值超出范围': ' value out of range',
    ' 方差超出范围': ' variance out of range',
    '模拟次数应为 100 至 1,000,000 的整数': 'Runs must be an integer from 100 to 1,000,000',
    '种子范围为 0 至 4294967295 的整数': 'Seed must be an integer from 0 to 4294967295',
    '需要 1 至 100 行，并添加公式或勾选一个输出': 'Use 1–100 rows and add a formula or select an output',
    '内存需求超过 256 MB，请减少模拟次数': 'Memory exceeds 256 MB. Reduce the run count.',
    '标识无效、重复或与函数重名：': 'Invalid, duplicate or reserved ID: ',
    ' 请填全参数': ' requires all parameters',
    ' 需要最小值 ≤ 众数 ≤ 最大值': ' requires minimum ≤ mode ≤ maximum',
    ' 请检查上下限或标准差': ' requires valid bounds or a positive standard deviation',
    '未定义变量 ': 'Undefined variable: ',
    '循环引用 ': 'Circular reference: ',
    '导入失败 · ': 'Import failed · ',
    '频率（%）': 'Frequency (%)',
    零点: 'Zero',
    '表 ': 'Table ',
    '图 ': 'Figure ',
    拉丁超立方抽样: 'Latin hypercube sampling',
    普通蒙特卡洛抽样: 'Monte Carlo sampling',
    蒙特卡洛模拟报告: 'Monte Carlo Simulation Report',
    未命名模型: 'Untitled model',
    '　　模拟 ': '    Runs: ',
    ' 次　　随机种子 ': '    Seed: ',
    '1　模拟结果': '1    Simulation results',
    '在全部 ': ' was constant across ',
    ' 次模拟中均为 ': ' runs at ',
    '，样本标准差为 0。': ', with a sample standard deviation of 0.',
    '的模拟均值为 ': ' had a mean of ',
    '，中位数为 ': ' and a median of ',
    '。第 5 至第 95 百分位数为 ': '. The 5th to 95th percentile range was ',
    ' 至 ': ' to ',
    '。共有 ': '. Results were negative in ',
    ' 次模拟的结果低于零，占 ': ' runs, or ',
    '。': '.',
    各项目的描述性统计量: 'Descriptive statistics',
    项目: 'Item',
    '注　P5 和 P95 分别为第 5 和第 95 百分位数。标准差采用样本标准差。':
        'P5 and P95 are the 5th and 95th percentiles. Standard deviation is the sample standard deviation.',
    '前 ': ' the first ',
    ' 组配对样本': ' paired samples',
    '敏感性分析汇总（': 'Sensitivity summary (',
    '）': ')',
    '（': ' (',
    绝对值最大的输入: 'Top input by magnitude',
    指标值: 'Value',
    '线性 R²': 'Linear R²',
    '秩回归 R²': 'Rank R²',
    '注　': 'Note. ',
    '仅分析有变异的输入，并排除输出自身。破折号表示指标未定义。':
        ' Only varying inputs are included, excluding the output itself. A dash indicates an undefined value.',
    敏感性分析使用每项模拟结果的: 'Sensitivity analysis for each output uses',
    '条形按数值降序排列。': ' Bars are sorted in descending order.',
    '条形按绝对值降序排列。蓝色向右表示正值，朱红色向左表示负值。':
        ' Bars are sorted by descending magnitude. Blue bars point right for positive values and orange bars point left for negative values.',
    '统计关联不能用于推断因果关系。': ' Association does not imply causation.',
    '分布图的纵轴表示各区间的样本频率。朱红色虚线标记均值，跨越零点时用黑色实线标记零点。':
        'The vertical axis shows relative frequency. The dashed orange line marks the mean. A black line marks zero when the distribution spans zero.',
    '全部模拟结果均为 ': 'All runs returned ',
    '均值为 ': 'The mean was ',
    '。P5 至 P95 为 ': '. P5 to P95 ranged from ',
    的模拟分布: ' — simulated distribution',
    敏感性分析使用: 'Sensitivity analysis uses',
    '，无法估计敏感性指标。': '. Sensitivity metrics cannot be estimated.',
    的: ' — ',
    数值最大: ' is highest',
    绝对值最大: ' is largest in magnitude',
    '，为 ': ' at ',
    '（前 12 项）': ' (top 12)',
    '在本次模拟中未定义。': ' is undefined in this simulation.',
    ' 的敏感性分析结果': ' — sensitivity results',
    '注　分析样本量为 ': 'Sample size: ',
    '。线性回归 R² 为 ': '. Linear R²: ',
    '，秩回归 R² 为 ': ', rank R²: ',
    '　模型设定与指标说明': '    Model settings and metrics',
    '均值 ': 'Mean ',
    '标准差 ': 'SD ',
    '参数 1': 'Parameter 1',
    '参数 2': 'Parameter 2',
    '参数 3': 'Parameter 3',
    输入变量与分布参数: 'Inputs and distribution parameters',
    'PERT 和三角分布': 'PERT and triangular distributions',
    'PERT 分布': 'PERT distributions',
    三角分布: 'Triangular distributions',
    '的参数依次为最小值、众数和最大值。': ' use the minimum, mode and maximum, in that order. ',
    'PERT 权重为 4。': 'PERT weight is 4. ',
    '均匀分布的参数 1 和参数 3 分别为下限和上限。':
        'Uniform parameters 1 and 3 are the lower and upper bounds. ',
    '常量只列固定值。': 'Constants show only their fixed value. ',
    '各随机输入独立抽样。': 'Random inputs are sampled independently. ',
    '参数按模型原始单位列示。': 'Parameters use the original model units.',
    计算公式与输出选择: 'Formulas and output selection',
    变量: 'Variable',
    是: 'Yes',
    否: 'No',
    '注　同一标识在各公式中引用同一组样本。': 'Each ID refers to the same samples across formulas. ',
    '均值绝对值达到 1 亿元的金额以亿元展示。':
        'Amounts with an absolute mean of at least CNY 100 million are shown in units of CNY 100 million. ',
    '比例以百分数展示。': 'Fractions are shown as percentages.',
    '_模拟报告.docx': '_report.docx',
    '报告导出失败，': 'Report export failed: ',
    'Pearson 和 Spearman 分别衡量线性相关和秩相关。Kendall τ-b 衡量排序一致性，并校正并列值。PCC 和 PRCC 分别为偏相关和偏秩相关系数。':
        'Pearson measures linear correlation and Spearman measures rank correlation. Kendall τ-b measures concordance with adjustment for ties. PCC and PRCC measure partial correlation and partial rank correlation.',
    'OLS 为原始单位下的多元回归斜率，SRC 和 SRRC 分别为标准化回归和标准化秩回归系数。ΔR² 是剔除单个输入后线性回归 R² 的下降量。η² 是按输入平均秩分成至多十组后，组间平方和占总平方和的比例。':
        'OLS gives the multiple regression slope in original units. SRC and SRRC are standardized regression and rank regression coefficients. ΔR² measures the reduction in R² when an input is removed. η² is the between-group share of total variation across up to ten groups defined by average input rank.',
};

/**
 * 查找当前语言的文案。
 *
 * @param {string} key 原文
 * @returns {string} 译文或原文
 */
function tr(key) {
    return english() && Object.hasOwn(translations, key) ? translations[key] : key;
}
// Capture original UI strings before model data is inserted.
/**
 * 记录可翻译文本节点和无障碍标签。
 *
 * @param {Node} root 遍历根节点
 * @returns {Function} 切换语言时的刷新函数
 */
function bindText(root) {
    const updates = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
        const node = walker.currentNode,
            raw = node.data,
            key = raw.trim();
        if (Object.hasOwn(translations, key))
            updates.push(() => (node.data = raw.replace(key, tr(key))));
    }
    for (const node of root.querySelectorAll('[aria-label]')) {
        const key = node.getAttribute('aria-label');
        updates.push(() => node.setAttribute('aria-label', tr(key)));
    }
    return () => updates.forEach((update) => update());
}

/**
 * 翻译带变量名和计数的运行消息。
 *
 * @param {string} text 原始消息
 * @returns {string} 本地化消息
 */
function translateStatus(text) {
    if (!english()) return text;
    const formula = /^([A-Za-z]\w* · )(.+)$/.exec(text);
    if (formula) return formula[1] + translateStatus(formula[2]);
    const done = /^已完成 · (.+) 次 · (.+) 秒$/.exec(text);
    if (done) return 'Completed · ' + done[1] + ' runs · ' + done[2] + ' s';
    const bad = /^(.+) 第 (\d+) 次出现除零、溢出或无效运算$/.exec(text);
    if (bad) return bad[1] + ': division by zero, overflow or invalid operation on run ' + bad[2];
    if (text.startsWith('导入失败 · '))
        return tr('导入失败 · ') + translateStatus(text.slice('导入失败 · '.length));
    if (Object.hasOwn(translations, text)) return tr(text);
    for (const key of Object.keys(translations)) {
        if ((key.endsWith(' ') || key.endsWith('：')) && text.startsWith(key))
            return tr(key) + text.slice(key.length);
        if (key.startsWith(' ') && text.endsWith(key)) return text.slice(0, -key.length) + tr(key);
    }
    return text;
}
