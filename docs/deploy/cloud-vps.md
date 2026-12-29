# 云主机部署指南（阿里云 ECS / 腾讯云 CVM）— 源码安装版

面向国内云主机用户的完整部署流程，**不使用 Docker**，直接在主机上用 Node.js 源码运行。覆盖从购买主机到 HTTPS 上线的每一步，并逐行讲解配置文件——这是新手部署失败最常见的原因。

## 第 0 步：购买云主机

| 项     | 建议                                     |
| ------ | ---------------------------------------- |
| 厂商   | 阿里云 ECS、腾讯云 CVM 或其他国内云主机  |
| 镜像   | **Ubuntu 24.04 LTS（64 位）**            |
| 配置   | 2 核 2G 起步即可；画板是轻应用，不吃 CPU |
| 系统盘 | 20 GB 起步（作品图片会越存越多）         |
| 带宽   | 3 Mbps 起步                              |

**安全组（必做，否则后面全部白干）**：在云控制台为这台主机添加安全组规则，放行：

| 端口 | 用途                                        |
| ---- | ------------------------------------------- |
| 22   | SSH 登录（建议限制为自己的 IP）             |
| 80   | HTTP 跳转 HTTPS（Let's Encrypt 验证也走它） |
| 443  | HTTPS 正式访问                              |

> 阿里云叫「安全组」，腾讯云叫「安全组规则」。只放行 22/80/443，**不要**放行 8787——应用只对本机监听，由 Nginx 反代。

**域名解析**：在域名 DNS 商（或云厂商 DNSPod/阿里云云解析）添加：

```
类型: A
主机记录: draw（或你的子域）
记录值: 云主机的公网 IP
```

解析生效后再继续（`ping 你的域名` 能返回主机 IP 即可）。

## 第 1 步：登录主机并安装运行时

```bash
ssh root@你的公网IP
```

安装 Node.js 24 和 pnpm：

```bash
apt-get update
apt-get install -y ca-certificates curl git unzip

# Node.js 24（NodeSource 源）
curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
apt-get install -y nodejs

# pnpm
corepack enable
pnpm --version
```

验证：两条都输出版本号即可继续。

## 第 2 步：获取代码

```bash
git clone https://github.com/bosichong/doodlebook.git
cd doodlebook
```

国内 GitHub 不稳定时，任选其一：

```bash
# 方式 A：GitHub 镜像站
git clone https://ghproxy.com/https://github.com/bosichong/doodlebook.git

# 方式 B：先下载 zip 包再解压
wget https://ghproxy.com/https://github.com/bosichong/doodlebook/archive/refs/heads/main.zip
unzip main.zip && mv doodlebook-main doodlebook && cd doodlebook
```

> 代码目录固定为 `doodlebook/`，后面所有命令都在这个目录里执行。

## 第 3 步：安装依赖并构建

```bash
pnpm install --frozen-lockfile
pnpm build
```

首次安装需要 3–8 分钟（pnpm 装依赖 + Astro 构建）。完成后继续。

## 第 4 步：配置文件（最重要的一步）

```bash
cp .env.server.example .env.production
chmod 600 .env.production
vi .env.production        # 或 nano .env.production
```

`.env.production` 是整个部署的核心。**逐行核对下面的必填项，示例值必须全部替换**：

### 必填项（4 个，少一个都启动失败）

| 变量                   | 填什么                                       | 常见错误                                                                                                                     |
| ---------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_APP_URL`       | `https://你的域名`（不带端口、不带结尾斜杠） | ❌ 写成 `http://`（后台登录会 403）<br>❌ 写成 IP 地址（分享卡片、嵌入跨域全乱）<br>❌ 域名还没解析就填（先完成第 0 步解析） |
| `ADMIN_USERNAME`       | 后台登录用户名，如 `admin`                   | 没改也行，默认就是 admin                                                                                                     |
| `ADMIN_PASSWORD`       | 强密码，生成：`openssl rand -base64 24`      | ❌ 保留 `replace-with-a-strong-password` 示例值                                                                              |
| `EMAIL_ENCRYPTION_KEY` | 随机密钥，生成：`openssl rand -base64 32`    | ❌ 保留示例值<br>❌ 之后更换（历史邮箱全部解不开）                                                                           |

生成两个密钥（在本机或主机上执行，把输出分别粘到对应变量）：

```bash
openssl rand -base64 24   # → ADMIN_PASSWORD
openssl rand -base64 32   # → EMAIL_ENCRYPTION_KEY
```

### 关键项（决定反代是否正常）

| 变量          | 填什么                 | 说明                                                                                        |
| ------------- | ---------------------- | ------------------------------------------------------------------------------------------- |
| `TRUST_PROXY` | `true`                 | **走 Nginx 反代（本指南第 6 步）必须填 true**；如果后面改成直接暴露 8787 端口，改回 `false` |
| `HOST`        | `127.0.0.1`            | 源码运行默认监听本机，由 Nginx 反代                                                         |
| `PORT`        | `8787`                 | 同上                                                                                        |
| `DATA_DIR`    | `/opt/doodlebook-data` | 数据目录（SQLite + 图片），建议放在独立目录                                                 |

### 可选项（不填也能跑）

| 变量                                          | 说明                                                        |
| --------------------------------------------- | ----------------------------------------------------------- |
| `TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY` | Cloudflare Turnstile 人机验证，国内访问不稳定，**建议留空** |
| `EMBED_ALLOWED_ORIGINS`                       | 嵌入白名单，嵌入博客时填博客域名                            |
| `STATS_UTC_OFFSET_MINUTES`                    | 统计时区，`480` = 东八区                                    |
| `PUBLIC_SUBMISSION_RATE_LIMIT`                | 每访客每日投稿上限，默认 20                                 |
| `PUBLIC_LIKE_RATE_LIMIT`                      | 每访客每日点赞上限，默认 120                                |

**检查清单**（保存前逐条打勾）：

- [ ] `PUBLIC_APP_URL` 是 `https://` 开头，和域名解析一致
- [ ] 没有任何 `replace-with-` 开头的示例值残留
- [ ] `ADMIN_PASSWORD` 至少 12 位
- [ ] `EMAIL_ENCRYPTION_KEY` 是 32 字节 base64（约 44 字符）
- [ ] `TRUST_PROXY=true`
- [ ] `DATA_DIR` 指向一个存在的目录

## 第 5 步：创建数据目录并启动

```bash
mkdir -p /opt/doodlebook-data
cd doodlebook

# 加载环境变量并启动
set -a; source .env.production; set +a
pnpm start:server
```

看到 `listening on 8787` 或无报错即应用正常。此时 **Ctrl+C 停止**，继续配置 systemd 常驻。

## 第 6 步：systemd 常驻 + Nginx 反代 + HTTPS

### 6.1 systemd 服务

新建 `/etc/systemd/system/doodlebook.service`：

```ini
[Unit]
Description=Doodlebook drawing board
After=network.target

[Service]
Type=simple
WorkingDirectory=/opt/doodlebook
EnvironmentFile=/opt/doodlebook/.env.production
ExecStart=/usr/bin/pnpm start:server
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```

> 注意：`WorkingDirectory` 和 `EnvironmentFile` 路径要改成实际代码目录和配置文件路径。

启用并启动：

```bash
systemctl daemon-reload
systemctl enable doodlebook
systemctl start doodlebook
systemctl status doodlebook
```

### 6.2 Nginx 反代

```bash
apt-get install -y nginx
```

新建配置 `/etc/nginx/sites-available/doodlebook`（`你的域名` 全部替换）：

```nginx
server {
    listen 80;
    server_name 你的域名;

    location / {
        proxy_pass http://127.0.0.1:8787;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header CF-Connecting-IP "";
        client_max_body_size 64m;
    }
}
```

启用并重载：

```bash
ln -s /etc/nginx/sites-available/doodlebook /etc/nginx/sites-enabled/
nginx -t && systemctl reload nginx
```

### 6.3 HTTPS 证书

```bash
apt-get install -y certbot python3-certbot-nginx
certbot --nginx -d 你的域名
```

按提示选「2. 不需要同时把 HTTP 重定向到 HTTPS」也行，certbot 会自动处理。完成后证书自动续期。

## 第 7 步：最终验证

| 检查     | 命令 / 操作                                | 期望                             |
| -------- | ------------------------------------------ | -------------------------------- |
| 应用健康 | `curl -s http://127.0.0.1:8787/api/health` | `ok`                             |
| 公网访问 | 浏览器打开 `https://你的域名`              | 看到画板（或 404，属正常，见下） |
| 后台登录 | `https://你的域名/admin/login`             | 用第 4 步的用户名密码登录成功    |
| 投稿     | 画一幅并发布                               | 作品出现在列表                   |

> 默认「启用独立站点页面」是关闭的，直接访问 `https://你的域名/` 和 `/gallery` 会 404。登录后台 → 设置 → 「启用独立站点页面」勾选即可；嵌入博客不受影响（始终可用）。

## 第 8 步：日常维护

```bash
# 更新版本
cd /opt/doodlebook && git pull && pnpm install --frozen-lockfile && pnpm build
systemctl restart doodlebook

# 看日志
journalctl -u doodlebook --tail=100

# 重启
systemctl restart doodlebook

# 备份（数据库 + 图片都在 DATA_DIR 里）
tar czf /opt/doodlebook-backup-$(date +%Y%m%d).tar.gz -C /opt/doodlebook-data .
```

改管理员密码：编辑 `.env.production` 的 `ADMIN_PASSWORD`，然后 `systemctl restart doodlebook`。

## 常见问题排查（部署失败先看这里）

| 症状                                        | 原因                                | 解决                                                                            |
| ------------------------------------------- | ----------------------------------- | ------------------------------------------------------------------------------- |
| 外网打不开页面                              | 安全组没放行 80/443                 | 云控制台安全组添加 80/443 规则                                                  |
| 后台登录报 403 `CROSS_ORIGIN_ADMIN_REQUEST` | `PUBLIC_APP_URL` 与浏览器地址不一致 | `.env.production` 改成完全一致的 `https://域名`，`systemctl restart doodlebook` |
| 登录成功但投稿报跨域                        | 同上                                | 同上                                                                            |
| 页面打开但所有请求 401/限流异常             | `TRUST_PROXY` 填错                  | 走 Nginx 反代必须为 `true`                                                      |
| systemd 启动失败，日志报密码/密钥错误       | 示例值没替换                        | 重新生成密钥并替换，重启服务                                                    |
| 域名解析不生效                              | DNS 没生效或填错                    | `ping 你的域名` 验证；等 1–10 分钟                                              |
| pnpm install 卡住                           | 国内网络                            | `pnpm config set registry https://registry.npmmirror.com`                       |
| systemd 找不到 pnpm                         | corepack 没启用                     | `corepack enable`，确认 `which pnpm` 有输出                                     |
| 邮箱显示乱码/解不开                         | `EMAIL_ENCRYPTION_KEY` 被更换       | 无法恢复，只能换新密钥（历史邮箱作废）                                          |
| 升级后新功能不生效                          | 忘了重新构建                        | `pnpm build && systemctl restart doodlebook`                                    |

> 给 AI 助手的提示：部署失败时，优先检查顺序为——安全组端口 → `PUBLIC_APP_URL` 与域名一致性 → `TRUST_PROXY` → 示例值残留 → `journalctl -u doodlebook --tail=50`。日志里的报错信息可直接定位到具体配置项。
