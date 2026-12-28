# PX-75 · 离心泵装配剖切

**一道专家级三维工程参考设计复刻题**　｜　设计 D1　·　实现 R3

直接打开 [查看器](reference/index.html)，或在 reference 目录执行 `node serve.mjs`，用 Chromium 访问终端打印的本机地址。无需安装项目依赖。建议先在主视点击右侧传动轴，拖动 Z 轴到正值，切至轴测查看剖面，再点“全部复位”。

|交付部分|内容|
|---|---|
|[原始需求](brief/task.md)|交班评审情境、要解决的问题及操作要求|
|[独立输入](inputs/spec.md)|三视角 SVG、组件规格、截面数据、相机矩阵、状态表|
|[参考成品](reference/README.md)|完整网页、原生 WebGL 实现、启动与复现方法|
|[是非验收](rubric/checklist.md)|视觉、功能、定量判据，附截图、轮廓叠图和实测数据|

发题时仅分发 brief 和 inputs；参考实现与验收材料可独立保留。授权范围详见 [来源与授权](rights.md)。

## 参考成品怎样对应题面

|需求|实现与复核操作|证据入口|
|---|---|---|
|1 三维视图|core.js 按截面构网。切换三视角，检查投影外框和装配关系|[主视](rubric/evidence/front.png) · [轴测](rubric/evidence/iso.png) · [端视](rubric/evidence/end.png)|
|2 剖切|core.js 裁切并填充截面。拖动深度后关、开剖切，保留深度|[剖切](rubric/evidence/depth.png) · [外观](rubric/evidence/closed.png)|
|3 选件与复位|viewer.js 同步图形和树。竖屏保留 P05，复位返回 P03 和 0 mm|[窄屏](rubric/evidence/narrow.png) · [复位](rubric/evidence/reset.png)|
|4 校尺|在 1000 宽画布检查 75 mm 两端中心，容许 149–151 px，实测约 150 px|[矮窗](rubric/evidence/short.png) · [数值](rubric/evidence/measurements.json)|
|5 导出与异常|保存画布 PNG，模拟无法建立图形上下文|[导出](rubric/evidence/export.png) · [恢复提示](rubric/evidence/no-webgl.png)|
|6 重现|新目录在 Node.js 22 启动，另在离线上下文直开并点选|[运行记录](rubric/evidence/run.log) · [离线界面](rubric/evidence/file.png)|

## 选题差异

本题从检修工位上的“同一点切开前后指向什么”出发。普通三维外观展示在旋转后仍可按整机选取，本题需要对保留的实体、孔洞和切口重新确定可命中的总成。普通工程图复刻只需核对静态比例，本题的尺寸、轴向变换、可见性与选中状态还要经受缩放、换屏和工况复位。输入独立定义 PX-75 的 116 个几何体、八组零件、三套相机和一组校尺点。没有导入已有产品界面、其他题目的模型、代码或截图。
