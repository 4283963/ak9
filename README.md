# 古建筑榫卯受力可视化系统

古建筑榫卯结构受力情况三维可视化展示系统。基于 Three.js + WebGL 的前端三维展示，配合 Node.js (Koa) + PostgreSQL 后端服务。

## 功能特性

- 🌍 **三维展示**：基于 Three.js + WebGL 的交互式 3D 展示
- 📊 **应力可视化**：通过顶点颜色（蓝→黄→红渐变）动态表现应力分布
- 🏗️ **多种榫卯结构**：支持燕尾榫、透榫、鸠尾榫等多种结构
- ⚡ **实时参数调整**：可调节受力角度、力度等参数
- 🎨 **美观界面**：现代化深色主题设计

## 技术栈

### 前端
- Three.js r128 (WebGL)
- GLTFLoader (模型加载)
- OrbitControls (交互控制)
- 原生 JavaScript

### 后端
- Node.js
- Koa 2.x
- PostgreSQL
- pg (PostgreSQL 客户端)

## 项目结构

```
ak9/
├── package.json
├── server/
│   ├── index.js              # 服务入口
│   ├── config/
│   │   └── db.js             # 数据库配置
│   ├── models/
│   │   └── MeshModel.js      # 数据模型
│   ├── controllers/
│   │   └── MeshController.js # 控制器
│   ├── routes/
│   │   └── api.js            # API路由
│   └── scripts/
│       ├── initDB.js         # 数据库初始化
│       └── seedData.js       # 模拟数据生成
└── public/
    ├── 3d/
    │   └── slot/
    │       └── index.html    # 3D展示页面
    ├── css/
    │   └── style.css         # 样式文件
    ├── js/
    │   └── StressVisualizer.js  # 核心可视化逻辑
    └── models/               # GLTF模型目录
```

## 快速开始

### 1. 环境要求

- Node.js >= 14.x
- PostgreSQL >= 12.x

### 2. 安装依赖

```bash
npm install
```

### 3. 配置数据库

确保 PostgreSQL 服务已启动，然后执行：

```bash
# 初始化数据库和表结构
npm run init-db

# 生成模拟应力数据
npm run seed-data
```

### 4. 启动服务

```bash
# 开发模式（自动重启）
npm run dev

# 生产模式
npm start
```

### 5. 访问系统

- 3D 展示页面: http://localhost:3000/3d/slot
- API 接口: http://localhost:3000/api/v1/mesh/stress

## API 文档

### 获取应力数据

**GET** `/api/v1/mesh/stress`

查询参数：
| 参数 | 类型 | 必填 | 说明 |
|------|------|------|------|
| structure_id | integer | 是 | 结构ID (1=燕尾榫, 2=透榫, 3=鸠尾榫) |
| angle_x | float | 否 | X轴受力角度 (默认: 0) |
| angle_y | float | 否 | Y轴受力角度 (默认: 0) |
| force | float | 否 | 受力大小 (默认: 100) |

响应示例：
```json
{
  "code": 0,
  "message": "success",
  "data": {
    "structure": {
      "id": 1,
      "name": "燕尾榫",
      "model_path": "/models/swallowtail.gltf"
    },
    "parameters": {
      "angle_x": 45,
      "angle_y": 0,
      "force": 100
    },
    "vertices": [
      {
        "index": 0,
        "x": -1.0,
        "y": 0.5,
        "z": 0.0,
        "stress": 0.85,
        "direction": "compression"
      }
    ],
    "stress_range": {
      "min": 0.1,
      "max": 0.95
    }
  }
}
```

## 应力颜色映射

系统采用蓝→黄→红的渐变色系表示应力大小：

- 🔵 **蓝色**：低应力区域
- 🟡 **黄色**：中等应力区域
- 🔴 **红色**：高应力区域

## 使用说明

1. 在左侧控制面板选择榫卯结构类型
2. 调整受力角度（X轴、Y轴）和力度大小
3. 点击「应用应力」按钮查看应力分布
4. 拖拽鼠标旋转视角，滚轮缩放
5. 勾选「自动旋转」可自动展示模型

## 添加自定义模型

将您的 GLTF 格式模型放置在 `public/models/` 目录下，并更新数据库中对应的 `model_path` 字段。支持的默认文件名：
- `swallowtail.gltf` - 燕尾榫
- `through-tenon.gltf` - 透榫  
- `dovetail.gltf` - 鸠尾榫

## 开发说明

- 前端代码位于 `public/` 目录
- 后端代码位于 `server/` 目录
- 数据库表结构定义在 `server/scripts/initDB.js`
- 应力数据模拟算法在 `server/scripts/seedData.js`

## License

MIT
