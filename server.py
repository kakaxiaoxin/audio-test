from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
import os
import httpx
import hashlib
import hmac
import base64
import json
import time
from typing import List, Optional
from datetime import datetime
from wsgiref.handlers import format_date_time
from time import mktime
from urllib.parse import urlencode
import websockets
import asyncio
import io

app = FastAPI(title="老人陪伴AI后端")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/static", StaticFiles(directory="."), name="static")

# ========== 数据模型 ==========
class Message(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[Message]
    model: Optional[str] = None
    temperature: Optional[float] = 0.8
    max_tokens: Optional[int] = 200

class TTSRequest(BaseModel):
    text: str
    engine: str = 'browser'
    apiKey: Optional[str] = None
    appId: Optional[str] = None
    apiSecret: Optional[str] = None
    rate: Optional[float] = 0.85
    pitch: Optional[float] = 1.0
    voiceName: Optional[str] = 'xiaoyan'

# ========== LLM路由 ==========
@app.get("/")
async def root():
    return {"message": "老人陪伴AI后端运行中", "status": "ok"}

@app.post("/chat")
async def chat(request: ChatRequest):
    """处理聊天请求"""
    llm_base_url = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")
    llm_api_key = os.getenv("OPENAI_API_KEY", "")
    llm_model = request.model or os.getenv("LLM_MODEL", "gpt-3.5-turbo")
    
    if not llm_api_key:
        raise HTTPException(status_code=500, detail="未配置OPENAI_API_KEY环境变量")
    
    try:
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"{llm_base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {llm_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": llm_model,
                    "messages": [msg.dict() for msg in request.messages],
                    "temperature": request.temperature,
                    "max_tokens": request.max_tokens,
                },
            )
            response.raise_for_status()
            return response.json()
    except Exception as e:
        print(f"LLM调用失败: {e}")
        raise HTTPException(status_code=500, detail=f"AI服务错误: {str(e)}")

# ========== TTS路由 ==========
@app.post("/tts")
async def text_to_speech(request: TTSRequest):
    """文字转语音"""
    if request.engine == 'browser':
        raise HTTPException(status_code=400, detail="浏览器TTS不需要后端")
    
    if request.engine == 'xfyun':
        return await tts_xfyun(request)
    elif request.engine == 'azure':
        return await tts_azure(request)
    elif request.engine == 'elevenlabs':
        return await tts_elevenlabs(request)
    else:
        raise HTTPException(status_code=501, detail=f"TTS引擎 {request.engine} 待实现")

# ========== 讯飞TTS实现（参考官方示例） ==========
def create_xfyun_url(app_id: str, api_key: str, api_secret: str):
    """生成讯飞TTS WebSocket URL - 参考官方Python示例"""
    host = "tts-api.xfyun.cn"
    path = "/v2/tts"
    
    # 生成RFC1123格式的时间戳
    now = datetime.now()
    date = format_date_time(mktime(now.timetuple()))
    
    # 拼接signature_origin字符串
    # 格式: host: xxx\ndate: xxx\nGET /v2/tts HTTP/1.1
    signature_origin = f"host: {host}\ndate: {date}\nGET {path} HTTP/1.1"
    
    # 使用hmac-sha256算法结合apiSecret对signature_origin签名
    signature_sha = hmac.new(
        api_secret.encode('utf-8'),
        signature_origin.encode('utf-8'),
        digestmod=hashlib.sha256
    ).digest()
    
    # base64编码
    signature_sha_base64 = base64.b64encode(signature_sha).decode('utf-8')
    
    # 拼接authorization_origin
    authorization_origin = f'api_key="{api_key}", algorithm="hmac-sha256", headers="host date request-line", signature="{signature_sha_base64}"'
    
    # base64编码authorization
    authorization = base64.b64encode(authorization_origin.encode('utf-8')).decode('utf-8')
    
    # 构建完整URL
    params = {
        'authorization': authorization,
        'date': date,
        'host': host,
    }
    
    url = f"wss://{host}{path}?{urlencode(params)}"
    return url

async def tts_xfyun(request: TTSRequest):
    """讯飞语音TTS - WebSocket方式"""
    if not request.appId or not request.apiKey or not request.apiSecret:
        raise HTTPException(status_code=400, detail="讯飞TTS需要appId、apiKey和apiSecret")
    
    try:
        # 生成WebSocket URL
        ws_url = create_xfyun_url(request.appId, request.apiKey, request.apiSecret)
        
        # 准备请求数据
        text_base64 = base64.b64encode(request.text.encode('utf-8')).decode('utf-8')
        
        # 构建请求参数
        params = {
            "common": {
                "app_id": request.appId
            },
            "business": {
                "aue": "lame",  # mp3格式
                "sfl": 1,  # 流式返回
                "auf": "audio/L16;rate=16000",
                "vcn": request.voiceName or "xiaoyan",
                "speed": int(request.rate * 50),  # 0-100
                "volume": 50,
                "pitch": int(request.pitch * 50),  # 0-100
                "tte": "UTF8",
            },
            "data": {
                "status": 2,  # 固定为2
                "text": text_base64,
            }
        }
        
        # 连接WebSocket
        audio_data = bytearray()
        
        async with websockets.connect(ws_url) as ws:
            # 发送请求
            await ws.send(json.dumps(params))
            
            # 接收音频数据
            while True:
                try:
                    message = await asyncio.wait_for(ws.recv(), timeout=10.0)
                    result = json.loads(message)
                    
                    code = result.get("code")
                    if code != 0:
                        error_msg = result.get("message", "未知错误")
                        print(f"讯飞TTS错误码 {code}: {error_msg}")
                        raise HTTPException(status_code=500, detail=f"讯飞TTS错误 {code}: {error_msg}")
                    
                    # 解码音频
                    data = result.get("data")
                    if data and data.get("audio"):
                        audio_chunk = base64.b64decode(data["audio"])
                        audio_data.extend(audio_chunk)
                    
                    # 检查是否结束
                    if data and data.get("status") == 2:
                        break
                        
                except asyncio.TimeoutError:
                    print("讯飞TTS接收超时")
                    break
                except Exception as e:
                    print(f"讯飞TTS接收数据错误: {e}")
                    raise
        
        if len(audio_data) == 0:
            raise HTTPException(status_code=500, detail="讯飞TTS未返回音频数据")
        
        print(f"讯飞TTS成功，音频大小: {len(audio_data)} 字节")
        
        return StreamingResponse(
            io.BytesIO(bytes(audio_data)),
            media_type="audio/mpeg"
        )
    
    except HTTPException:
        raise
    except Exception as e:
        print(f"讯飞TTS错误: {e}")
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"讯飞TTS错误: {str(e)}")

# ========== Azure TTS ==========
async def tts_azure(request: TTSRequest):
    """Azure TTS"""
    if not request.apiKey:
        raise HTTPException(status_code=400, detail="Azure TTS需要订阅密钥")
    
    try:
        region = os.getenv("AZURE_REGION", "eastasia")
        url = f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1"
        
        ssml = f"""<speak version='1.0' xml:lang='zh-CN'>
            <voice xml:lang='zh-CN' name='zh-CN-XiaoxiaoNeural'>
                <prosody rate='{request.rate}' pitch='{request.pitch}'>
                    {request.text}
                </prosody>
            </voice>
        </speak>"""
        
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                url,
                headers={
                    "Ocp-Apim-Subscription-Key": request.apiKey,
                    "Content-Type": "application/ssml+xml",
                    "X-Microsoft-OutputFormat": "audio-16khz-128kbitrate-mono-mp3",
                },
                content=ssml.encode('utf-8'),
            )
            response.raise_for_status()
            
            return StreamingResponse(
                io.BytesIO(response.content),
                media_type="audio/mpeg"
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Azure TTS错误: {str(e)}")

# ========== ElevenLabs TTS ==========
async def tts_elevenlabs(request: TTSRequest):
    """ElevenLabs TTS"""
    if not request.apiKey:
        raise HTTPException(status_code=400, detail="ElevenLabs需要API密钥")
    
    try:
        voice_id = "21m00Tcm4TlvDq8ikWAM"
        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(
                f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
                headers={
                    "xi-api-key": request.apiKey,
                    "Content-Type": "application/json",
                },
                json={
                    "text": request.text,
                    "model_id": "eleven_multilingual_v2",
                    "voice_settings": {
                        "stability": 0.5,
                        "similarity_boost": 0.75,
                    }
                },
            )
            response.raise_for_status()
            return StreamingResponse(
                io.BytesIO(response.content),
                media_type="audio/mpeg"
            )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"ElevenLabs TTS错误: {str(e)}")

if __name__ == "__main__":
    import uvicorn
    print("🚀 启动老人陪伴AI后端...")
    print(f"📡 LLM模型: {os.getenv('LLM_MODEL', 'gpt-3.5-turbo')}")
    print(f"🌐 访问地址: http://localhost:8000")
    print(f"📄 前端页面: http://localhost:8000/static/index.html")
    print(f"\n💡 提示：")
    print(f"   - 在网页右上角点击 ⚙️ 设置 配置API")
    print(f"   - 讯飞TTS使用WebSocket协议，需要appId、apiKey和apiSecret")
    print(f"   - 确保三个参数来自同一个应用")
    uvicorn.run(app, host="0.0.0.0", port=8000)
