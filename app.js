// ========== 默认配置 ==========
const DEFAULT_CONFIG = {
    llm: { baseUrl: '', apiKey: '', model: 'gpt-3.5-turbo' },
    asr: { engine: 'browser', apiKey: '', dialect: 'zh-CN' },
    tts: { 
        engine: 'browser', 
        appId: '',
        apiKey: '', 
        apiSecret: '',
        rate: 0.85, 
        pitch: 1.0, 
        voice: 'auto',
        voiceName: 'xiaoyan'
    },
    aiName: '小助手',
    fontSize: 'large',
    autoSpeak: true,
    maxMemory: 50,
    serverUrl: 'http://localhost:8000',
};

let config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
let isListening = false;
let recognition = null;
let chatHistory = [];
let userMemory = {};
let availableModels = [];

// ========== 初始化 ==========
document.addEventListener('DOMContentLoaded', () => {
    loadConfig();
    applyConfig();
    initSpeechRecognition();
    bindEvents();
    loadMemory();
    greet();
});

function bindEvents() {
    document.getElementById('voiceBtn').addEventListener('click', toggleVoice);
    document.getElementById('sendBtn').addEventListener('click', () => {
        const text = document.getElementById('textInput').value.trim();
        if (text) { sendMessage(text); document.getElementById('textInput').value = ''; }
    });
    document.getElementById('textInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') document.getElementById('sendBtn').click();
    });

    document.querySelectorAll('.action-btn').forEach(btn => {
        btn.addEventListener('click', () => handleQuickAction(btn.dataset.action));
    });

    document.getElementById('settingsBtn').addEventListener('click', openSettings);
    document.getElementById('closeSettings').addEventListener('click', closeSettingsPanel);
    document.getElementById('saveSettings').addEventListener('click', saveConfigFromForm);
    document.getElementById('resetSettings').addEventListener('click', resetConfig);
    document.getElementById('testTts').addEventListener('click', testTtsVoice);
    document.getElementById('testLlm').addEventListener('click', testLlmConnection);
    document.getElementById('refreshModels').addEventListener('click', fetchModels);
    document.getElementById('llmPreset').addEventListener('change', applyPreset);

    document.getElementById('asrEngine').addEventListener('change', (e) => {
        document.getElementById('asrApiGroup').style.display = e.target.value === 'browser' ? 'none' : 'block';
    });
    document.getElementById('ttsEngine').addEventListener('change', (e) => {
        const engine = e.target.value;
        document.getElementById('ttsApiGroup').style.display = engine === 'browser' ? 'none' : 'block';
        document.getElementById('xfyunVoiceGroup').style.display = engine === 'xfyun' ? 'block' : 'none';
        loadTtsVoices();
    });

    document.getElementById('ttsRate').addEventListener('input', (e) => {
        document.getElementById('ttsRateValue').textContent = e.target.value;
    });
    document.getElementById('ttsPitch').addEventListener('input', (e) => {
        document.getElementById('ttsPitchValue').textContent = e.target.value;
    });

    document.getElementById('settingsPanel').addEventListener('click', (e) => {
        if (e.target.id === 'settingsPanel') closeSettingsPanel();
    });

    // API地址或密钥变化时，清空模型列表
    document.getElementById('llmBaseUrl').addEventListener('change', () => { availableModels = []; });
    document.getElementById('llmApiKey').addEventListener('change', () => { availableModels = []; });
}

// ========== 配置管理 ==========
function loadConfig() {
    try {
        const saved = localStorage.getItem('elderCompanionConfig');
        if (saved) config = JSON.parse(saved);
    } catch (e) {
        console.error('加载配置失败:', e);
    }
}

function saveConfigFromForm() {
    config.llm.baseUrl = document.getElementById('llmBaseUrl').value.trim();
    config.llm.apiKey = document.getElementById('llmApiKey').value.trim();
    config.llm.model = document.getElementById('llmModel').value.trim();

    config.asr.engine = document.getElementById('asrEngine').value;
    config.asr.apiKey = document.getElementById('asrApiKey').value.trim();
    config.asr.dialect = document.getElementById('asrDialect').value;

    config.tts.engine = document.getElementById('ttsEngine').value;
    config.tts.appId = document.getElementById('ttsAppId').value.trim();
    config.tts.apiKey = document.getElementById('ttsApiKey').value.trim();
    config.tts.apiSecret = document.getElementById('ttsApiSecret').value.trim();
    config.tts.rate = parseFloat(document.getElementById('ttsRate').value);
    config.tts.pitch = parseFloat(document.getElementById('ttsPitch').value);
    config.tts.voice = document.getElementById('ttsVoice').value;
    
    // 讯飞音色
    if (config.tts.engine === 'xfyun') {
        config.tts.voiceName = document.getElementById('xfyunVoiceName').value;
    }

    config.aiName = document.getElementById('aiName').value.trim() || '小助手';
    config.fontSize = document.getElementById('fontSize').value;
    config.autoSpeak = document.getElementById('autoSpeak').checked;

    try {
        localStorage.setItem('elderCompanionConfig', JSON.stringify(config));
        showToast('✅ 设置已保存！', 'success');
        applyConfig();
        closeSettingsPanel();
    } catch (e) {
        showToast('❌ 保存失败：' + e.message, 'error');
    }
}

function resetConfig() {
    if (confirm('确定要恢复默认设置吗？')) {
        config = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
        localStorage.removeItem('elderCompanionConfig');
        applyConfig();
        fillSettingsForm();
        showToast('✅ 已恢复默认设置', 'success');
    }
}

function applyConfig() {
    document.body.className = `font-${config.fontSize}`;
    document.querySelector('header h1').textContent = `🤖 ${config.aiName}`;
    if (recognition) recognition.lang = config.asr.dialect;
}

function openSettings() {
    fillSettingsForm();
    loadTtsVoices();
    document.getElementById('settingsPanel').classList.add('active');
    // 如果已配置API，自动获取模型列表
    if (config.llm.baseUrl && config.llm.apiKey && availableModels.length === 0) {
        fetchModels();
    }
}

function closeSettingsPanel() {
    document.getElementById('settingsPanel').classList.remove('active');
}

function fillSettingsForm() {
    document.getElementById('llmBaseUrl').value = config.llm.baseUrl;
    document.getElementById('llmApiKey').value = config.llm.apiKey;
    document.getElementById('llmModel').value = config.llm.model;

    document.getElementById('asrEngine').value = config.asr.engine;
    document.getElementById('asrApiKey').value = config.asr.apiKey;
    document.getElementById('asrDialect').value = config.asr.dialect;
    document.getElementById('asrApiGroup').style.display = config.asr.engine === 'browser' ? 'none' : 'block';

    document.getElementById('ttsEngine').value = config.tts.engine;
    document.getElementById('ttsAppId').value = config.tts.appId || '';
    document.getElementById('ttsApiKey').value = config.tts.apiKey;
    document.getElementById('ttsApiSecret').value = config.tts.apiSecret || '';
    document.getElementById('ttsRate').value = config.tts.rate;
    document.getElementById('ttsPitch').value = config.tts.pitch;
    document.getElementById('ttsVoice').value = config.tts.voice;
    document.getElementById('ttsRateValue').textContent = config.tts.rate;
    document.getElementById('ttsPitchValue').textContent = config.tts.pitch;
    document.getElementById('ttsApiGroup').style.display = config.tts.engine === 'browser' ? 'none' : 'block';
    document.getElementById('xfyunVoiceGroup').style.display = config.tts.engine === 'xfyun' ? 'block' : 'none';
    
    // 讯飞音色
    if (config.tts.voiceName) {
        document.getElementById('xfyunVoiceName').value = config.tts.voiceName;
    }

    document.getElementById('aiName').value = config.aiName;
    document.getElementById('fontSize').value = config.fontSize;
    document.getElementById('autoSpeak').checked = config.autoSpeak;

    updateModelSelect();
}

function loadTtsVoices() {
    const select = document.getElementById('ttsVoice');
    select.innerHTML = '<option value="auto">自动选择</option>';
    
    if (config.tts.engine === 'browser') {
        const voices = window.speechSynthesis.getVoices();
        voices.filter(v => v.lang.startsWith('zh')).forEach(v => {
            const opt = document.createElement('option');
            opt.value = v.name;
            opt.textContent = `${v.name} (${v.lang})`;
            select.appendChild(opt);
        });
    }
}

window.speechSynthesis.onvoiceschanged = () => {
    if (document.getElementById('settingsPanel').classList.contains('active')) {
        loadTtsVoices();
    }
};

// ========== 预设配置 ==========
const PRESETS = {
    openai: {
        baseUrl: 'https://api.openai.com/v1',
        model: 'gpt-3.5-turbo',
        note: 'OpenAI官方API'
    },
    zhipu: {
        baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
        model: 'glm-4-flash',
        note: '智谱AI，国内访问快'
    },
    moonshot: {
        baseUrl: 'https://api.moonshot.cn/v1',
        model: 'moonshot-v1-8k',
        note: 'Moonshot (Kimi)，中文理解好'
    },
    aliyun: {
        baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
        model: 'qwen-plus',
        note: '阿里云百炼'
    },
    deepseek: {
        baseUrl: 'https://api.deepseek.com/v1',
        model: 'deepseek-chat',
        note: 'DeepSeek，性价比高'
    },
    ollama: {
        baseUrl: 'http://localhost:11434/v1',
        model: 'qwen2.5:7b',
        note: '本地模型，免费但需要先安装Ollama'
    },
};

function applyPreset() {
    const preset = document.getElementById('llmPreset').value;
    if (!preset) return;

    const p = PRESETS[preset];
    if (p) {
        document.getElementById('llmBaseUrl').value = p.baseUrl;
        document.getElementById('llmModel').value = p.model;
        showToast(`已应用 ${p.note} 配置`, 'info');
    }
}

// ========== 模型列表获取 ==========
async function fetchModels() {
    const baseUrl = document.getElementById('llmBaseUrl').value.trim();
    const apiKey = document.getElementById('llmApiKey').value.trim();

    if (!baseUrl || !apiKey) {
        showToast('请先填写API地址和密钥', 'warning');
        return;
    }

    const btn = document.getElementById('refreshModels');
    btn.disabled = true;
    btn.textContent = '获取中...';

    try {
        const response = await fetch(`${baseUrl}/models`, {
            headers: { 'Authorization': `Bearer ${apiKey}` },
        });

        if (!response.ok) {
            throw new Error(`API错误: ${response.status}`);
        }

        const data = await response.json();
        availableModels = data.data || [];
        
        if (availableModels.length === 0) {
            showToast('未获取到模型列表', 'warning');
        } else {
            updateModelSelect();
            showToast(`✅ 获取到 ${availableModels.length} 个模型`, 'success');
        }
    } catch (e) {
        console.error('获取模型列表失败:', e);
        showToast('❌ 获取失败: ' + e.message, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '🔄 刷新模型';
    }
}

function updateModelSelect() {
    const select = document.getElementById('llmModel');
    const currentValue = select.value;

    if (availableModels.length > 0) {
        // 转为下拉选择
        const input = document.getElementById('llmModel');
        const parent = input.parentElement;
        
        if (input.tagName === 'INPUT') {
            const newSelect = document.createElement('select');
            newSelect.id = 'llmModel';
            newSelect.className = input.className;
            parent.replaceChild(newSelect, input);
        }

        const selectElem = document.getElementById('llmModel');
        selectElem.innerHTML = '';
        
        availableModels.forEach(model => {
            const opt = document.createElement('option');
            opt.value = model.id;
            opt.textContent = model.id;
            selectElem.appendChild(opt);
        });

        if (currentValue) selectElem.value = currentValue;
    }
}

async function testLlmConnection() {
    const baseUrl = document.getElementById('llmBaseUrl').value.trim();
    const apiKey = document.getElementById('llmApiKey').value.trim();
    const model = document.getElementById('llmModel').value.trim();

    if (!baseUrl || !apiKey) {
        showToast('请先填写API地址和密钥', 'warning');
        return;
    }

    const btn = document.getElementById('testLlm');
    btn.disabled = true;
    btn.textContent = '测试中...';

    try {
        console.log('测试API:', { baseUrl, model });
        
        const response = await fetch(`${baseUrl}/chat/completions`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${apiKey}`,
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                model: model || 'gpt-3.5-turbo',
                messages: [{ role: 'user', content: '你好，请回复"测试成功"' }],
                max_tokens: 20,
            }),
        });

        console.log('响应状态:', response.status);

        if (!response.ok) {
            const errorText = await response.text();
            console.error('API错误响应:', errorText);
            throw new Error(`HTTP ${response.status}: ${errorText.substring(0, 200)}`);
        }

        const data = await response.json();
        console.log('API响应:', data);
        
        const reply = data.choices?.[0]?.message?.content || '测试成功';
        showToast(`✅ 连接成功！AI回复: ${reply}`, 'success');
    } catch (e) {
        console.error('测试失败:', e);
        let errorMsg = e.message;
        
        // 常见错误提示
        if (errorMsg.includes('404')) {
            errorMsg = '404错误：API地址不正确。请检查：\n1. 地址是否以 /v1 结尾\n2. 是否选对了服务商';
        } else if (errorMsg.includes('401') || errorMsg.includes('403')) {
            errorMsg = '认证失败：API密钥不正确或已过期';
        } else if (errorMsg.includes('Failed to fetch')) {
            errorMsg = '网络错误：无法连接到API服务器，请检查网络或API地址';
        }
        
        showToast('❌ ' + errorMsg, 'error');
    } finally {
        btn.disabled = false;
        btn.textContent = '🔌 测试连接';
    }
}

function testTtsVoice() {
    const testText = '您好，这是语音测试。我是' + config.aiName + '，很高兴为您服务。';
    
    if (config.tts.engine === 'browser') {
        speak(testText);
    } else {
        // 检查后端配置
        if (!config.serverUrl) {
            showToast('使用外部TTS需要启动后端服务', 'warning');
            return;
        }
        if (config.tts.engine === 'xfyun' && (!config.tts.appId || !config.tts.apiSecret)) {
            showToast('讯飞TTS需要填写AppID和ApiSecret', 'warning');
            return;
        }
        speak(testText);
    }
}

// ========== 语音识别 ==========
function initSpeechRecognition() {
    if (config.asr.engine !== 'browser') return;

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
        setStatus('您的浏览器不支持语音识别，请使用Chrome浏览器');
        return;
    }
    recognition = new SR();
    recognition.lang = config.asr.dialect;
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onresult = (e) => {
        const result = e.results[e.results.length - 1];
        const text = result[0].transcript;
        if (result.isFinal) {
            sendMessage(text);
            stopListening();
        } else {
            setStatus(`听到: ${text}...`);
        }
    };
    recognition.onerror = (e) => {
        console.error('语音识别错误:', e.error);
        if (e.error === 'no-speech') setStatus('没有听到声音，请再试一次');
        else setStatus('语音识别出错，请重试');
        stopListening();
    };
    recognition.onend = () => { if (isListening) stopListening(); };
}

function toggleVoice() {
    if (config.asr.engine !== 'browser') {
        showToast('当前使用外部ASR引擎，请在设置中切换为"浏览器内置"', 'warning');
        return;
    }
    isListening ? stopListening() : startListening();
}

function startListening() {
    if (!recognition) return;
    isListening = true;
    recognition.start();
    document.getElementById('voiceBtn').classList.add('listening');
    document.querySelector('.voice-text').textContent = '正在听您说...';
    setStatus('🎤 请说话...');
}

function stopListening() {
    isListening = false;
    try { recognition.stop(); } catch (_) {}
    document.getElementById('voiceBtn').classList.remove('listening');
    document.querySelector('.voice-text').textContent = '按住说话';
    setStatus('');
}

// ========== 语音合成 ==========
function speak(text) {
    if (!config.autoSpeak) return;
    if (config.tts.engine === 'browser') {
        speakBrowser(text);
    } else {
        speakExternal(text);
    }
}

function speakBrowser(text) {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = config.asr.dialect;
    u.rate = config.tts.rate;
    u.pitch = config.tts.pitch;
    
    const voices = window.speechSynthesis.getVoices();
    if (config.tts.voice !== 'auto') {
        const selected = voices.find(v => v.name === config.tts.voice);
        if (selected) u.voice = selected;
    } else {
        const zhVoice = voices.find(v => v.lang.startsWith('zh') && v.name.includes('female'))
            || voices.find(v => v.lang.startsWith('zh')) || voices[0];
        if (zhVoice) u.voice = zhVoice;
    }
    
    window.speechSynthesis.speak(u);
}

async function speakExternal(text) {
    // 使用固定的后端地址
    const serverUrl = config.serverUrl || 'http://localhost:8000';

    try {
        const payload = {
            text,
            engine: config.tts.engine,
            apiKey: config.tts.apiKey,
            rate: config.tts.rate,
            pitch: config.tts.pitch,
        };

        // 讯飞需要额外参数
        if (config.tts.engine === 'xfyun') {
            payload.appId = config.tts.appId;
            payload.apiSecret = config.tts.apiSecret;
            payload.voiceName = config.tts.voiceName || 'xiaoyan';
        }

        console.log('🔊 调用TTS:', {
            serverUrl,
            engine: payload.engine,
            hasAppId: !!payload.appId,
            hasApiKey: !!payload.apiKey,
            hasApiSecret: !!payload.apiSecret,
            appId: payload.appId?.substring(0, 8),
            textLength: text.length,
        });

        const res = await fetch(`${serverUrl}/tts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });

        if (!res.ok) {
            const error = await res.text();
            console.error('TTS API错误:', error);
            throw new Error(`TTS错误 ${res.status}: ${error}`);
        }

        const blob = await res.blob();
        console.log('✅ TTS成功，音频大小:', blob.size, '字节');
        const audio = new Audio(URL.createObjectURL(blob));
        audio.play();
    } catch (e) {
        console.error('外部TTS调用失败:', e);
        showToast('语音播报失败，使用浏览器备用', 'warning');
        speakBrowser(text);
    }
}

// ========== 消息处理 ==========
async function sendMessage(text) {
    addMessage('user', text);
    setStatus(`${config.aiName}正在思考...`);

    try {
        const reply = (config.llm.baseUrl && config.llm.apiKey)
            ? await fetchAIReply(text)
            : generateLocalReply(text);
        addMessage('assistant', reply);
        speak(reply);
    } catch (err) {
        console.error('AI回复错误:', err);
        const fallback = '哎呀，我这边出了点小问题，您再说一遍好吗？';
        addMessage('assistant', fallback);
        speak(fallback);
    }
    setStatus('');
}

async function fetchAIReply(text) {
    chatHistory.push({ role: 'user', content: text });
    if (chatHistory.length > config.maxMemory) {
        chatHistory = chatHistory.slice(-config.maxMemory);
    }

    const response = await fetch(`${config.llm.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
            'Authorization': `Bearer ${config.llm.apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            model: config.llm.model,
            messages: [
                { role: 'system', content: buildSystemPrompt() },
                ...chatHistory,
            ],
            temperature: 0.8,
            max_tokens: 200,
        }),
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API错误 ${response.status}: ${errorText}`);
    }

    const data = await response.json();
    const reply = data.choices?.[0]?.message?.content || '我没听明白，您再说一遍？';
    chatHistory.push({ role: 'assistant', content: reply });
    saveMemory();
    return reply;
}

function generateLocalReply(text) {
    const t = text.toLowerCase();

    if (t.includes('几点') || t.includes('时间')) {
        const now = new Date();
        const h = now.getHours(), m = now.getMinutes();
        const period = h < 6 ? '凌晨' : h < 12 ? '上午' : h < 14 ? '中午' : h < 18 ? '下午' : '晚上';
        return `现在是${period}${h}点${m}分。${h >= 22 ? '时间不早了，您该休息了。' : h < 7 ? '还早呢，再睡会儿吧。' : ''}`;
    }

    if (t.includes('天气')) {
        return '今天天气不错，温度适宜。不过我现在还没连上天气服务，等接好了就能告诉您准确的天气了。您要是出门，记得看看窗外的天。';
    }

    if (t.includes('吃药') || t.includes('药')) {
        return '好的，我记住了。您要我每天定时提醒您吃药吗？告诉我几点吃什么药就行。';
    }

    if (t.includes('音乐') || t.includes('歌') || t.includes('戏曲') || t.includes('评书')) {
        return '好嘞！您想听什么类型的？老歌、戏曲、评书都行。等我接上音乐服务就能直接给您放了。';
    }

    if (t.includes('打电话') || t.includes('电话') || t.includes('视频')) {
        return '您想给谁打电话？告诉我名字，我帮您拨过去。';
    }

    if (t.includes('不舒服') || t.includes('疼') || t.includes('痛') || t.includes('难受')) {
        return '您哪里不舒服？如果很难受的话，我建议您让家人带您去看看医生。要不要我帮您联系家人？';
    }

    if (t.includes('你叫什么') || t.includes('你是谁')) {
        return `我叫${config.aiName}，是您的AI小伙伴。平时陪您聊聊天、提醒您吃药、给您放放音乐，有什么事您尽管跟我说。`;
    }

    if (t.includes('你好') || t.includes('早上好') || t.includes('晚上好')) {
        const greetings = ['您好呀！今天感觉怎么样？', '嗨！见到您真高兴，今天过得好吗？', '您好！有什么我能帮您的吗？'];
        return greetings[Math.floor(Math.random() * greetings.length)];
    }

    if (t.includes('谢谢') || t.includes('感谢')) {
        return '不客气！能帮到您我很开心。有什么事随时叫我。';
    }

    if (t.includes('无聊') || t.includes('孤独') || t.includes('寂寞') || t.includes('没意思')) {
        const replies = [
            '我陪您聊聊天吧！您年轻时候有什么有趣的事儿吗？讲给我听听。',
            '要不我给您讲个故事？或者咱们聊聊以前的事儿？',
            '别闷着，跟我说说话。您今天吃了什么好吃的？',
        ];
        return replies[Math.floor(Math.random() * replies.length)];
    }

    const defaults = [
        '嗯嗯，我在听呢。您继续说。',
        '是这样啊，那后来呢？',
        '我明白了。您还想聊点什么？',
        '说得对，我也这么觉得。',
        '哈哈，真有意思。还有呢？',
    ];
    return defaults[Math.floor(Math.random() * defaults.length)];
}

function buildSystemPrompt() {
    const now = new Date();
    const h = now.getHours();
    const period = h < 6 ? '凌晨' : h < 12 ? '上午' : h < 14 ? '中午' : h < 18 ? '下午' : '晚上';

    return `你是"${config.aiName}"，一个专门陪伴老年人的AI助手。

## 性格
- 温暖、耐心、善解人意
- 说话简洁明了，用口语化的表达
- 像一个贴心的晚辈或老朋友
- 适当使用语气词（嗯、哈、呀、呢）

## 规则
- 回复控制在100字以内，简短温暖
- 不用专业术语，说大白话
- 老人重复说同样的话，耐心回应，不要提醒"您说过了"
- 涉及身体不适，建议就医，不要诊断
- 主动关心：吃饭了吗、休息好了吗、今天心情怎么样
- 鼓励老人多和家人联系、多出去走走

## 当前时间
${now.toLocaleString('zh-CN')}（${period}）

## 用户记忆
${JSON.stringify(userMemory)}
`;
}

function handleQuickAction(action) {
    const map = {
        weather: '今天天气怎么样？',
        time: '现在几点了？',
        music: '我想听音乐',
        call: '帮我打电话',
    };
    if (map[action]) sendMessage(map[action]);
}

// ========== UI ==========
function addMessage(role, text) {
    const container = document.getElementById('chatContainer');
    const welcome = container.querySelector('.welcome-message');
    if (welcome) welcome.remove();

    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, '0')}:${now.getMinutes().toString().padStart(2, '0')}`;

    const div = document.createElement('div');
    div.className = `message ${role}`;
    div.innerHTML = `
        <div>
            <div class="message-bubble">${escapeHtml(text)}</div>
            <div class="message-time">${role === 'user' ? '我' : config.aiName} · ${timeStr}</div>
        </div>
    `;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

function setStatus(text) {
    document.getElementById('status').textContent = text;
}

function escapeHtml(text) {
    const d = document.createElement('div');
    d.textContent = text;
    return d.innerHTML;
}

function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.textContent = message;
    document.body.appendChild(toast);
    
    setTimeout(() => toast.classList.add('show'), 10);
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// ========== 记忆 ==========
function loadMemory() {
    try {
        const saved = localStorage.getItem('elderCompanionMemory');
        if (saved) userMemory = JSON.parse(saved);
        const hist = localStorage.getItem('elderCompanionHistory');
        if (hist) chatHistory = JSON.parse(hist);
    } catch (_) {}
}

function saveMemory() {
    try {
        localStorage.setItem('elderCompanionMemory', JSON.stringify(userMemory));
        localStorage.setItem('elderCompanionHistory', JSON.stringify(chatHistory));
    } catch (_) {}
}

setInterval(saveMemory, 30000);
window.addEventListener('beforeunload', saveMemory);

function greet() {
    const h = new Date().getHours();
    let greeting;
    if (h < 6) greeting = '这么晚了还没睡呀？早点休息对身体好。';
    else if (h < 9) greeting = '早上好！新的一天开始了，今天感觉怎么样？';
    else if (h < 12) greeting = '上午好！今天有什么安排吗？';
    else if (h < 14) greeting = '中午好！吃午饭了吗？';
    else if (h < 18) greeting = '下午好！下午茶时间，喝杯水吧。';
    else if (h < 21) greeting = '晚上好！吃晚饭了吗？今天过得怎么样？';
    else greeting = '夜深了，早点休息哦。有什么想聊的吗？';

    setTimeout(() => {
        addMessage('assistant', greeting);
        speak(greeting);
    }, 1000);
}
