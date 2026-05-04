# Sudoku 小游戏开发方案

## 部署架构

**GitHub Pages + GitHub Actions**

- GitHub Pages 免费托管静态网站，支持自定义域名
- GitHub Actions 负责构建 + 自动部署（push to main 即上线）
- 无需服务器，零运维成本

---

## 技术栈选型

| 方案 | 复杂度 | 优点 | 缺点 |
|------|--------|------|------|
| 纯 HTML/CSS/JS | 低 | 零依赖，直接部署，加载极快 | 大型项目难维护 |
| Svelte | 中 | 编译产物极小，响应式好写 | 需 build step |
| React/Vue | 中高 | 生态丰富 | bundle 较大，对这个体量是 overkill |

**选定方案：纯 Vanilla JS + PWA**

- Sudoku 逻辑复杂度可控，不需要框架
- 零 bundle 大小，iPhone/iPad 加载秒开
- PWA 可"添加到主屏幕"，体验接近原生 App
- 部署极简：push 即上线，无 build 步骤

---

## 功能规划

### MVP（第一版）

- [ ] 9x9 数独棋盘（渲染 + 交互）
- [ ] 数独生成算法（回溯法，客户端生成）
- [ ] 难度选择（简单 / 中等 / 困难 → 挖空数量不同）
- [ ] 触控数字键盘（专为 iPhone/iPad 优化）
- [ ] 错误高亮（冲突格变红）
- [ ] 计时器
- [ ] 胜利检测

### 第二版

- [ ] 笔记模式（pencil marks）
- [ ] 撤销 / 重做
- [ ] 提示功能
- [ ] PWA（离线可玩 + 添加到主屏幕）
- [ ] 本地存储（保存进度）

---

## iPhone / iPad 适配要点

1. **禁止双击缩放** — `touch-action: manipulation`
2. **安全区域适配** — `env(safe-area-inset-*)` 处理刘海 / 底部横条
3. **虚拟键盘冲突** — 用自定义数字键盘，禁止系统键盘弹出（`inputmode="none"`）
4. **视口锁定** — `<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">`
5. **PWA manifest** — 支持"添加到主屏幕"，隐藏浏览器 UI

---

## 目录结构（规划）

```
sudoku/
├── index.html          # 入口页面
├── manifest.json       # PWA manifest
├── service-worker.js   # PWA 离线缓存
├── css/
│   └── style.css       # 样式（含移动端适配）
├── js/
│   ├── generator.js    # 数独生成算法
│   ├── solver.js       # 数独求解算法（用于生成和提示）
│   ├── game.js         # 游戏状态管理
│   └── ui.js           # DOM 渲染与交互
├── icons/              # PWA 图标（各尺寸）
└── .github/
    └── workflows/
        └── deploy.yml  # GitHub Actions 自动部署
```

---

## GitHub Actions 部署配置

### 纯静态方案（无 build 步骤）

```yaml
# .github/workflows/deploy.yml
name: Deploy to GitHub Pages

on:
  push:
    branches: [main]

permissions:
  contents: read
  pages: write
  id-token: write

jobs:
  deploy:
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - uses: actions/checkout@v4
      - uses: actions/configure-pages@v4
      - uses: actions/upload-pages-artifact@v3
        with:
          path: '.'
      - uses: actions/deploy-pages@v4
        id: deployment
```

---

## 数独生成算法思路

```
1. 生成完整合法的 9x9 数独解（回溯法填充）
2. 根据难度随机挖空：
   - 简单：挖去 35 个（剩 46 个已知数）
   - 中等：挖去 45 个（剩 36 个已知数）
   - 困难：挖去 55 个（剩 26 个已知数）
3. 挖空后用求解器验证唯一解
```

---

## 后续优化方向

- 主题切换（深色模式）
- 多语言支持
- 排行榜（LocalStorage 本地记录最佳成绩）
- 分享功能（生成当前局面链接）
