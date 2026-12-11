# 微信 / QQ 真实登录接入说明

## 当前状态：未开放

代码已实现完整的 OAuth 流程，但**微信登录与 QQ 登录目前统一设置为「未开放」**：登录页两个入口禁用并标注「（未开放）」，页面文案也改成了「目前仅开放账号登录」。

开放与否由后端总开关 `OAUTH_ENABLED` 决定（默认关）。未开放时：

- `/api/auth/oauth/status` 返回 `enabled:false`，三个形态的 `enabled` 也都是 `false`；
- 授权接口 `/api/auth/oauth/authorize` 与回调接口一律拒绝，无法绕过前端直接调用；
- 不再回落原来的模拟授权（`wechat-demo` / `qq-demo`），第三方入口点不动。

要开放时：配好平台凭证 → 设置 `OAUTH_ENABLED=1` → 重启后端，入口自动变为真实授权，无需改代码。

已实现的三种形态：

| 形态 | 场景 | 需要的平台账号 |
|---|---|---|
| `wechat-qr` 微信扫码 | PC 网页显示二维码，手机微信扫一扫确认 | 微信开放平台「网站应用」 |
| `wechat-mp` 微信内授权 | 用户在微信内置浏览器打开本页 | 已认证的微信公众号（服务号） |
| `qq` QQ 授权 | 跳转 QQ 互联授权页 | QQ 互联「网站应用」 |

扫码与公众号若配的是同一主体的微信账号（unionid 相同），会自动归并为同一个本站账号。

## 第一步：申请平台凭证

### 微信开放平台（网站扫码）
1. 打开 https://open.weixin.qq.com ，注册开发者账号并完成主体认证（企业需营业执照，个人也可但权限受限）。
2. 控制台 → 应用管理 → 创建应用 → **网站应用**。
3. 填写应用信息，其中 **授权回调域名** 填你的站点域名（不带 http://、不带端口、不带路径，如 `study.example.com`）。
4. 提交审核（1–7 个工作日）。审核通过后拿到 `AppID` 和 `AppSecret`。

> ⚠️ 回调域名必须是**已备案域名**，且微信只认备案主体与该应用主体一致的域名。纯 IP、localhost 都不通过。

### 微信公众号（微信内授权）
1. 准备一个**已认证的服务号**（订阅号无网页授权接口）。
2. 公众号后台 → 设置与开发 → 公众号设置 → 功能设置 → **网页授权域名**，填站点域名，并按提示上传校验文件到网站根目录验证所有权。
3. 开发 → 基本配置，拿到 `AppID` 和 `AppSecret`。

### QQ 互联（网站应用）
1. 打开 https://connect.qq.com ，用 QQ 号登录并完成开发者认证。
2. 创建应用 → **网站应用**，填写站点信息、**回调地址**（可带完整路径，如 `https://study.example.com/api/auth/oauth/callback/qq`）。
3. 审核通过后拿到 `AppID`（client_id）和 `AppKey`（client_secret）。

## 第二步：配置环境变量

在后端进程的环境里设置（生产用 systemd 的 `Environment=` 或 `/etc/default` 文件；本地开发用 shell 导出）：

```bash
# 总开关：默认关闭＝未开放；确认凭证与回调域名都就绪后再打开
export OAUTH_ENABLED="1"

# 微信开放平台网站扫码
export WECHAT_OPEN_APPID="wx...."
export WECHAT_OPEN_SECRET="...."

# 微信公众号网页授权
export WECHAT_MP_APPID="wx...."
export WECHAT_MP_SECRET="...."

# QQ 互联
export QQ_APPID="...."
export QQ_APPKEY="...."

# 对外回调根地址（不带尾斜杠），微信/QQ 回调与授权跳转都用它拼接
export OAUTH_REDIRECT_BASE="https://study.example.com"

# 回调后带回票据的前端地址（一般与上面同源，可省略；仅当前后端分离部署时才需显式设置）
export OAUTH_FRONTEND_BASE="https://study.example.com"
```

总开关打开后，只有「凭证齐备」的那组会变成真实授权入口；没配凭证的那组仍显示「（暂未开放）」。

### systemd 部署示例

编辑 `/etc/systemd/system/quizhub.service`，在 `[Service]` 段加入：

```ini
Environment=OAUTH_ENABLED=1
Environment=WECHAT_OPEN_APPID=wx....
Environment=WECHAT_OPEN_SECRET=....
Environment=QQ_APPID=....
Environment=QQ_APPKEY=....
Environment=OAUTH_REDIRECT_BASE=https://study.example.com
```

然后 `systemctl daemon-reload && systemctl restart quizhub`。

> 安全提醒：Secret 不要写进前端代码或 Git 仓库，只放在服务器环境变量里。

## 第三步：登记的回调地址

三个平台要分别登记的回调地址（由 `OAUTH_REDIRECT_BASE` 拼出）：

```
{OAUTH_REDIRECT_BASE}/api/auth/oauth/callback/wechat-qr
{OAUTH_REDIRECT_BASE}/api/auth/oauth/callback/wechat-mp
{OAUTH_REDIRECT_BASE}/api/auth/oauth/callback/qq
```

注意各平台对"回调域名"的填写格式不同：
- **微信**：只填域名（`study.example.com`），不带协议/端口/路径。
- **QQ**：填完整回调地址（含上面整条路径）。

## 完整登录流程

```
用户点「微信扫码登录」
  → 后端 /api/auth/oauth/authorize?mode=wechat-qr 生成 state + 授权地址
  → 浏览器跳转到微信授权页（扫码 / 微信内确认）
  → 用户确认后，微信回调 /api/auth/oauth/callback/wechat-qr?code=...&state=...
  → 后端校验 state，用 code 换 openid，绑定/创建本地账号，生成短期 ticket
  → 跳回前端 /login?oauth=ticket&ticket=...
  → 前端用 ticket 换 userId，进入原有的「图片验证码」关卡
  → 验证码通过后 finish-login 建立会话，登录完成
```

也就是说，**第三方授权之后仍要过一道本站图片验证码**，和账号密码登录的行为一致。

## 未开放时的行为（当前）

- `/api/auth/oauth/status` 返回 `enabled:false`，三个形态均为 `configured:false / enabled:false`；
- 登录页「微信登录」「QQ 登录」两个 Tab 禁用并标注「（未开放）」，页面文案说明目前仅开放账号登录；
- 即使直接命中第三方登录面板，按钮也是禁用态，且不再回落模拟授权；
- 后端 `authorize` 返回「该登录方式暂未开放」，`callback` 302 跳回登录页并带 `oauth=error&oauthMsg=该登录方式暂未开放`；
- 开放步骤：配置凭证 + `OAUTH_ENABLED=1` + 重启后端，刷新登录页即生效，无需改代码。

## 与备案 / HTTPS 的关系

微信开放平台网站应用、公众号网页授权、QQ 互联都要求**已备案域名**，回调地址也普遍要求 HTTPS。这与网站本身要绑域名、开 80/443 是同一批前提——所以真实第三方登录要等域名和备案就绪后才能联调。详见 `部署说明.md`。
