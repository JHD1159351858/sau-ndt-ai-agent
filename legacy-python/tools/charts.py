"""教师端可视化图表 - 基于 pyecharts，深色科技风，自带入场动画。"""
from pyecharts import options as opts
from pyecharts.charts import Map, Pie, Bar
from pyecharts.globals import ThemeType

# 科技感配色
_CYAN = "#00e5ff"
_LEVEL_COLORS = {
    "优秀": "#00e5ff",
    "良好": "#36d399",
    "及格": "#fbbf24",
    "待提高": "#f87171",
}


def china_map(province_counts: dict):
    """各省学生人数热力地图。province_counts: {省份: 人数}。"""
    data = list(province_counts.items())
    max_n = max([v for _, v in data], default=1)
    chart = (
        Map(init_opts=opts.InitOpts(theme=ThemeType.DARK, bg_color="rgba(0,0,0,0)",
                                    animation_opts=opts.AnimationOpts(animation_delay=80,
                                                                      animation_duration=900)))
        .add("学生人数", data, "china", is_roam=False,
             itemstyle_opts=opts.ItemStyleOpts(border_color="rgba(0,229,255,.35)", border_width=0.5))
        .set_global_opts(
            title_opts=opts.TitleOpts(title="生源省份分布", title_textstyle_opts=opts.TextStyleOpts(color=_CYAN)),
            visualmap_opts=opts.VisualMapOpts(
                max_=max(max_n, 1), is_piecewise=False,
                range_color=["#0a3a4a", "#0091c2", "#00e5ff"],
                textstyle_opts=opts.TextStyleOpts(color="#9fc6df"),
            ),
            legend_opts=opts.LegendOpts(is_show=False),
        )
    )
    return chart


def grade_pie(grade_counts: dict):
    """成绩等级分布饼图（环形）。"""
    data = [(k, v) for k, v in grade_counts.items()]
    chart = (
        Pie(init_opts=opts.InitOpts(theme=ThemeType.DARK, bg_color="rgba(0,0,0,0)",
                                    animation_opts=opts.AnimationOpts(animation_duration=1000)))
        .add("等级", data, radius=["40%", "70%"],
             label_opts=opts.LabelOpts(formatter="{b}: {c}人 ({d}%)", color="#cfeaff"))
        .set_colors([_LEVEL_COLORS.get(k, _CYAN) for k, _ in data])
        .set_global_opts(
            title_opts=opts.TitleOpts(title="成绩等级分布", title_textstyle_opts=opts.TextStyleOpts(color=_CYAN)),
            legend_opts=opts.LegendOpts(textstyle_opts=opts.TextStyleOpts(color="#9fc6df"), pos_bottom="0"),
        )
    )
    return chart


def grade_bar(grade_counts: dict):
    """成绩等级人数柱状图。"""
    levels = list(grade_counts.keys())
    values = [grade_counts[k] for k in levels]
    chart = (
        Bar(init_opts=opts.InitOpts(theme=ThemeType.DARK, bg_color="rgba(0,0,0,0)",
                                    animation_opts=opts.AnimationOpts(animation_delay=120,
                                                                      animation_duration=900)))
        .add_xaxis(levels)
        .add_yaxis("人数", values, category_gap="45%",
                   itemstyle_opts=opts.ItemStyleOpts(
                       color={"type": "linear", "x": 0, "y": 0, "x2": 0, "y2": 1,
                              "colorStops": [{"offset": 0, "color": "#00e5ff"},
                                             {"offset": 1, "color": "#0091c2"}]}),
                   label_opts=opts.LabelOpts(color="#eaffff"))
        .set_global_opts(
            title_opts=opts.TitleOpts(title="各等级人数", title_textstyle_opts=opts.TextStyleOpts(color=_CYAN)),
            xaxis_opts=opts.AxisOpts(axislabel_opts=opts.LabelOpts(color="#9fc6df")),
            yaxis_opts=opts.AxisOpts(axislabel_opts=opts.LabelOpts(color="#9fc6df"),
                                     splitline_opts=opts.SplitLineOpts(is_show=True,
                                         linestyle_opts=opts.LineStyleOpts(color="rgba(0,229,255,.12)"))),
            legend_opts=opts.LegendOpts(is_show=False),
        )
    )
    return chart
