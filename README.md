# 练耳 · Ear Trainer

一个在浏览器里运行的视唱练耳小网站。纯前端，无需后端，练习记录保存在本地浏览器。

## 功能

- **音程听辨**：小二度到纯八度，支持上行 / 下行 / 和声音程，可自选练习范围
  - 答错会划掉选项并重播，答对显示具体音名
  - 统计总正确率、连对次数与每个音程的正确率
  - 键盘操作：`空格` 重听，`Enter` 下一题，数字键选择答案
- 规划中：和弦听辨、旋律听写、视唱（麦克风音高检测）

## 技术栈

- [Nuxt 4](https://nuxt.com)（SPA 模式，`ssr: false`）+ Vue 3 + TypeScript
- [Tailwind CSS 4](https://tailwindcss.com)
- [smplr](https://github.com/danigb/smplr) 加载钢琴采样（Splendid Grand Piano）；采样加载失败时回退到 Web Audio 合成音色

## 开发

需要 Node 22+ 与 pnpm。

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm generate   # 静态构建，输出到 .output/public
```

`.output/public` 可以直接部署到任意静态托管（Cloudflare Pages、Vercel、GitHub Pages 等）。

## License

[MIT](./LICENSE)
