# Self-hosted deployment

Doodlebook 除 Cloudflare Workers 外，也提供通用的 Node.js 生产运行时，以及 Vercel、Netlify +
MongoDB Atlas 的托管方案。它们使用同一份 `worker/src/index.ts` 请求处理代码：自托管用
SQLite 持久化 D1 数据、文件系统持久化 R2 对象，适合部署在自己的 VPS、裸金属服务器或支持
持久卷的 Docker 平台；Vercel / Netlify 方案把同样两张表换成 MongoDB Atlas 文档 + GridFS
（见 [DEPLOYMENT.md](./DEPLOYMENT.md)）。

> **国内云主机用户（阿里云 ECS / 腾讯云 CVM）请直接看
> [云主机部署指南（阿里云/腾讯云）](../deploy/cloud-vps.md)**：安全组放行、Docker 国内镜像加速、
> `.env.production` 配置文件逐行讲解、常见坑排查表都在那份文档里。

## 部署方式

| 方式               | 适用场景                             | 持久化位置               |
| ------------------ | ------------------------------------ | ------------------------ |
| Docker Compose     | 推荐；VPS、NAS、支持 Docker 的云主机 | 命名卷 `doodlebook-data` |
| Node.js + systemd  | 已有 Node 24 运行环境，不使用容器    | `DATA_DIR` 目录          |
| Cloudflare Workers | 无服务器、最低运维成本               | Cloudflare D1 + R2       |
| Vercel Functions   | 免运维、自动扩展                     | MongoDB Atlas + GridFS   |
| Netlify Functions  | 不用 Cloudflare 账号、免运维         | MongoDB Atlas + GridFS   |

与 Cloudflare、Vercel、Netlify 和本地开发相互隔离：

- 本地开发：`.wrangler/dev/`
- Docker 生产：命名卷 `doodlebook-data` 挂载到容器 `/data`
- Cloudflare 生产：远程 D1/R2
- Vercel 生产：MongoDB Atlas 库（`MONGO_DB`，默认 `doodlebook`）
- Netlify 生产：MongoDB Atlas 库（`MONGO_DB`，默认 `doodlebook`）

几套数据不会自动同步。

## 环境变量

复制模板并修改：

```bash
cp .env.server.example .env.production
```

必填项：

| 变量                   | 说明                                           |
| ---------------------- | ---------------------------------------------- |
| `PUBLIC_APP_URL`       | 对外 HTTPS 地址，如 `https://draw.example.com` |
| `ADMIN_USERNAME`       | 管理员用户名                                   |
| `ADMIN_PASSWORD`       | 强管理员密码，不能使用本地默认的 `admin`       |
| `EMAIL_ENCRYPTION_KEY` | 邮箱加密密钥；建议 `openssl rand -base64 32`   |

常用可选项：

| 变量                                          | 说明                                          |
| --------------------------------------------- | --------------------------------------------- |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | 启用 Turnstile 时填写                         |
| `EMBED_ALLOWED_ORIGINS`                       | 初始嵌入来源白名单；启动后可在后台继续修改    |
| `PUBLIC_API_ALLOWED_ORIGINS`                  | 允许跨域读取公开 API 的来源                   |
| `STATS_UTC_OFFSET_MINUTES`                    | 统计日期时区，中国时区使用 `480`              |
| `PUBLIC_SUBMISSION_RATE_LIMIT`                | 每 IP 每 10 分钟投稿请求上限，默认 `20`       |
| `PUBLIC_LIKE_RATE_LIMIT`                      | 每 IP 每 10 分钟点赞请求上限，默认 `120`      |
| `TRUST_PROXY`                                 | 仅在可信反向代理之后设为 `true`               |
| `DATA_DIR`                                    | SQLite 与 R2 文件根目录，容器内固定为 `/data` |
| `HOST` / `PORT`                               | 监听地址和端口，容器内为 `0.0.0.0:8787`       |

生产环境不要提交 `.env.production` 或任意 SQLite 文件。

### 生成管理员密码与邮箱加密密钥

两个密钥用途不同，应分别生成并保存在密码管理器中：

```bash
openssl rand -base64 24   # 用作 ADMIN_PASSWORD
openssl rand -base64 32   # 用作 EMAIL_ENCRYPTION_KEY
```

- `ADMIN_PASSWORD`：只用于管理员登录，可以随时更换。
- `EMAIL_ENCRYPTION_KEY`：用于加密投稿邮箱。首次开始接收作品前就应设置，之后不要在
  不备份的情况下随意更换；更换后，旧邮箱密文需要使用旧密钥才能解密。
- 后台修改管理员密码不会影响邮箱加密密钥，两者不要混用。
- `.env.production` 含敏感信息，建议执行 `chmod 600 .env.production`。

## Docker Compose

### 1. 准备环境变量

要求 Docker Engine 和 Docker Compose v2：

```bash
cp .env.server.example .env.production
chmod 600 .env.production
# 编辑 .env.production，至少填写：
# PUBLIC_APP_URL
# ADMIN_USERNAME
# ADMIN_PASSWORD
# EMAIL_ENCRYPTION_KEY
```

检查必填值均已替换，不能保留 `replace-with-a-strong-password` 等示例值。

### 2. 构建并启动

```bash
docker compose up -d --build
```

Compose 默认只将端口发布到本机 `127.0.0.1:8787`，由同一台主机上的反向代理提供 HTTPS。

检查状态：

```bash
docker compose ps
docker compose logs -f doodlebook
curl -s http://127.0.0.1:8787/api/health
```

数据保存在命名卷 `doodlebook-data`：

- `/data/doodlebook.sqlite`
- `/data/r2/`

完成 HTTPS 反向代理后，使用 `.env.production` 中的用户名和密码访问
`https://你的域名/admin/login`。生产环境会话 Cookie 带有 `Secure`，应通过 HTTPS
登录。

### 3. 配置 HTTPS 反向代理

Caddy 示例：

```caddyfile
draw.example.com {
  reverse_proxy 127.0.0.1:8787
}
```

Nginx 需要传递以下请求头，并允许最多 `64m` 的备份导入请求：

```nginx
location / {
  proxy_pass http://127.0.0.1:8787;
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-Proto $scheme;
  proxy_set_header X-Forwarded-Host $host;
  proxy_set_header X-Forwarded-For $remote_addr;
  proxy_set_header CF-Connecting-IP "";
  client_max_body_size 64m;
}
```

`PUBLIC_APP_URL` 必须与实际对外 HTTPS 域名一致。
`TRUST_PROXY=true` 只应在代理会覆盖 `Host`、`X-Forwarded-Proto` 和
`X-Forwarded-Host` 时启用；Node 适配器会清除客户端伪造的 `CF-Connecting-IP`，并使用
最右侧 `X-Forwarded-For` 地址。直接暴露端口时应设 `TRUST_PROXY=false`。

### 4. 开启 Turnstile（可选）

如需启用 Turnstile：

1. 在 Cloudflare Turnstile 创建站点，并填写实际域名。
2. 把 Site Key 和 Secret 写入 `.env.production` 的 `TURNSTILE_SITE_KEY`、
   `TURNSTILE_SECRET_KEY`。
3. 执行 `docker compose up -d --force-recreate`。
4. 登录后台，在“系统设置”中启用 Turnstile。

### 5. 更新版本

更新前先备份，再重新构建；容器启动时会初始化或复用 `/data` 中的数据库与文件，并自动
执行尚未应用的 SQLite migrations：

```bash
git pull
docker compose up -d --build
docker compose logs --tail=100 doodlebook
```

### 6. 修改管理员用户名或密码

编辑 `.env.production`：

```dotenv
ADMIN_USERNAME=new-admin
ADMIN_PASSWORD=新的随机强密码
```

重新创建容器：

```bash
docker compose up -d --force-recreate
```

修改密码不会修改 `EMAIL_ENCRYPTION_KEY`。已有管理员会话最长有效 7 天，如需让所有旧会话
立即失效：

```bash
docker compose exec doodlebook node --input-type=module -e \
  "import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync('/data/doodlebook.sqlite'); db.exec('DELETE FROM admin_sessions'); db.close();"
```

### 7. 备份数据卷

管理后台可以导出完整 JSON 备份。若需要备份整个卷，请在停机后执行：

```bash
docker compose stop doodlebook
mkdir -p backups
docker run --rm \
  -v doodlebook-data:/data:ro \
  -v "$PWD/backups:/backup" \
  alpine:3.21 \
  tar czf "/backup/doodlebook-data-$(date +%Y%m%d-%H%M%S).tar.gz" -C /data .
docker compose start doodlebook
```

SQLite 数据库、WAL 文件以及 R2 图片会作为一个一致快照保存。

## Node.js + systemd

不使用 Docker 时，可在服务器安装 Node.js 24 和 pnpm 11，然后准备只读代码目录与独立数据
目录：

```bash
sudo useradd --system --home /var/lib/doodlebook --shell /usr/sbin/nologin doodlebook
sudo mkdir -p /opt/doodlebook /var/lib/doodlebook
sudo chown -R doodlebook:doodlebook /opt/doodlebook /var/lib/doodlebook

# 将仓库代码放到 /opt/doodlebook 后：
cd /opt/doodlebook
sudo -u doodlebook pnpm install --frozen-lockfile
sudo -u doodlebook pnpm build
sudo install -o root -g root -m 600 .env.server.example /etc/doodlebook.env
```

编辑 `/etc/doodlebook.env`，至少设置：

```dotenv
PUBLIC_APP_URL=https://draw.example.com
ADMIN_USERNAME=admin
ADMIN_PASSWORD=请替换为强密码
EMAIL_ENCRYPTION_KEY=请替换为随机密钥
TRUST_PROXY=true
HOST=127.0.0.1
PORT=8787
DATA_DIR=/var/lib/doodlebook
```

其中：

- `ADMIN_PASSWORD` 使用 `openssl rand -base64 24` 生成。
- `EMAIL_ENCRYPTION_KEY` 使用 `openssl rand -base64 32` 生成，并单独备份。
- `/etc/doodlebook.env` 应由 root 持有并设置为 `chmod 600`。

`/etc/systemd/system/doodlebook.service`：

```ini
[Unit]
Description=Doodlebook
After=network.target

[Service]
Type=simple
User=doodlebook
Group=doodlebook
WorkingDirectory=/opt/doodlebook
EnvironmentFile=/etc/doodlebook.env
ExecStart=/usr/bin/node worker/server.mjs
Restart=on-failure
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

启动：

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now doodlebook
sudo systemctl status doodlebook
curl -s http://127.0.0.1:8787/api/health
```

同样使用 Caddy 或 Nginx 将 HTTPS 域名代理到 `127.0.0.1:8787`。

修改管理员用户名或密码时，编辑 `/etc/doodlebook.env` 后执行：

```bash
sudo systemctl restart doodlebook
```

如需让现有管理员会话全部失效，可先停止服务，再清理数据库中的会话：

```bash
sudo systemctl stop doodlebook
sudo -u doodlebook node --input-type=module -e \
  "import { DatabaseSync } from 'node:sqlite'; const db = new DatabaseSync('/var/lib/doodlebook/doodlebook.sqlite'); db.exec('DELETE FROM admin_sessions'); db.close();"
sudo systemctl start doodlebook
```

## 冒烟验收

部署后检查：

```bash
curl -I https://draw.example.com/
curl -s https://draw.example.com/api/health
curl -s https://draw.example.com/api/config
```

然后使用管理员账号登录 `/admin/login`，确认以下内容：

1. 使用实际管理员用户名和新密码可以登录。
2. 发布含邮箱的作品后，后台“查看邮箱”可以正常解密。
3. 重启容器或服务后，作品、设置和图片仍然存在。
4. 发布、回放、图片访问、嵌入预览以及 JSON 备份恢复正常。
