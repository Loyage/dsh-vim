# dsh-vim

[English](README.md) · **中文**

DeepSeek Harness Web GUI 的 Vim 风格模态键盘导航插件。

<video src="docs/demo.mp4" controls loop muted title="dsh-vim 在 DeepSeek Harness Web GUI 中的演示"></video>

一段关于 DeepSeek Harness Web GUI 中模态导航和按键绑定设置页面的简短录屏。

- **核心** (`src/core`)：框架无关的 Vim 键盘引擎 —— 按键映射、路由、模态状态、光标/滚动/输入框操作。
- **适配器** (`src/adapter-deepseek-harness`)：轻量级 DeepSeek Harness 插件壳，将核心引擎接入 Cordis 服务和 `shell.overlay` 插槽。

## 状态

从 DeepSeek Harness `packages/client/ui-vim` 中提取（commit `528d5204`，包名 `@deepseek-ai/dsh-client-ui-vim`）。

## 兼容性

目标为 DeepSeek Harness **0.1.0-rc.7**（`@deepseek-ai/*` 在 `peerDependencies` 中固定为 rc.7）。Vim 引擎通过稳定的 `data-*` 属性（`[data-chat-flow]`、`[data-shell-overlay]` 等）读取渲染后的 Web Shell；这些属性**不是**公开 API —— 请将插件版本锁定到你的 Harness 版本，并在升级后重新验证（参见 [`docs/adapter.md`](docs/adapter.md)）。

## 默认按键映射

| 按键序列 | 功能 |
| --- | --- |
| `j` / `k` | 光标下移 / 上移 |
| `g g` / `G` | 跳到第一行 / 末行 |
| `h` / `l` | 折叠 / 展开工具行 |
| `Ctrl+d` / `Ctrl+u` | 向下翻半页 / 向上翻半页 |
| `z z` / `z t` / `z b` | 光标居中 / 置顶 / 置底滚动 |
| `y y` | 复制当前行 |
| `Ctrl+1` / `Ctrl+2` | 切换侧栏 / 详情 |
| `g s` / `g d` / `g c` | 切换侧栏 / 详情 / 跳转到会话 |
| `Ctrl+h` / `Ctrl+l` | 切换面板焦点（左 / 右；会话·对话·详情；到达边缘时停止）。在会话列表中 `j`/`k` 选择会话，`Enter` 打开 |
| `:` | 进入命令模式 |
| `Esc` | 返回普通模式（仅 Esc；`Ctrl+[` 故意未绑定） |
| `g ?` | 打开按键绑定设置页面（列表 + 自定义所有绑定） |

命令模式（`:`）：

| 命令 | 效果 |
| --- | --- |
| `side` | 切换侧栏 |
| `details` | 切换详情 |
| `theme <名称>` | 应用主题 |
| `vim on` / `vim off` | 启用 / 停用 Vim 键 |
| `help` / `h` | 显示按键帮助 |

## 按键绑定设置页面

![Vim 按键绑定设置页面](docs/plugin_setup.png)

在普通模式下按 `g ?` 打开设置面板的 **Vim 按键绑定**页面（也可以通过侧栏齿轮 → 设置导航打开）：列出当前模式下的所有绑定及其对应操作，支持重新绑定按键（多键组合如 `g g` 可以使用；按键停止约 0.9 秒后自动提交）、删除绑定，或一键恢复默认按键映射。所有更改会持久化到 `ui-vim.keymap` 设置段中，重启后依然有效，也可以在 `settings.yaml` 中手动编辑（参见 [`docs/adapter.md`](docs/adapter.md)）。页面显示时只有 `g ?` 和 `Esc` 生效；`Esc` 同时会取消正在录制的改绑操作。

## 安装 / 使用

本包发布了一个框架无关的核心包 `dsh-vim`。DeepSeek Harness 适配器以源码形式包含在 `src/adapter-deepseek-harness` 中；详见 [`docs/adapter.md`](docs/adapter.md) 了解如何在 DeepSeek Harness 安装中加载。

### 安装到 DeepSeek Harness

要在你的 DeepSeek Harness Web GUI 中启用 Vim 风格的键盘导航：

1. **将插件安装到你的配置文件：**

   ```bash
   dsh plugin --profile web add dsh-vim
   ```

   这会将 `dsh-vim` 添加为你的配置文件的依赖，并将其注册为 bundle 层。包中的 `cordis.patch.yml` 会注入宿主端设置注册、浏览器端引擎和不变量伴侣。

2. **验证层是否已激活：**

   ```bash
   dsh --profile web --dump-config | grep -A 5 ui-vim
   ```

3. **启动 Web GUI：**

   ```bash
   dsh --profile web
   ```

   在普通模式下按 `g ?` 打开按键绑定设置页面并自定义绑定。Vim 模式默认启用；可在命令模式中使用 `:vim off` 或 `:vim on` 切换。

### 配置

Vim 设置存储在 `settings.yaml` 的 `ui-vim` 段中：

```yaml
ui-vim:
  enabled: true
  indicator: true
  keymap:
    normal:
      x: copy-row
      j: ''  # 移除内置的 j 绑定
```

完整设置模式请参见 [`docs/adapter.md`](docs/adapter.md)。

### 从本地检出安装

如果你有本仓库的本地克隆：

```bash
dsh plugin --profile web add ./path/to/dsh-vim
```

这会使用 pnpm 的 `link:` 依赖，因此源码更改会在重新构建后（`pnpm build`）生效。

### 从 GitHub 安装

```bash
dsh plugin --profile web add github:Loyage/dsh-vim
```

注意：git 安装获取的是源码而非构建产物。包中包含 `prepare` 脚本，安装后会自动构建。

## 常见问题

| 症状 | 原因及解决方法 |
| --- | --- |
| `Ignored build scripts` 警告 | pnpm 10+ 默认阻止依赖构建脚本。在配置文件目录（`~/.dsh/profiles/web`）中运行 `pnpm approve-builds --all`。 |
| `minimum release age` / 版本发布不满 24 小时 | 新发布的版本受 pnpm 24 小时最低发布时间限制。等待 24 小时，或重新运行命令（pnpm 会自动填充 `minimumReleaseAgeExclude`）。 |
| "profile directory not found" | 先运行 `dsh web` 初始化 `~/.dsh/profiles/web`，然后再安装插件。 |
| 更新后按键没有变化 | 硬刷新浏览器（Cmd/Ctrl+Shift+R）。客户端更改会热重载，无需重启 DSH；只有宿主端更改（`src/adapter-deepseek-harness/index.ts`、`schema.ts`、`invariant.ts`）需要重启。 |
| 出现两个模式指示器 / 按键响应两次 | 重复挂载。移除 `~/.dsh/profiles/web/cordis.patch.yml` 中任何手动添加的 `dsh-vim` `- insert` 行；当聚合 bundle（如 `@linxin666/dsh-web-ui-all`）在其自己的 entry id 下挂载此包时，bundle patch 会自动退出——确保只有一个通道处于活动状态。 |
| 在输入框中按键没有响应 | 在插入模式下 Vim 键不会劫持输入。按 `Esc` 返回普通模式。 |
| DSH 升级后绑定失效 | 引擎依赖的 `data-*` 钩子**不是**公开 API。将 dsh-vim 锁定到你的 Harness 版本，并在升级后重新验证（[`docs/adapter.md`](docs/adapter.md) 列出了完整的选择器集合）。 |

## 已知限制

- `Ctrl+[` 故意**未**绑定为 `Esc` 的替代键（参见默认按键映射）。
- 引擎读取的 `data-*` 钩子**不是**公开 API —— 锁定 Harness 版本并在升级后重新验证（[`docs/adapter.md`](docs/adapter.md) 列出了完整的选择器集合）。
- 面板焦点导航在边缘处停止（会话·对话·详情），不会环绕；在会话列表中 `j`/`k` 选择会话，`Enter` 打开。
- 多键序列在 `SEQUENCE_TIMEOUT_MS`（900 毫秒）内解析；两次按键间隔超过该时间会被视为独立操作。
- `g ?` 导航到设置页面是通过 Shell 的无障碍钩子实现的尽力而为的方式；也可以从设置面板导航打开。

## 平台支持

- **宿主**：DeepSeek Harness **0.1.0-rc.7** Web 配置文件（`--profile web`），Node.js ≥ 20。
- **浏览器**：任何现代主流浏览器（Chrome / Edge / Firefox / Safari）—— 客户端在 Shell 内运行，不依赖浏览器特定代码。
- **操作系统**：无原生依赖，无 node-pty 风格的编译产物；在 Windows / Linux / macOS 上表现一致。
- **其他客户端**：仅支持 Web GUI；终端客户端不在范围内。

## 开发

```bash
pnpm install
pnpm test
pnpm build
```

## 许可证

[MIT](LICENSE)。包含源自 DeepSeek Harness 项目（`packages/client/ui-vim`，MIT，Copyright (c) 2026 DeepSeek）的代码。

仓库地址：https://github.com/Loyage/dsh-vim
