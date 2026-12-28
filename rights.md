# 来源与授权清单

本题按真实项目流程独立设计与制作。以检修交班中的部件辨识、截面定位及跨屏核对为使用背景，PX-75 是为题目构造的设备代号。尺寸、材质配对、操作情境及故障背景均为合成示例。没有使用工厂图纸、客户档案、个人数据或生产系统连接。

|文件或引用范围|来源、方法及工具|权利范围|
|---|---|---|
|README.md、rights.md、brief/task.md、inputs/spec.md|从业务角色、约束和故障场景编写，使用 Codex 编辑与组织 Markdown|下述原创内容授权|
|inputs/assembly.json、inputs/cameras.json|本题自定坐标和尺寸，使用 Codex 编写 Python 生成回转截面、支座、相机矩阵和基准点|同上|
|inputs/front.svg、iso.svg、end.svg|按坐标用 Python 独立绘制矢量块面、切线、布局与状态稿，早于网页实现，无产品截屏或外链|同上|
|reference/index.html、style.css、viewer.js、core.js、serve.mjs、README.md|用 Codex 编写 HTML、样式、交互、内联路径图标、WebGL 着色器与 Node 静态服务及说明。图形由算法绘制，无外部引擎或模型|同上|
|reference/data.js|由两份输入 JSON 等值封装，支持双击本地网页|同上|
|rubric/checklist.md、replay.py|为本题逐项编写标准、运行脚本与断言，使用 Codex 和 Python|同上|
|rubric/evidence/ 中的 PNG、JSON 和运行记录|Chromium 对本项目网页截图及 PNG 导出，轮廓图由浏览器按两张掩模计算。记录由本次执行产生|同上，记录保留实测含义|

**授权范围**　对上述自制题面、数据、设计、代码、成品及验证材料，允许接收方复制、保存、运行、用于 AI 模型训练与评测，并允许修改、改写、加工及在这些用途下使用衍生成果。本授权覆盖题包内的原创内容，不对外部运行工具和系统字体本身另行授予权利。

**依赖边界**　页面只调用浏览器标准能力，字体由操作系统解析。服务只调用 Node.js 内置模块。可选测试需自备 Python、Playwright 和 Chromium；均未将这些软件、字体文件、第三方素材或其源码打入题包。未采购或嵌入需附带许可证的素材。