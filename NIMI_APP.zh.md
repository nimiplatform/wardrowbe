# Wardrowbe — 原生自托管衣橱伴侣

直接连接你自托管的 **Wardrowbe** FastAPI 服务器（`/api/v1/*`），实时浏览衣橱单品、品类、搭配造型与穿着统计，显式确认记录真实穿着/洗涤与新建搭配造型，并按需调用 **AI 穿搭规划助手**。

## 当前支持能力

- **Wardrowbe REST API v1 安全连接**：输入自托管服务器地址与 Bearer 访问令牌（若服务端开启 `DEV_MODE`，也可通过 `/api/v1/auth/sync` 换取令牌）。Electron 主进程代理通过 `GET /api/v1/auth/session` 验证身份，并仅向白名单源注入 `Authorization: Bearer`。
- **浏览真实单品、品类、造型与统计**：实时查询 `/api/v1/items`、`/api/v1/items/types`、`/api/v1/outfits`、`/api/v1/analytics` 与 `/api/v1/weather/current`，启动默认未连接，绝不生成虚假示例衣物。
- **真实服务端穿着、洗涤与造型记录**：通过主进程代理强制的显式用户确认，写入单品穿着（`/wear`）、洗涤（`/wash`）、今日穿着造型（`/wear-today`）及新建 Studio 造型（`/outfits/studio`）。
- **按需 AI 穿搭规划助手**：调用 Nimi `stylist` 槽位结合实时衣橱单品、天气与统计生成穿搭与胶囊清单建议，严格仅提供建议，不自动修改服务端数据。

## 轻量化伴侣范围与完整服务端区别

- 本应用是**原生桌面 REST API v1 伴侣**，不包含内置的 PostgreSQL、Redis、arq 队列或 `rembg` 抠图服务端。衣物照片上传抠图、自动视觉打标、OIDC/ForwardAuth 管理等能力仍由你的 Wardrowbe 服务器提供。

## 凭据与隐私保护

- Bearer 令牌通过 Electron `safeStorage` 加密存储（`wardrowbe-companion/connection.json`，原子 `0600` 写入），从不明文落盘。
- 在断开连接、退出 Nimi、撤销授权（`snapshot.revoked`）或切换账号（`view.viewKey` 变更）时，立即中止请求与 AI 流并清除活跃凭据与内存数据。

## 限制与帮助

- 伴侣代理默认阻止破坏性 `DELETE` 操作，请在 Wardrowbe Web 端执行永久删除。
- 基于 [Anyesh/wardrowbe](https://github.com/Anyesh/wardrowbe)（MIT 许可）适配。反馈请前往 [nimiplatform/wardrowbe](https://github.com/nimiplatform/wardrowbe/issues)。
