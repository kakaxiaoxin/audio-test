#!/bin/bash

echo "🤖 小助手 - AI陪聊原型"
echo "========================"
echo ""

# 检查Python
if ! command -v python3 &> /dev/null; then
    echo "❌ 未找到 Python3，请先安装"
    exit 1
fi

# 检查依赖
if ! python3 -c "import fastapi" 2>/dev/null; then
    echo "📦 安装依赖..."
    pip3 install -r requirements.txt
fi

echo "✅ 准备就绪"
echo ""
echo "💡 提示："
echo "   - 未配置LLM API时，使用模拟响应"
echo "   - 配置方法见 README.md"
echo ""
echo "🌐 启动服务..."
echo "   访问: http://localhost:8000"
echo ""

python3 server.py
