# openRISK

中英双语蒙特卡洛模拟工具。内置虚构的音乐节盈亏示例，模型使用 JSON 保存和导入。


双击 MonteCarlo.html 离线使用，或在安装 Python 的 Windows 设备运行 web.cmd 打开本地网页。网页源码在 web 目录，修改后在仓库根目录运行 python bundle.py 更新离线文件。如修改 engine.c，先用 Zig 0.14.1 运行 compile.cmd 编译 WASM。

在输出页选择指标，拖动直方图手柄或输入上下限。分位概率按百分数输入，例如 2.5 和 97.5 对应中央 95% 区间。绿色表示闭区间内样本，蓝色表示其余样本。实际概率按模拟次数统计，重复值可能使覆盖率高于目标。切换指标时保留选择，重新模拟后恢复中央 90%。Word 和打印报告包含每个指标的区间、三段概率及分布图。

输入页可选「收敛性分析」。顶部次数为每个种子的上限。默认用 4 个种子，检查均值、P95 和负值概率的档间变化及同档种子极差。全部选中项连续两档达标时自动停止。关闭自动停止可查看完整曲线。最终统计采用首个种子在最后一档的样本。Word 和打印报告记录各档判定。

在输入变量行点击「从数据拟合」，导入 .xlsx 或 UTF-8 逗号分隔 CSV，选择工作表和列，核对表头和有效样本数后点击「拟合并比较」。支持 8 至 10,000 个有效值。正态、均匀及正数样本的对数正态按 AIC 排序。选择一行查看参数区间和图形，点击写入后重新模拟。对数正态参数为自然对数的均值和标准差。原始数据仅在本机处理，不随模型保存。

安装 Python Playwright 和 Microsoft Edge 后，在 PowerShell 中运行以下测试。拟合测试另需 numpy、scipy 和 openpyxl。

```powershell
python test_convergence.py
python test_fit.py
python test_interval.py
python test_language.py
python test_report.py
python test_builder.py
python test_library.py
```

运行 python test_web.py 和 python test_web.py --offline 分别验证本地服务版和单文件版。

## 科研导出

输入变量旁点击「来源」，可填写文献、DOI、年份、数据依据及备注。保存后重新模拟，在输出汇总展开「自定义报告」选择章节、项目、图表和指标。Word、打印与存档内的报告共用设置，每次模拟恢复全选。概率分布下可下载当前项目分布图和敏感性排序图，支持 SVG、300/600 DPI PNG。

「可复现性存档」下载 ZIP，包含完整模型、全部项目汇总 CSV、Word 和版本及运行清单。解压后导入 model.json 可重跑。即使报告隐藏了来源，完整模型仍保留来源，分享前请检查。运行 python test_research.py 验证科研导出，另需 Pillow。

## 许可证

原创部分采用 [MITNC-1.1](LICENSE)（[上游文本](https://github.com/the-shop/mitnc)）。第三方组件 [fflate](web/umd/index.js) 保留其 [MIT 许可证](web/LICENSE)。
