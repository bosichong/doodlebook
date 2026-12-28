# Netlify + MongoDB Atlas 部署

适合没有 Cloudflare 账号／R2 开不通，又不想自己维护服务器的情况：静态页面托管在 Netlify，接口跑一个函数（`netlify/functions/server.ts`），数据放 MongoDB Atlas，图片走 GridFS。仓库里已带 `netlify.toml`，连仓库即可。

1. 在 [cloud.mongodb.com](https://cloud.mongodb.com) 注册，创建一个免费的 M0 集群；添加数据库用户（对 `doodlebook` 库有读写权限）；Network Access 先放开 `0.0.0.0/0`（Netlify 函数出口 IP 不固定）。复制连接串。

2. 在 Netlify 控制台 Add new site → Import an existing project → GitHub → 选 Doodlebook 仓库。构建命令（含函数预打包，踩坑说明见 [部署文档](../DEPLOYMENT.md)）、发布目录 `apps/web/dist`、函数目录和 `included_files` 都由 `netlify.toml` 决定，Netlify 会自动安装 pnpm。

3. 站点设置 → Environment variables 里配置：

   | 变量                   | 说明                                                          |
   | ---------------------- | ------------------------------------------------------------- |
   | `MONGO_URI`            | Atlas 连接串（`mongodb+srv://user:***@cluster.mongodb.net`） |
   | `PUBLIC_APP_URL`       | 最终 https 地址，例如 `https://你的站点.netlify.app`          |
   | `ADMIN_USERNAME`       | 管理后台用户名（默认 `admin`）                                |
   | `ADMIN_PASSWORD`       | 后台密码（`openssl rand -base64 24` 生成）                    |
   | `EMAIL_ENCRYPTION_KEY` | 邮箱加密密钥（`openssl rand -base64 32` 生成，收稿后不要换）  |

   可选：`MONGO_DB`（默认 `doodlebook`）、`MONGO_GRIDFS_BUCKET`（默认 `doodlebook`）、`TURNSTILE_SITE_KEY` / `TURNSTILE_SECRET_KEY`、`EMBED_ALLOWED_ORIGINS`、`PUBLIC_API_ALLOWED_ORIGINS`、`STATS_UTC_OFFSET_MINUTES`、`PUBLIC_SUBMISSION_RATE_LIMIT`、`PUBLIC_LIKE_RATE_LIMIT`。

4. 保存后重新部署一次；访问 `https://你的域名/api/health` 确认 `database`、`storage`、`configuration` 都是 `ok`，再到 `/admin/login` 登录。默认「独立站点页面」关闭——`/` 和 `/gallery` 会返回 404，登录后台在「设置 → 独立站点页面」打开即可访问；嵌入用 `/embed?mode=canvas|gallery|full`。

5. 更新：`git push` 即可，Netlify 自动重建并部署，Atlas 和 GridFS 里的数据不动。

## 限制

Netlify 函数请求/响应缓冲上限 6 MB，备份导出/导入和超大投稿要控制在这个范围内（Cloudflare 和自托管更宽松）。想不注册 Netlify 先在本地验证这套：`docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7`，然后 `MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local`（监听 8788）。
