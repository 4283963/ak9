#!/bin/bash

echo "========================================"
echo "  古建筑榫卯受力可视化系统 - 启动脚本"
echo "========================================"
echo ""

echo "[1/4] 检查 Node.js 环境..."
if ! command -v node &> /dev/null; then
    echo "❌ 请先安装 Node.js (>= 14.x)"
    exit 1
fi
echo "✅ Node.js 版本: $(node --version)"

echo ""
echo "[2/4] 检查 PostgreSQL..."
if ! command -v psql &> /dev/null; then
    echo "⚠️  未检测到 PostgreSQL 命令行工具"
    echo "   请确保 PostgreSQL 服务已启动并配置正确"
else
    echo "✅ PostgreSQL 已安装"
fi

echo ""
echo "[3/4] 安装依赖..."
if [ ! -d "node_modules" ]; then
    npm install
else
    echo "✅ 依赖已存在"
fi

echo ""
echo "[4/4] 启动服务..."
echo ""
echo "服务地址: http://localhost:3000"
echo "3D 展示页: http://localhost:3000/3d/slot"
echo "API 文档: http://localhost:3000/api/v1/mesh/stress"
echo ""
echo "按 Ctrl+C 停止服务"
echo ""

npm start
