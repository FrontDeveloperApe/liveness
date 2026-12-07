# liveness-guard

抗 AI 换脸 / 图生视频欺骗的 **人脸活体核验算法包**：

- **浏览器 SDK**（`liveness-guard/client`）：随机屏幕闪光挑战 + 摄像头 ROI 采色 + 虚拟摄像头启发式 + 证据签名
- **Node 校验端**（`liveness-guard/server`）：一次性 challenge、防重放、验签、综合风险分 → `pass | review | reject`

> 动作活体（摇头/张嘴/眨眼）已被图生视频打穿。本库把核心证据改成：**不可预测的光学挑战响应 + 设备链路可信度 + 可插拔深伪分**。

## 与传统活体验证的区分

> **摇头眨眼，挡不住 AI。**  
> 图生视频已能「完美演绎」传统动作活体；你的风控若还在问「会不会动」，攻击者用一张静照就能过关。  
> **liveness-guard 换的是提问方式**：不问「像不像活人」，而问「此刻这道不可预测的光学题，真人摄像头链路答没答上」。

| 维度 | 传统动作活体 | liveness-guard（光学挑战） |
|------|-------------|---------------------------|
| 挑战内容 | 摇头、点头、张嘴、眨眼等固定动作指令 | 服务端下发的**一次性随机屏幕闪光序列** |
| 证据本质 | 「用户能否做出某动作」 | 「脸部 ROI 颜色是否与闪光时序实时相关」 |
| 可预测性 | 指令集合有限，易被预生成视频覆盖 | 闪光颜色/节奏由服务端随机签发，攻击者无法提前渲染匹配响应 |
| 对抗图生视频 | 弱：静态照片 → AI 视频即可完成动作 | 强：预渲染画面缺乏对未知闪光的光学反射响应 |
| 对抗重放 | 弱：同一段成功录像可反复提交 | 强：challenge 一次性消费 + 证据 HMAC 防篡改 |
| 设备链路 | 通常不区分真摄像头 / 虚拟摄像头 | 内置虚拟摄像头 / 注入设备启发式（`device_trust`） |
| 深伪检测 | 一般依赖单独模型或无 | 可插拔 `deepfakeScorer`，权重可回流到光学/设备因子 |
| 输出 | 多为二元通过/失败 | `pass` / `review` / `reject` + 分因子风险分，便于业务风控 |

### 为什么换赛道（给业务方）

- **传统活体在「演戏」**：指令公开、动作可预演，AI 视频刚好擅长演戏。  
- **我们在「当场出题」**：每次 challenge 随机、一次性，预渲染素材答不上实时光学响应。  
- **不只判真假，还给风控把手**：三档决策 + 分因子分数，该放行、该人工、该拦截一目了然。  
- **半小时级接入，不必推倒重来**：浏览器 SDK + Node 校验，叠在现有人脸识别之上即可上线。

**电梯演讲**：动作活体验的是「演得像不像」；liveness-guard 验的是「当下这道光，真机有没有同步亮」。前者已被图生视频打穿，后者把活体证据拉回**不可预测的实时物理响应**。

适用边界：本库**不替代**人脸比对与业务身份核验，建议作为活体层叠加在现有人脸识别之上；高风险场景仍建议加第二因子。

## 前端 / 手机端怎么体现

本库是 **浏览器 SDK（H5 / WebView）**，手机端走移动浏览器或 App 内嵌 WebView，**不是**原生 iOS/Android 控件。用户侧体感大致如下：

1. **授权摄像头** — 调用 `getUserMedia`，前置摄像头取景（可复用你页面上已有的 `<video>`）。
2. **全屏色块闪光** — 屏幕瞬间铺满红 / 绿 / 蓝 / 白 / 黑等随机色，按服务端下发的节奏切换约数秒（默认约 6 步）。这就是「光学挑战」本身。
3. **可选引导点** — 屏幕上可能闪现小黄点（`targets`），引导视线/轻微配合；只是弱信号，核心仍是闪光反射。
4. **后台同步采色** — 闪光期间 SDK 持续从画面人脸 ROI（默认中心区域）采样 RGB 时序，用户几乎无感。
5. **结束即提交** — 闪光结束，overlay 拆除，证据签名后回传服务端，业务按 `pass | review | reject` 决定下一步。

**和传统动作活体的体感差**：用户不用「请眨眼 / 请张嘴 / 请摇头」；主要是屏幕亮几下色，人脸对着摄像头即可。手机请尽量提高屏幕亮度、避免强逆光，否则脸部反射偏弱会影响 `flash_correlation`。

接入时可把闪光层挂到指定容器：`runLiveness(challenge, { overlayParent, video, roi })`。

## 安装

```bash
npm install liveness-guard
```

## 快速接入

### 1) 服务端下发挑战

```ts
import { LivenessServer } from "liveness-guard/server";

const server = new LivenessServer({
  secret: process.env.LIVENESS_SECRET!, // >= 16 chars
});

const challenge = await server.issueChallenge({ steps: 6, ttlMs: 90_000 });
// 把 challenge JSON 发给浏览器；服务端务必持久化本次 challenge
```

### 2) 浏览器执行活体

```ts
import { runLiveness } from "liveness-guard/client";

const evidence = await runLiveness(challenge);
// POST evidence 回服务端
```

### 3) 服务端校验

```ts
const result = await server.verify(challenge, evidence, {
  // 可选：挂你自己的深伪模型，返回 0..1（1=更像伪造）
  deepfakeScorer: async () => 0.1,
});

// result.decision: "pass" | "review" | "reject"
// result.trustScore, result.factors, result.reasons
```

## 算法要点

| 因子 | 权重（默认） | 说明 |
|------|-------------|------|
| `flash_correlation` | 0.50 | 脸部 ROI 颜色时序 vs 随机闪光序列的 Pearson 相关 |
| `device_trust` | 0.25 | 虚拟摄像头 / 注入设备启发式 |
| `deepfake_trust` | 0.15 | 可选外部模型；未提供时权重回流到 flash/device |
| `timing_alignment` | 0.10 | 采集时长与挑战时长是否匹配 |

硬拒绝条件（示例）：

- 挑战过期 / token 无效 / 证据被篡改 / challenge 重放
- 明显虚拟摄像头
- 光学响应接近 0（典型预渲染 AI 视频）

## 包导出

```ts
import { LivenessServer, scoreFlashCorrelation } from "liveness-guard";
import { runLiveness } from "liveness-guard/client";
import { LivenessServer as Server } from "liveness-guard/server";
```

## 本地开发

```bash
npm install
npm test
npm run build
node examples/server-minimal.mjs
```

## 发布

```bash
# 1) 建 git 仓库并推送
git init
git add .
git commit -m "feat: initial liveness-guard release"
git remote add origin <your-repo-url>
git push -u origin main

# 2) 发布 npm（需先 npm login）
npm publish --access public
```

把 `package.json` 里的 `repository.url` 改成你的真实仓库地址。

## 安全建议

1. `secret` 只放服务端，定期轮换  
2. challenge 必须服务端持久化并一次性消费  
3. 生产环境建议再加：人脸比对、业务风控、高风险场景第二因子  
4. `deepfakeScorer` 请接可持续更新的模型服务，不要写死阈值  

## License

MIT
