# wxBroadcastMessage 控制台

机构异常车辆清单定向微信群发系统的 Web 控制台：配置（账号、机构、群台账、群 × 机构、负责人、文字模板、设备、界面适配档、节奏）、批次与活动、实时监看、微信实时镜像、告警与审计。

后端在 `../wxBroadcastMessage/server`，接口约定见 `../wxBroadcastMessage/docs/glm-implementation-plan.md` 第 7、14 节。

```bash
npm install
npm run dev
```

开发时 `/api`、`/agent`、`/ws` 代理到 `VITE_BACKEND_URL`（默认 `http://localhost:8080`）。
