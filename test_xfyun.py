#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
讯飞TTS测试脚本
用于验证AppID、APIKey、APISecret是否正确
"""

import websockets
import asyncio
import json
import base64
import hmac
import hashlib
from datetime import datetime
from wsgiref.handlers import format_date_time
from time import mktime
from urllib.parse import urlencode

# ========== 配置区域（填写你的密钥） ==========
APPID = "20ee5e0b"
API_KEY = "0aca4f0325d8792fa8e81727cb583b77"
API_SECRET = "MWZlZjYyM2MzNjc4OTZmZTQ0MTVmYmEy"
TEST_TEXT = "你好，这是测试"
# ==========================================

def create_url():
    """生成WebSocket URL"""
    host = "tts-api.xfyun.cn"
    path = "/v2/tts"
    
    # 生成RFC1123格式时间
    now = datetime.now()
    date = format_date_time(mktime(now.timetuple()))
    
    # 拼接signature_origin
    signature_origin = f"host: {host}\ndate: {date}\nGET {path} HTTP/1.1"
    
    # hmac-sha256签名
    signature_sha = hmac.new(
        API_SECRET.encode('utf-8'),
        signature_origin.encode('utf-8'),
        digestmod=hashlib.sha256
    ).digest()
    signature_sha_base64 = base64.b64encode(signature_sha).decode('utf-8')
    
    # 拼接authorization_origin
    authorization_origin = f'api_key="{API_KEY}", algorithm="hmac-sha256", headers="host date request-line", signature="{signature_sha_base64}"'
    authorization = base64.b64encode(authorization_origin.encode('utf-8')).decode('utf-8')
    
    # 构建URL
    params = {
        'authorization': authorization,
        'date': date,
        'host': host,
    }
    
    url = f"wss://{host}{path}?{urlencode(params)}"
    
    print("=" * 60)
    print("生成的认证信息：")
    print(f"Date: {date}")
    print(f"Signature Origin:\n{signature_origin}")
    print(f"Signature (base64): {signature_sha_base64}")
    print(f"Authorization Origin:\n{authorization_origin}")
    print(f"Authorization (base64): {authorization}")
    print("=" * 60)
    
    return url

async def test_tts():
    """测试讯飞TTS"""
    print("\n🚀 开始测试讯飞TTS...")
    print(f"AppID: {APPID}")
    print(f"API Key: {API_KEY[:8]}...{API_KEY[-4:]}")
    print(f"API Secret: {API_SECRET[:8]}...{API_SECRET[-4:]}")
    print(f"测试文本: {TEST_TEXT}\n")
    
    try:
        # 生成URL
        ws_url = create_url()
        
        # 准备请求数据
        text_base64 = base64.b64encode(TEST_TEXT.encode('utf-8')).decode('utf-8')
        params = {
            "common": {"app_id": APPID},
            "business": {
                "aue": "lame",
                "sfl": 1,
                "auf": "audio/L16;rate=16000",
                "vcn": "xiaoyan",
                "speed": 50,
                "volume": 50,
                "pitch": 50,
                "tte": "UTF8",
            },
            "data": {
                "status": 2,
                "text": text_base64,
            }
        }
        
        print("\n📤 发送请求...")
        print(f"请求参数: {json.dumps(params, ensure_ascii=False, indent=2)}\n")
        
        # 连接WebSocket
        async with websockets.connect(ws_url) as ws:
            print("✅ WebSocket连接成功！")
            
            # 发送请求
            await ws.send(json.dumps(params))
            print("✅ 请求已发送")
            
            # 接收响应
            audio_data = bytearray()
            frame_count = 0
            
            while True:
                try:
                    message = await asyncio.wait_for(ws.recv(), timeout=10.0)
                    result = json.loads(message)
                    frame_count += 1
                    
                    code = result.get("code")
                    if code != 0:
                        print(f"\n❌ 错误码: {code}")
                        print(f"错误信息: {result.get('message', '未知错误')}")
                        print(f"完整响应: {json.dumps(result, ensure_ascii=False, indent=2)}")
                        return
                    
                    # 解码音频
                    data = result.get("data")
                    if data:
                        if data.get("audio"):
                            audio_chunk = base64.b64decode(data["audio"])
                            audio_data.extend(audio_chunk)
                            print(f"📦 接收第 {frame_count} 帧，音频大小: {len(audio_chunk)} 字节")
                        
                        # 检查是否结束
                        if data.get("status") == 2:
                            print("\n✅ 合成完成！")
                            break
                    
                except asyncio.TimeoutError:
                    print("\n⏱️ 接收超时")
                    break
            
            if len(audio_data) > 0:
                output_file = "test_output.mp3"
                with open(output_file, "wb") as f:
                    f.write(bytes(audio_data))
                print(f"\n🎵 音频已保存到: {output_file}")
                print(f"📊 总大小: {len(audio_data)} 字节")
                print(f"📦 总帧数: {frame_count}")
                print("\n✅ 测试成功！")
            else:
                print("\n❌ 未接收到音频数据")
    
    except websockets.exceptions.InvalidStatusCode as e:
        print(f"\n❌ WebSocket连接失败: HTTP {e.status_code}")
        print(f"响应头: {e.headers}")
        if e.status_code == 401:
            print("\n🔍 401错误通常是以下原因：")
            print("1. AppID、APIKey、APISecret 不匹配")
            print("2. 密钥复制时有多余空格")
            print("3. 未开通在线语音合成（流式版）服务")
            print("4. 服务已过期或欠费")
            print("\n💡 建议：")
            print("- 去讯飞控制台重新复制密钥")
            print("- 确认三个参数来自同一个应用")
            print("- 检查服务是否正常开通")
    
    except Exception as e:
        print(f"\n❌ 测试失败: {e}")
        import traceback
        traceback.print_exc()

if __name__ == "__main__":
    if APPID == "your_app_id":
        print("❌ 请先在脚本中填写你的AppID、APIKey、APISecret")
        print("\n修改这三行：")
        print('APPID = "your_app_id"')
        print('API_KEY = "your_api_key"')
        print('API_SECRET = "your_api_secret"')
    else:
        asyncio.run(test_tts())
