# quiz-hub Python 后端

FastAPI + SQLite 后端，承接原前端 localStorage 的四块数据：账号登录、图片验证码、答题进度、交流区。

## 启动

```bash
# 首次安装依赖
server/.venv/Scripts/python.exe -m pip install -r server/requirements.txt

# 启动（在项目根目录执行）
server/.venv/Scripts/python.exe -m uvicorn server.app:app --host 0.0.0.0 --port 27342
```

前端 dev server（27341）已配置 `/api` 代理到 27342，无需改前端地址。
数据库文件在 `server/data/quizhub.db`，首次启动自动建表并写入交流区种子数据。

## API 清单

| 分组 | 方法 | 路径 | 说明 |
|------|------|------|------|
| 认证 | POST | `/api/auth/register` | 注册并直接建立会话 |
| 认证 | POST | `/api/auth/verify-password` | 第一步校验密码（不建会话） |
| 认证 | POST | `/api/auth/third-party` | 微信/QQ 模拟授权 |
| 认证 | POST | `/api/auth/finish-login` | 服务端校验验证码后建立会话 |
| 认证 | POST | `/api/auth/change-password` | 改密（含验证码校验） |
| 认证 | GET | `/api/auth/me` | 校验会话、返回当前用户 |
| 认证 | POST | `/api/auth/logout` | 销毁会话 |
| 验证码 | GET | `/api/captcha` | 服务端出图，明文只存服务端 |
| 进度 | GET | `/api/progress` | 拉取答题/错题/每日统计/设置 |
| 进度 | POST | `/api/progress/attempt` | 记录一次答题 |
| 进度 | DELETE | `/api/progress/wrong/{id}` | 移出一道错题 |
| 进度 | DELETE | `/api/progress/wrong` | 清空错题本 |
| 进度 | PUT | `/api/progress/settings` | 保存音量/循环 |
| 交流区 | GET | `/api/community/posts` | 全部帖子 |
| 交流区 | POST | `/api/community/posts` | 发帖 |
| 交流区 | POST | `/api/community/posts/{id}/like` | 点赞/取消 |
| 交流区 | POST | `/api/community/posts/{id}/replies` | 回复 |
| 交流区 | DELETE | `/api/community/posts/{id}` | 删除自己的帖子 |
| 健康 | GET | `/api/health` | 探活 |

除 `register` / `verify-password` / `third-party` / `finish-login` / `change-password` / `captcha` / `health` 外，其余接口需在 Header 带 `Authorization: Bearer <token>`。

## 安全实现

- 密码：`pbkdf2_hmac` + 每用户随机盐 + `hmac.compare_digest` 校验
- 会话：32 字节随机 token，8 小时过期，存 SQLite
- 验证码：Pillow 出图，明文只写服务端数据库并校验后即删，不返回给浏览器
- 所有 SQL 均参数化查询
