# Docker 自托管部署（自有服务器 / NAS）

1. 在服务器上克隆仓库并准备环境变量（只要求 Docker Engine + Compose v2，不需要本机装 Node/pnpm）：

   ```bash
   git clone https://github.com/bosichong/doodlebook.git
   cd doodlebook
   cp .env.server.example .env.production
   chmod 600 .env.production
   ```

   编辑 `.env.production`，至少填写 `PUBLIC_APP_URL`（最终 HTTPS 地址）、`ADMIN_USERNAME`、`ADMIN_PASSWORD`、`EMAIL_ENCRYPTION_KEY`；不能保留 `replace-with-a-strong-password` 之类的示例值。两个密钥用下面的命令分别生成：

   ```bash
   openssl rand -base64 24   # ADMIN_PASSWORD
   openssl rand -base64 32   # EMAIL_ENCRYPTION_KEY
   ```

2. 构建并启动：

   ```bash
   docker compose up -d --build
   docker compose logs -f doodlebook
   ```

   容器只监听 `127.0.0.1:8787`，数据保存在命名卷 `doodlebook-data`（`/data/doodlebook.sqlite` 与 `/data/r2/`）。

3. 用 Caddy / Nginx 提供 HTTPS 反向代理，并把 `PUBLIC_APP_URL` 设为实际对外域名。Nginx 需要传递 `Host`、`X-Forwarded-Proto`、`X-Forwarded-Host`、`X-Forwarded-For` 并设置 `client_max_body_size 64m`（否则备份导入会 413）。模板里 `TRUST_PROXY=true` 适用于反代场景，直接把 8787 端口暴露到公网时改成 `false`。

4. 验证：`curl -s http://127.0.0.1:8787/api/health`；再用 `https://你的域名/admin/login` 登录。

5. 更新版本：`git pull` 后 `docker compose up -d --build`，SQLite migration 会在启动时自动执行。

完整的环境变量、反向代理配置示例、备份、改密码和 systemd 配置见
[自托管部署](../SELF_HOSTING.md)。

> 国内云主机（阿里云 ECS / 腾讯云 CVM）用户建议直接看
> [云主机部署指南（阿里云/腾讯云）](./cloud-vps.md)：安全组放行、Docker 国内加速、配置文件逐行讲解、常见坑排查都在里面。
