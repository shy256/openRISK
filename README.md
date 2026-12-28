# openRISK

[简体中文](#zh) · [English](#en)

<a id="zh"></a>

## 简体中文

蒙特卡洛模拟工具。用概率分布描述不确定的输入，用公式计算结果，估计超出预算、发生亏损或达到目标的概率。模拟在浏览器本地运行，可离线使用。支持中英双语。

[快速开始](#start-zh) · [使用示例](#examples-zh) · [功能说明](#features-zh) · [构建与测试](#build-zh) · [许可证](#license)

<a id="start-zh"></a>

### 快速开始

1. 打开 [MonteCarlo.html](MonteCarlo.html)，在 GitHub 文件页点击 **Download raw file** 下载原文件。也可以下载仓库 ZIP 并解压。
2. 用新版 Edge 或 Chrome 打开本地 `MonteCarlo.html`。单文件版已包含示例、脚本和计算引擎，无需安装 Python 或 Zig。
3. 点击 **载入示例**，模拟完成后切换到 **输出**。如果已有模型，先用 **保存模型** 下载 JSON 备份。顶部的 **English** 可切换界面语言。

<a id="examples-zh"></a>

### 使用示例

#### 例 1：音乐节平均能盈利，为什么还要看亏损概率？

载入[星湾音乐节示例](web/example.json)。这是一个虚构的单场演出模型。保留拉丁超立方抽样、30,000 次、种子 `7319`，关闭收敛性分析。模型中有 8 个输入和 7 个公式，其中几个关键计算如下。

| 标识 | 公式 | 含义 |
| --- | --- | --- |
| `Sold` | `min(Demand, Capacity)` | 需求再高也只能售出 2,000 张票 |
| `FixedCost` | `Venue + Stage + Ads` | 租金、舞台与宣传费用之和 |
| `Profit` | `Tickets + Sold * (Extra - Service) - FixedCost` | 票务净收入加周边毛利，再扣除服务和固定成本 |
| `Loss` | `max(0, -Profit)` | 盈利场次的亏损额记为零 |

在 **输出 → 查看输出** 选择 **单场利润**（`Profit`）。本版本按以上设置运行的参考结果如下，金额取整到元。

| 平均利润 | P5 | 中位数 | P95 | 亏损概率 |
| ---: | ---: | ---: | ---: | ---: |
| 25,029 | −77,203 | 26,803 | 123,401 | 34.68% |

均值考虑每场赚赔的金额，亏损概率只统计利润为负的场次。这里平均盈利约 2.5 万元，但 30,000 次模拟中有 10,404 次亏损。要估计亏损概率，请读 `Profit` 的 `P(X < 0)`。`Loss` 本身不会小于零，它的均值约为 14,599 元，包含盈利场次的零亏损。

**试一试：** 把场地容量 `Capacity` 从 `2000` 改为 `1800`，保持其他输入和种子不变，重新运行。对比两次的利润 P95 和亏损概率，观察容量限制对高需求场次的影响。

#### 例 2：从零估计工时超支概率

假设预算为 5,500 元，每小时收费 50 元，工时在 80 至 120 之间均匀分布。

1. 点击 **新建模型**，选择 **拉丁超立方**，次数设为 `10000`，种子设为 `42`，关闭收敛性分析。
2. 在 **输入 → 输入变量** 点击两次 **添加变量**。将标识分别改为 `Hours` 和 `Rate`。`Hours` 选 **均匀**，最小值填 `80`、最大值填 `120`。`Rate` 选 **常量**，填 `50`。
3. 切换到 **计算公式 → 添加公式**，标识填 `Balance`，公式填 `5500 - Hours * Rate`，勾选 **输出**。
4. 点击 **运行模拟**，在输出页查看 `Balance`。平均结余约为 500 元，负值概率为 25%。

可以手算复核：工时超过 `5500 / 50 = 110` 小时就会超支。超支区间占整个均匀分布的 `(120 - 110) / (120 - 80) = 25%`。

<a id="features-zh"></a>

### 功能说明

#### 输入与公式

| 输入类型 | 参数顺序 | 使用提示 |
| --- | --- | --- |
| 常量 | 固定值 | 已知单价或容量 |
| 均匀 | 最小值、最大值 | 区间内概率密度恒定 |
| 三角、PERT | 最小值、众数、最大值 | 众数为最可能值，PERT 权重为 4 |
| 正态 | 均值、标准差 | 标准差须大于零，可产生负值 |
| 对数正态 | `ln(X)` 的均值、标准差 | 适合正值数据，参数在自然对数尺度上 |

- **变量与依赖。** 标识以英文字母开头，可含数字和下划线，区分大小写。不同随机输入独立抽样，公式多次引用同一标识时复用相同样本。百分比用小数表示，例如 8% 填 `0.08`。
- **公式编辑。** 用 **快速输入** 搜索变量和插入函数。支持 `+ - * / ^`、括号、比较运算、`min`、`max`、`abs`、`sqrt`、`log`、`exp` 和 `where`。例如 `where(Profit < 0, 1, 0)` 的均值就是亏损概率。`where` 两个分支都会求值，不能靠条件绕过除零。修改标识后要同步更新引用。
- **从数据拟合。** 在变量行选择 **从数据拟合**，导入不超过 10 MB 的 `.xlsx` 或 UTF-8 逗号分隔 CSV。选择工作表和列，核对表头及有效数值数量（8 至 10,000），点击 **拟合并比较**。按 AIC 从小到大查看正态、均匀和对数正态候选项，后者要求数据全部为正。检查图形和参数区间，选定后写入变量并重新运行。模型不保存原始样本。

#### 模拟与结果解读

- **抽样。** 支持普通蒙特卡洛和拉丁超立方（LHS）。LHS 把每个输入的累积概率分成等宽区间，每段取一个样本后独立打乱。每次可设 100 至 1,000,000 次、1 至 100 行变量和公式，种子范围为 `0–4294967295`。引擎工作内存上限为 256 MB，复杂模型可减少次数。
- **概率区间。** 选择输出后拖动直方图手柄，或输入数值上下限。分位概率填 `2.5` 和 `97.5` 可查看中央 95% 区间。绿色包含两个端点，重复值可能使实际覆盖率超过 95%。切换指标保留设置，重新模拟恢复中央 90%。
- **敏感性。** 先用 Spearman 或 Kendall τ-b 看单调关系，用 Pearson 看线性关系。PCC、PRCC 控制其他输入，OLS 斜率保留原单位，SRC、SRRC 便于跨量纲比较。ΔR² 衡量移除某个输入后线性模型解释力的下降，分组 η² 有助于发现 U 形关系。排名本身不能证明因果关系。
- **收敛性。** 在输入页开启收敛性分析，设置 2 至 10 个种子（默认 4 个）。顶部次数是每个种子的上限。每档重新抽样，检查均值、P95 和负值概率的档间变化与种子间极差。全部选中项连续两档达标可自动停止，未勾选时检查所有公式。最终统计采用末档首个种子的样本。

#### 保存、报告与复现

- 用 **本地模型库** 保存模型和命名实例。换设备或清除浏览器数据前，用 **保存模型** 下载 JSON，之后通过 **导入模型** 恢复。Excel 和 CSV 用于拟合变量。
- 在变量旁点击 **来源** 记录文献、DOI、年份和数据依据，重新运行后用 **自定义报告** 选择章节、指标和图表。可导出 Word、打印或另存为 PDF，也可下载 SVG 或 300/600 DPI PNG 图表。
- **导出 CSV** 仅包含当前显示项。**可复现性存档** 的 ZIP 包含 `model.json`、全部结果汇总 `results.csv`、`report.docx` 和运行清单 `manifest.json`。解压后导入 `model.json` 即可重跑。即使报告隐藏了来源，模型仍保留这些字段，分享前请检查。

<a id="build-zh"></a>

### Windows 构建与测试

以下命令使用 PowerShell。仓库已经包含两份构建产物，可按改动范围选择步骤。

| 目标 | 工具 | 步骤 |
| --- | --- | --- |
| 运行离线版 | 浏览器 | 打开 `MonteCarlo.html` |
| 修改界面、脚本或示例 | Python 3 | 1 → 3 → 4 |
| 修改 `engine.c` | Python 3 + Zig 0.14.1 | 1 → 2 → 3 → 4 |
| 运行完整测试 | Python 3、Edge、测试依赖 | 构建后执行第 5 步 |

#### 1. 获取源码，检查环境

安装 Git 和 Python 3（已验证 Python 3.13.9）。已有源码时跳过克隆，直接在仓库根目录打开 PowerShell。后续命令均在该目录执行。

```powershell
git clone https://github.com/shy256/openRISK.git
Set-Location openRISK
python --version
```

#### 2. 编译 WebAssembly 计算引擎

下载 [Zig 0.14.1](https://ziglang.org/download/#release-0.14.1) 并解压，把包含 `zig.exe` 的目录加入 `PATH`。在仓库根目录重新打开终端，确认版本后编译。

```powershell
zig version
.\compile.cmd
if ($LASTEXITCODE -ne 0) { throw "WASM build failed" }
Get-Item .\web\engine.wasm
```

[compile.cmd](compile.cmd) 将 [engine.c](engine.c) 编译为 `wasm32-freestanding` 目标，剥离调试信息并生成 `web/engine.wasm`。命令成功后再打包，编译失败时目录中可能仍有旧文件。

#### 3. 预览网页版

```powershell
python serve.py
```

[serve.py](serve.py) 在 [http://127.0.0.1:8765/](http://127.0.0.1:8765/) 提供 `web/` 目录并打开浏览器。Windows 也可运行 `.\web.cmd`。载入音乐节示例，确认出现 7 个输出。修改 `web/` 后刷新预览，按 `Ctrl+C` 停止服务。

#### 4. 打包并验证离线版

```powershell
python bundle.py
if ($LASTEXITCODE -ne 0) { throw "Bundle failed" }
Get-Item .\MonteCarlo.html
Start-Process .\MonteCarlo.html
```

[bundle.py](bundle.py) 仅用 Python 标准库，将 JavaScript、Worker、WASM、示例 JSON 和许可声明嵌入 `MonteCarlo.html`。停止服务后重新载入示例，对照例 1 核对结果。请修改 `web/` 中的源文件并重新打包，直接编辑离线 HTML 的改动会在下次构建时被覆盖。

#### 5. 运行浏览器测试

先安装 Microsoft Edge，测试脚本使用 `msedge` 通道。以下命令创建独立环境，依次运行所有测试脚本，再单独验证离线版。

```powershell
python -m venv .venv
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install playwright numpy scipy openpyxl Pillow
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed" }
foreach ($test in Get-ChildItem -Filter "test_*.py") {
    & $py $test.FullName
    if ($LASTEXITCODE -ne 0) { throw $test.Name }
}
& $py test_web.py --offline
if ($LASTEXITCODE -ne 0) { throw "Offline test failed" }
```

当前版本应有 10 次测试以 `OK` 结束。如果只有离线版失败，先重新执行 `python bundle.py`。若浏览器无法加载 Worker，请通过本地服务地址或打包后的单文件打开应用，避免直接双击 `web/index.html`。

<a id="en"></a>

## English

A Monte Carlo simulation tool. Describe uncertain inputs with distributions, combine them in formulas, and estimate the probability of going over budget, making a loss, or meeting a target. Simulations run locally in your browser, including offline. The interface supports English and Chinese.

[Quick start](#start-en) · [Examples](#examples-en) · [Features](#features-en) · [Build and test](#build-en) · [License](#license)

<a id="start-en"></a>

### Quick start

1. Open [MonteCarlo.html](MonteCarlo.html) on GitHub and click **Download raw file**, or download and extract the repository ZIP.
2. Open the local `MonteCarlo.html` in a recent version of Edge or Chrome. The file includes the example, scripts, and simulation engine. No Python or Zig installation is needed.
3. Click **English** at the top of the page. If you have an existing model, back it up with **Save model**. Click **Load example** and switch to **Outputs** when the run finishes.

<a id="examples-en"></a>

### Examples

#### 1. How often could a profitable festival lose money?

Load the [fictional Star Bay Festival model](web/example.json). Keep **Latin hypercube**, 30,000 runs, seed `7319`, and convergence analysis off. The model has eight inputs and seven formulas. Four of the formulas explain how ticket demand translates into profit.

| ID | Formula | Interpretation |
| --- | --- | --- |
| `Sold` | `min(Demand, Capacity)` | Sales are capped at 2,000 tickets. |
| `FixedCost` | `Venue + Stage + Ads` | Rent, production, and advertising costs. |
| `Profit` | `Tickets + Sold * (Extra - Service) - FixedCost` | Net ticket revenue plus merchandise margin, less service and fixed costs. |
| `Loss` | `max(0, -Profit)` | Profitable events contribute zero loss. |

Under **Outputs → Select output**, choose `Profit`. These are reference results for this version, rounded to the nearest CNY.

| Mean profit | P5 | Median | P95 | Probability of loss |
| ---: | ---: | ---: | ---: | ---: |
| 25,029 | −77,203 | 26,803 | 123,401 | 34.68% |

The mean accounts for the size of every gain and loss. The probability of loss counts how often profit falls below zero. Here, the average profit is about CNY 25,000, yet 10,404 of 30,000 simulated events lose money. Read `P(X < 0)` for `Profit`. The `Loss` variable is always nonnegative and averages about CNY 14,599 across **all** events, including those with zero loss.

**Try it:** Reduce `Capacity` from `2000` to `1800`, keeping all other inputs and the seed unchanged. Run again and compare P95 profit and the probability of loss to see how the cap affects high-demand events.

#### 2. Build a budget model from scratch

Suppose you have a budget of 5,500, an hourly rate of 50, and a uniform estimate of 80 to 120 hours of work.

1. Click **New model**. Select **Latin hypercube**, set **Runs** to `10000` and **Seed** to `42`, and leave convergence analysis off.
2. Under **Inputs → Variables**, click **Add variable** twice. Set the IDs to `Hours` and `Rate`. For `Hours`, select **Uniform** and enter `80` and `120` as the bounds. For `Rate`, select **Fixed** and enter `50`.
3. Select **Formulas → Add formula**. Set the ID to `Balance`, enter `5500 - Hours * Rate`, and check the output box.
4. Click **Run simulation** and inspect `Balance` under **Outputs**. The mean remaining budget is about 500 and the probability of a negative balance is 25%.

Check the result by hand. The budget runs out at `5500 / 50 = 110` hours. The fraction of the uniform range above that threshold is `(120 - 110) / (120 - 80) = 25%`.

<a id="features-en"></a>

### Features

#### Inputs and formulas

| Input | Parameter order | Guidance |
| --- | --- | --- |
| Fixed | Value | Known rate or capacity |
| Uniform | Minimum, maximum | Constant density over an interval |
| Triangular, PERT | Minimum, mode, maximum | The mode is the most likely value. PERT uses a weight of 4. |
| Normal | Mean, standard deviation | Standard deviation must be positive. Samples can be negative. |
| Lognormal | Mean and standard deviation of `ln(X)` | For positive data. Enter parameters on the natural log scale. |

- **Variables and dependencies.** IDs are case-sensitive, start with an English letter, and may contain digits and underscores. Random inputs are sampled independently. Repeated references to an ID reuse the same samples. Enter percentages as decimals, such as `0.08` for 8%.
- **Formula editor.** Use **Quick entry** to find variables and insert functions. Formulas support `+ - * / ^`, parentheses, comparisons, `min`, `max`, `abs`, `sqrt`, `log`, `exp`, and `where`. The mean of `where(Profit < 0, 1, 0)` gives the probability of loss. Both branches are evaluated, so `where` cannot guard against division by zero. Update references when renaming an ID.
- **Fit data.** Click **Fit data** on a variable row and open an `.xlsx` file or a UTF-8 comma-separated CSV up to 10 MB. Select the sheet and column, check the header and valid numeric count (8–10,000), then click **Fit and compare**. Review normal, uniform, and, for strictly positive data, lognormal candidates in ascending AIC order. Inspect plots and parameter intervals, apply the selected fit, and rerun. Raw observations are excluded from the saved model.

#### Simulation and interpretation

- **Sampling.** Choose standard Monte Carlo or Latin hypercube sampling (LHS). LHS draws once from each equal-probability stratum of an input, then shuffles each input independently. Set 100–1,000,000 runs, 1–100 total input and formula rows, and a seed from `0` to `4294967295`. Reduce the number of runs if a complex model reaches the engine’s 256 MB working memory limit.
- **Probability intervals.** Select an output and drag the histogram handles or enter numeric bounds. Enter percentile levels `2.5` and `97.5` for the central 95% interval. The green region includes both endpoints, so ties can raise coverage above 95%. Switching outputs preserves each selection. A new run resets intervals to the central 90%.
- **Sensitivity.** Use Spearman or Kendall τ-b for monotonic relationships and Pearson for linear ones. PCC and PRCC adjust for other inputs. OLS slopes retain the original units, while SRC and SRRC support comparisons across scales. ΔR² measures the drop in linear model fit when an input is removed. Grouped η² can reveal U-shaped relationships. Rankings alone do not establish causation.
- **Convergence.** Enable convergence analysis on the Inputs tab and choose 2–10 seeds (default 4). The run count caps each seed. Each stage resamples and checks changes between stages and spread across seeds for the mean, P95, and probability below zero. Automatic stopping requires all selected outputs to pass twice in a row. With no selection, all formulas are checked. Final statistics use the first seed at the last stage.

#### Saving, reporting, and reproduction

- Save models and named instances in the local library. Before changing devices or clearing browser data, download a JSON backup with **Save model**. Restore it with **Import model**. Excel and CSV files are used for fitting inputs.
- Click **Source** on a variable to record references, DOI, year, and supporting data. Rerun and use **Customize report** to select sections, metrics, and figures. Export Word, print or save to PDF, or download individual charts as SVG or 300/600 DPI PNG.
- **Export CSV** includes visible items only. The **Reproducibility archive** ZIP includes `model.json`, a full `results.csv` summary, `report.docx`, and a run manifest (`manifest.json`). Extract the ZIP and import `model.json` to rerun. Review the model before sharing because it retains source fields even when hidden in the report.

<a id="build-en"></a>

### Build and test on Windows

Use PowerShell. The repository includes both build outputs. Choose the shortest path for your change.

| Goal | Tools | Steps |
| --- | --- | --- |
| Run the offline app | Browser | Open `MonteCarlo.html` |
| Edit the UI, scripts, or example | Python 3 | 1 → 3 → 4 |
| Modify `engine.c` | Python 3 + Zig 0.14.1 | 1 → 2 → 3 → 4 |
| Run the full test suite | Python 3, Edge, test packages | 5 after building |

#### 1. Get the source and check the tools

Install Git and Python 3 (tested with Python 3.13.9). If you already have a checkout, skip cloning and open PowerShell in its root. Run all subsequent commands there.

```powershell
git clone https://github.com/shy256/openRISK.git
Set-Location openRISK
python --version
```

#### 2. Compile the WebAssembly engine

Download [Zig 0.14.1](https://ziglang.org/download/#release-0.14.1), extract it, and add the directory containing `zig.exe` to `PATH`. Open a new terminal in the repository root and verify the version before compiling.

```powershell
zig version
.\compile.cmd
if ($LASTEXITCODE -ne 0) { throw "WASM build failed" }
Get-Item .\web\engine.wasm
```

[compile.cmd](compile.cmd) compiles [engine.c](engine.c) for `wasm32-freestanding`, strips debug information, and writes `web/engine.wasm`. Continue only after the command succeeds. An older WASM file can remain after a failed build.

#### 3. Preview the web app

```powershell
python serve.py
```

[serve.py](serve.py) serves `web/` at [http://127.0.0.1:8765/](http://127.0.0.1:8765/) and opens the browser. On Windows, `.\web.cmd` starts the same server. Load the festival example and check for seven outputs. Refresh after editing files in `web/`. Press `Ctrl+C` to stop the server.

#### 4. Bundle and verify the offline file

```powershell
python bundle.py
if ($LASTEXITCODE -ne 0) { throw "Bundle failed" }
Get-Item .\MonteCarlo.html
Start-Process .\MonteCarlo.html
```

[bundle.py](bundle.py) uses the Python standard library to embed the JavaScript, worker, WASM, example JSON, and license notices into `MonteCarlo.html`. With the server stopped, reload the example and compare its results with Example 1. Edit the source in `web/` and rebuild after every change. The next build overwrites manual edits to the generated HTML.

#### 5. Run the browser tests

Install Microsoft Edge. The tests launch the `msedge` channel. The following commands create an isolated environment, run every test script, and repeat the web smoke test in offline mode.

```powershell
python -m venv .venv
$py = ".\.venv\Scripts\python.exe"
& $py -m pip install playwright numpy scipy openpyxl Pillow
if ($LASTEXITCODE -ne 0) { throw "Dependency installation failed" }
foreach ($test in Get-ChildItem -Filter "test_*.py") {
    & $py $test.FullName
    if ($LASTEXITCODE -ne 0) { throw $test.Name }
}
& $py test_web.py --offline
if ($LASTEXITCODE -ne 0) { throw "Offline test failed" }
```

Expect ten successful runs ending in `OK`. If only the offline version fails, rebuild it with `python bundle.py`. If the browser cannot load the worker, open the local server URL or the bundled file instead of double-clicking `web/index.html`.

<a id="license"></a>

## 许可证 / License

原创部分采用 [MITNC-1.1](LICENSE)（[上游文本](https://github.com/the-shop/mitnc)）。第三方组件 [fflate](web/umd/index.js) 保留其 [MIT 许可证](web/LICENSE)。

Original code is licensed under [MITNC-1.1](LICENSE) ([upstream text](https://github.com/the-shop/mitnc)). The bundled [fflate](web/umd/index.js) library retains its [MIT license](web/LICENSE).
