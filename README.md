# 练耳 · Ear Trainer

视唱练耳练习网站。

## 功能

- **音程听辨**：小二度到纯八度，上行、下行与和声音程，预设与自选范围
- **和弦听辨**：三和弦与七和弦，可选转位与分解演奏；在十二半音圆环上拼出和弦作答
- **旋律听写**：大小调、可调音域与节奏，限定播放次数；在钢琴卷帘上画出音高与时值，对照五线谱
- **视唱**：预备拍后按节拍唱完整条旋律，逐音按音分偏差评分，可调速度与容差
- **MIDI 键盘**：Web MIDI 输入，可选用网页钢琴发声
- **统计**：各模块正确率、连对、每日目标、连续天数与年度热力图
- **快捷键**：`空格` 重听，`Enter` 下一题，数字键选择答案

## 技术栈

- [Nuxt 4](https://nuxt.com)（SPA 模式）+ Vue 3 + TypeScript
- [Tailwind CSS 4](https://tailwindcss.com)
- [smplr](https://github.com/danigb/smplr)：钢琴采样，加载完成前使用 Web Audio 合成音色
- [abcjs](https://www.abcjs.net)：五线谱渲染
- [pitchy](https://github.com/ianprime0509/pitchy)：音高检测
- [Lucide](https://lucide.dev)：图标

## 开发

需要 Node 22+ 与 pnpm。

```bash
pnpm install
pnpm dev        # http://localhost:3000
pnpm generate   # 静态构建，输出到 .output/public
```

`.output/public` 可部署到任意静态托管（Cloudflare Pages、Vercel、GitHub Pages 等）。

## License

[MIT](./LICENSE)
