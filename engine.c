/*
 * openRISK 的 WebAssembly 数值引擎，提供随机抽样和逐列公式计算。
 * 每个实例独享随机状态与积分表，同一实例上的抽样应依次执行。
 *
 * 修改记录
 * 2026-12-29  首次发布，整理采样和公式计算接口。
 */
typedef unsigned int uint32;

#define RANDOM_STEP 0x9e3779b9u
#define MIX_FIRST 0x21f0aaadu
#define MIX_SECOND 0x735a2d97u
#define UINT32_RANGE 4294967296.0
#define GRID_SIZE 65536
#define NORMAL_LIMIT 8.0
#define HALF_PI 1.5707963267948966
#define PERT_WEIGHT 4.0

/* 顺序与 worker.js 的分布编号一致。 */
enum distribution {
    DIST_FIXED, DIST_PERT, DIST_UNIFORM, DIST_TRIANGULAR, DIST_NORMAL
};

/* 顺序与 formula.js 中的 ops 数组一致。 */
enum operation {
    OP_ADD, OP_SUBTRACT, OP_MULTIPLY, OP_DIVIDE, OP_POWER,
    OP_LESS, OP_GREATER, OP_LESS_EQUAL, OP_GREATER_EQUAL, OP_EQUAL, OP_NOT_EQUAL,
    OP_MIN, OP_MAX, OP_ABS, OP_SQRT, OP_LOG, OP_EXP, OP_WHERE, OP_NEGATE
};

extern __attribute__((import_module("env"), import_name("pow"))) double pow(double, double);
extern __attribute__((import_module("env"), import_name("log"))) double log(double);
extern __attribute__((import_module("env"), import_name("exp"))) double exp(double);
extern __attribute__((import_module("env"), import_name("sin"))) double sin(double);

/* 32 位无符号随机状态，由 seed 设置，每次抽样按模 2^32 递增。 */
static uint32 g_state;

/* 未归一化的累积权重。首项恒为零，末项为总权重，每次制表覆盖其余各项。 */
static double g_cumulative[GRID_SIZE + 1];


/**
 * 重置当前实例的随机序列。
 * @param value 初始状态，允许任意 32 位无符号整数。
 */
void seed(uint32 value)
{
    g_state = value;
}


/**
 * 混合随机状态，避免生成逆分布计算的两个端点。
 * @return 开区间 (0, 1) 内的均匀样本。
 */
static double draw_uniform(void)
{
    uint32 mixed;

    g_state += RANDOM_STEP;
    mixed = (g_state ^ (g_state >> 16)) * MIX_FIRST;
    mixed = (mixed ^ (mixed >> 15)) * MIX_SECOND;
    return ((mixed ^ (mixed >> 15)) + 0.5) / UINT32_RANGE;
}


/**
 * 将单位区间的网格位置映射到分布的积分坐标。
 * @param position 归一化网格位置。
 * @param normal 非零表示正态分布，零表示 PERT 分布。
 * @return 标准正态坐标或单位区间内的 PERT 坐标。
 */
static double map_coordinate(double position, int normal)
{
    double sine;

    if (normal) {
        return 2 * NORMAL_LIMIT * position - NORMAL_LIMIT;
    }
    sine = sin(position * HALF_PI);
    return sine * sine;
}


/**
 * 按网格中点累加权重。PERT 的正弦平方变换使两端的指数各增加 0.5。
 * @param mode_ratio 众数在上下限间的相对位置，正态分布忽略此值。
 * @param normal 非零表示正态分布，零表示 PERT 分布。
 */
static void build_table(double mode_ratio, int normal)
{
    int i;
    double coordinate;
    double weight;

    for (i = 0; i < GRID_SIZE; i++) {
        coordinate = map_coordinate((i + 0.5) / GRID_SIZE, normal);
        if (normal) {
            weight = exp(-coordinate * coordinate / 2);
        } else {
            weight = pow(coordinate, PERT_WEIGHT * mode_ratio + 0.5)
                     * pow(1 - coordinate, PERT_WEIGHT * (1 - mode_ratio) + 0.5);
        }
        g_cumulative[i + 1] = g_cumulative[i] + weight;
    }
}


/**
 * 二分定位累计权重区间并在网格内线性插值。
 * @param probability 累积概率，取值在 (0, 1)。
 * @param normal 与最近一次制表使用相同的分布标记。
 * @return 对应分布的标准化分位数。
 */
static double lookup_quantile(double probability, int normal)
{
    double target = probability * g_cumulative[GRID_SIZE];
    int lower = 0;
    int upper = GRID_SIZE;
    int middle;
    double fraction;

    while (upper - lower > 1) {
        middle = (lower + upper) / 2;
        if (g_cumulative[middle] < target) {
            lower = middle;
        } else {
            upper = middle;
        }
    }
    fraction = (target - g_cumulative[lower]) / (g_cumulative[upper] - g_cumulative[lower]);
    return map_coordinate((lower + fraction) / GRID_SIZE, normal);
}


/**
 * 按指定分布生成一列样本。分层抽样结束后打乱行序。
 * @param output 至少容纳 count 个双精度数的缓冲区。
 * @param count 样本数。
 * @param lhs 非零表示拉丁超立方抽样，零表示普通蒙特卡洛抽样。
 * @param type 分布编号，见 distribution。
 * @param first 固定值、下限或正态均值。
 * @param second 众数、均匀分布上限或正态标准差。
 * @param third PERT 或三角分布的上限。
 */
void sample(double *output, int count, int lhs, int type, double first, double second, double third)
{
    int i;
    int j;
    double mode_ratio;
    double probability;
    double temporary;

    if (type == DIST_FIXED) {
        for (i = 0; i < count; i++) {
            output[i] = first;
        }
        return;
    }
    mode_ratio = third == first ? 0 : (second - first) / (third - first);
    if (type == DIST_PERT || type == DIST_NORMAL) {
        build_table(mode_ratio, type == DIST_NORMAL);
    }

    for (i = 0; i < count; i++) {
        probability = lhs ? (i + draw_uniform()) / count : draw_uniform();
        switch (type) {
            case DIST_PERT:
                output[i] = first + (third - first) * lookup_quantile(probability, 0);
                break;
            case DIST_UNIFORM:
                output[i] = first + (second - first) * probability;
                break;
            case DIST_TRIANGULAR:
                if (probability < mode_ratio) {
                    output[i] = first + __builtin_sqrt(probability * (third - first) * (second - first));
                } else {
                    output[i] = third - __builtin_sqrt((1 - probability) * (third - first) * (third - second));
                }
                break;
            case DIST_NORMAL:
                output[i] = first + second * lookup_quantile(probability, 1);
                break;
        }
    }
    if (lhs) {
        for (i = count - 1; i > 0; i--) {
            j = (int)(draw_uniform() * (i + 1));
            temporary = output[i];
            output[i] = output[j];
            output[j] = temporary;
        }
    }
}


/**
 * 对同一行的操作数执行公式运算，遇到非有限值时停止。
 * @param output 结果列，至少容纳 count 个双精度数。
 * @param count 计算行数。
 * @param operation 公式操作码，见 operation 枚举。
 * @param left 第一操作数列，条件表达式中为判断条件。
 * @param right 第二操作数列，一元运算时可传入第一列。
 * @param fallback 条件为假时取值的列。
 * @return 成功返回零，否则返回首个异常行号，从一开始计数。
 */
int calc(double *output, int count, int operation, const double *left,
         const double *right, const double *fallback)
{
    int i;
    double first;
    double second;
    double value;

    for (i = 0; i < count; i++) {
        first = left[i];
        second = right[i];
        value = 0;
        switch (operation) {
            case OP_ADD:
                value = first + second;
                break;
            case OP_SUBTRACT:
                value = first - second;
                break;
            case OP_MULTIPLY:
                value = first * second;
                break;
            case OP_DIVIDE:
                value = first / second;
                break;
            case OP_POWER:
                value = pow(first, second);
                break;
            case OP_LESS:
                value = first < second;
                break;
            case OP_GREATER:
                value = first > second;
                break;
            case OP_LESS_EQUAL:
                value = first <= second;
                break;
            case OP_GREATER_EQUAL:
                value = first >= second;
                break;
            case OP_EQUAL:
                value = first == second;
                break;
            case OP_NOT_EQUAL:
                value = first != second;
                break;
            case OP_MIN:
                value = first < second ? first : second;
                break;
            case OP_MAX:
                value = first > second ? first : second;
                break;
            case OP_ABS:
                value = __builtin_fabs(first);
                break;
            case OP_SQRT:
                value = __builtin_sqrt(first);
                break;
            case OP_LOG:
                value = log(first);
                break;
            case OP_EXP:
                value = exp(first);
                break;
            case OP_WHERE:
                value = first ? second : fallback[i];
                break;
            case OP_NEGATE:
                value = -first;
                break;
        }
        if (!__builtin_isfinite(value)) {
            return i + 1;
        }
        output[i] = value;
    }
    return 0;
}
