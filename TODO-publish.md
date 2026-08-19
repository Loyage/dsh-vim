# dsh-vim 发布前 TODO

对照已发布插件 [DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar)
与上游 monorepo 规范（`packages/client/*`）梳理。完成项打勾。

## 🔴 P0 — 发布阻塞（不修无法发布 / 装不上）

- [x] **1. 包名 `@Loyage/dsh-vim` 带大写 scope，npm 拒绝发布**
  → 改为无 scope 的 `dsh-vim`（与参考插件 `dsh-better-sidebar` 同模式；npm 上
  `dsh-vim` 与 `@loyage/dsh-vim` 均未被占用）。同步改名：
  `package.json` / `cordis.patch.yml` / `tsdown.config.ts`（PLUGIN_ID）/
  `src/adapter-deepseek-harness/invariant.ts`（PACKAGE_NAME）/ `src/host.ts` /
  `README.md` / `docs/adapter.md` / `AGENTS.md`（dsh-vim 与根）/
  `~/.dsh/profiles/web`（依赖 + bundles 条目）
- [x] **2. `cordis.patch.yml` 不在 `files` 里 → 不在 tarball 中**
  （`npm pack --dry-run` 实测 34 个文件无此文件；`dsh.bundle.patch` 指向它，
  发布后 `dsh plugin add` 挂载必挂）→ `files` 补 `"cordis.patch.yml"`
- [x] **3. `./invariant` 导出悬空**
  exports 指向 `lib/adapter-deepseek-harness/invariant.{js,d.ts}`，但 tsdown
  entry 列表没构建它 → tsdown 补 `src/adapter-deepseek-harness/invariant.ts` entry
- [x] **4. README 声称有 `prepare` 脚本，实际没有**
  （影响 `github:Loyage/dsh-vim` 安装路径）→ 补 `"prepare": "tsdown"`；
  顺带补 `"prepublishOnly": "pnpm build"` 保证发布前 lib/ 新鲜

## 🟡 P1 — 规范化（发布前后建议）

- [x] **5. `dsh.client.inject` 短服务名 → 完整包名**
  `["slots","layout",...]` → 实际 client 导入的完整包名列表
  （`@deepseek-ai/dsh-client-runtime` 等 7 个，与 tsdown `HOST_PACKAGES` 对齐）
- [x] **6. peerDependencies 补全运行时 `@deepseek-ai/*`**
  13 个 peer：cordis / 7 个 dsh-client-* / invariants / settings / schemastery /
  react / react-dom。注意：声明 peer 后 tsdown 自动 externalize 这些依赖
  （node 侧共享 chunk 92.8kB → 1.5kB），已用最小 cordis App 验证 apply/
  invariant/import 全部正常
- [x] **7. 补 `engines`（`node >= 20`）与 `keywords`**（9 个关键词）
- [x] **8. README 声明兼容的 DSH 版本**
  「Compatibility」小节：目标 DSH 0.1.0-rc.7，data-* hooks 非公开 API 提示
- [x] **9. CI 补 `pnpm typecheck:adapter`**
  顺序改为 typecheck → typecheck:adapter → build → test（build 提前供守卫用）
- [x] **10. 发布一致性守卫测试**
  `tests/publish-guard.spec.ts`（4 条）：包名小写 / exports 各目标文件存在 /
  `cordis.patch.yml` 在 files 且存在 / files 条目存在 + invariant 产物存在。
  devDeps 补 `@types/node`（守卫用 node:fs）
- [x] **11. `prepublishOnly`**（随 P0-4 一并加：`"prepublishOnly": "pnpm build"`，发布前自动重建 lib/）

## 📋 P2 — 内容补全 / 收尾

- [ ] **12. README 加截图 / 演示 GIF**（参考插件开头即大图）
- [ ] **13. git push（main 领先 origin 6 提交）+ 打 `v0.1.0` tag + GitHub release + CHANGELOG.md**
- [ ] **14. README 加 FAQ**（pnpm build-script 审批、24h minimum release age、
  硬刷新、双挂载等）
- [ ] **15. README 加「已知限制 / 平台支持」章节**
  （DOM data-* hooks 非公开 API、需钉 harness 版本等提示上浮到 README）
- [ ] **16. README_EN.md 双语版**（可选）
- [x] **17. docs/adapter.md `$import` 子路径不存在**
  `@Loyage/dsh-vim/adapter-deepseek-harness` 在发布的 exports 里无法解析 →
  改为 `dsh-vim/src/adapter-deepseek-harness`（`./src/*` 导出），随 P0-1 改名一并修
- [ ] **18. 文件权限规范化**
  `package.json` / `README.md` / `LICENSE` / `tsconfig*.json` 等为 `0600`
  （git 只记录可执行位，此为本地观感问题，可选 `chmod 644`）
- [x] **19. `react` peer 范围与 `react-dom` 声明**
  `react-dom` 已声明为 optional peer（`>=18.2.0`）；`react` 保留 `>=18.2.0`
  （有意比参考插件的 `^18.2.0` 宽松 — client bundle 用宿主 React，兼容 18/19）
