# 老人陪伴AI - 技术原型

一个专为老年人设计的AI语音陪伴系统，界面简洁、字体大、操作简单。

## ✨ 功能特点

- 🎤 **语音交互** - 点击按钮说话，自动识别（支持方言）
- 🔊 **语音播报** - AI回复自动朗读，无需看屏幕
- 💬 **智能对话** - 闲聊、问候、提醒、关怀
- ⚙️ **Web配置界面** - 在网页上直接配置LLM/ASR/TTS，无需改代码
- 📱 **大字体UI** - 老人友好的界面设计
- 🧠 **记忆功能** - 记住聊天历史和用户信息
- ⚡ **快捷按钮** - 天气、时间、音乐、电话等常用功能

## 🚀 快速开始

### 方式1：纯前端运行（无需后端）

直接用浏览器打开 `index.html` 即可使用，AI回复使用本地模拟逻辑。

```bash
open index.html
```

点击右上角 **⚙️ 设置** 按钮配置：
- LLM API（OpenAI/智谱/Moonshot等）
- ASR引擎（浏览器内置/讯飞/阿里云/腾讯云）
- TTS引擎（浏览器内置/讯飞/阿里云/Azure/ElevenLabs）
- 语速、音调、字体大小等

### 方式2：使用后端（支持更多功能）

1. **安装依赖**

```bash
pip install -r requirements.txt
```

2. **启动后端**

```bash
# 可选：配置环境变量（也可以在网页上配置）
export OPENAI_API_KEY="sk-..."
export OPENAI_BASE_URL="https://api.openai.com/v1"
export LLM_MODEL="gpt-3.5-turbo"

python server.py
```

3. **访问应用**

浏览器打开：http://localhost:8000/static/index.html

4. **在网页上配置**

点击右上角 **⚙️ 设置**，填写：
- API地址（如 https://api.openai.com/v1）
- API密钥
- 模型名称
- ASR/TTS引擎和密钥

点击 **💾 保存设置** 即可。

## 📖 配置说明

### LLM配置

支持所有OpenAI兼容API：

**OpenAI**
- API地址：`https://api.openai.com/v1`
- 模型：`gpt-3.5-turbo` / `gpt-4`

**智谱AI (GLM)**
- API地址：`https://open.bigmodel.cn/api/paas/v4`
- 模型：`glm-4` / `glm-4-flash`

**Moonshot (Kimi)**
- API地址：`https://api.moonshot.cn/v1`
- 模型：`moonshot-v1-8k`

**阿里云百炼**
- API地址：`https://dashscope.aliyuncs.com/compatible-mode/v1`
- 模型：`qwen-plus` / `qwen-turbo`

**本地模型 (Ollama)**
- API地址：`http://localhost:11434/v1`
- API密钥：`ollama`
- 模型：`qwen2.5:7b` / `llama3.1:8b`

### ASR配置

**浏览器内置（推荐新手）**
- 免费，无需配置
- 仅支持普通话
- 需要Chrome浏览器

**讯飞语音**
- 支持方言（四川话、粤语、上海话等）
- 需要讯飞开放平台API密钥
- 识别准确率高

**阿里云/腾讯云**
- 企业级服务
- 需要云账号和API密钥

### TTS配置

**浏览器内置（推荐新手）**
- 免费，无需配置
- 音色选择有限
- 自然度一般

**讯飞语音**
- 中文自然度高
- 多种音色可选

**Azure**
- 音色丰富，自然度高
- 支持多语言

**ElevenLabs**
- 最自然的AI语音
- 支持情感表达
- 需要付费订阅

## 🎯 使用流程

1. **首次使用**
   - 打开网页
   - 点击 ⚙️ 设置
   - 配置LLM API（必须）
   - 配置ASR/TTS（可选，默认用浏览器）
   - 保存设置

2. **日常使用**
   - 点击"按住说话"按钮
   - 对着麦克风说话
   - AI自动回复并朗读

3. **调整设置**
   - 语速太快/太慢 → 调整TTS语速
   - 字体太小 → 切换到"超大字体"
   - 不想自动朗读 → 关闭"自动朗读AI回复"

## 📝 本地模拟回复

不配置LLM时，系统会根据关键词智能回复：

- 时间查询 → 报时 + 作息建议
- 天气查询 → 天气提示
- 吃药提醒 → 设置提醒
- 音乐/戏曲 → 播放建议
- 打电话 → 拨号引导
- 身体不适 → 就医建议
- 问候/感谢 → 温暖回应
- 无聊/孤独 → 陪伴安慰

## 🔧 技术栈

### 前端
- 原生HTML/CSS/JavaScript（无框架依赖）
- Web Speech API（浏览器内置语音）
- LocalStorage（配置和记忆存储）

### 后端
- FastAPI（Python Web框架）
- OpenAI兼容API（LLM）
- 讯飞/阿里云/Azure/ElevenLabs（ASR/TTS）

## 🎯 下一步优化

### 功能增强
- [ ] 定时提醒（吃药、喝水、锻炼）
- [ ] 音乐播放（接入QQ音乐/网易云）
- [ ] 视频通话（WebRTC）
- [ ] 紧急呼叫（一键联系家人）
- [ ] 健康监测（血压、血糖记录）
- [ ] 天气查询（接入天气API）

### 家人端
- [ ] 查看对话记录
- [ ] 远程设置提醒
- [ ] 老人状态监控
- [ ] 异常行为预警

### 硬件适配
- [ ] 智能音箱版本
- [ ] 平板专用版
- [ ] 语音唤醒（"小助手"）

## 💡 提示

1. **浏览器兼容性**：语音功能需要Chrome/Edge浏览器
2. **麦克风权限**：首次使用需授权麦克风
3. **HTTPS要求**：生产环境需HTTPS才能使用语音
4. **语音质量**：安静环境下识别率更高
5. **配置安全**：API密钥存储在浏览器本地，不会上传服务器

## 📄 文件说明

```
elder-companion/
├── index.html          # 主页面（含设置面板）
├── style.css           # 样式（大字体、高对比度、设置面板）
├── app.js              # 前端逻辑（语音、对话、记忆、配置管理）
├── server.py           # 后端API（LLM/ASR/TTS代理）
├── requirements.txt    # Python依赖
└── README.md           # 本文档
```

## 🤝 贡献

这是一个原型项目，欢迎改进和扩展！

如需实现完整的ASR/TTS集成，请参考各服务商的API文档：
- 讯飞开放平台：https://www.xfyun.cn/
- 阿里云智能语音：https://ai.aliyun.com/nls
- 腾讯云语音识别：https://cloud.tencent.com/product/asr
- Azure语音服务：https://azure.microsoft.com/zh-cn/services/cognitive-services/speech-services/
- ElevenLabs：https://elevenlabs.io/

---

**让科技有温度，让陪伴更简单。** ❤️
