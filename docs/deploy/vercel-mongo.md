# Vercel + MongoDB Atlas 部署

与 Netlify 方案同源（共用 worker 核心 + MongoDB Atlas + GridFS），只是托管平台换成 Vercel：静态页面 + 单个 Node.js 函数（`api/server.js`）承接全部路由，`vercel.json` 的 rewrites 把全站转发到函数。仓库里已带 `vercel.json`、`worker/vercel/entry.ts` 和打包脚本，连仓库即可。

1. 在 [cloud.mongodb.com](https://cloud.mongodb.com) 建 Atlas 集群（与 Netlify 方案第 1 步相同：M0 免费、数据库用户、Network Access 放开 `0.0.0.0/0`），复制连接串。

2. 在 Vercel 控制台 Add New → Project → Import an existing project → GitHub → 选 Doodlebook 仓库。构建命令（含函数预打包）、发布目录、函数配置都由 `vercel.json` 决定，不用在界面改。

3. 项目设置 → Environment Variables 里配置（`PUBLIC_APP_URL` 必须选 **Config** 类型——带 `PUBLIC_` 框架前缀的变量不能用 Secret）：

   | 变量                   | 说明                                                         |
   | ---------------------- | ------------------------------------------------------------ |
   | `MONGO_URI`            | Atlas 连接串（`mongodb+srv://user:***@cluster.mongodb.net`） |
   | `PUBLIC_APP_URL`       | 最终 https 地址（Config 类型）                               |
   | `ADMIN_USERNAME`       | 管理后台用户名（默认 `admin`）                               |
   | `ADMIN_PASSWORD`       | 后台密码（`openssl rand -base64 24` 生成）                    |
   | `EMAIL_ENCRYPTION_KEY` | 邮箱加密密钥（`openssl rand -base64 32` 生成，收稿后不要换） |

4. 添加自定义域名：Domains → Add Domain → 输入域名 → Vercel 给出 DNS 记录指引——在域名 DNS 商（Cloudflare 等）把 CNAME 指向 Vercel 给的 `xxx.vercel-dns-017.com`，代理状态保持「仅 DNS」。生效后访问 `https://你的域名/api/health` 确认 `database`、`storage`、`configuration` 都是 `ok`，再到 `/admin/login` 登录。

5. 更新：`git push` 即可，Vercel 自动重建并部署，Atlas 和 GridFS 里的数据不动。

踩坑说明（函数预打包、相对 URL、命名方法导出等）见 [部署文档](../DEPLOYMENT.md) 的 Vercel 一节。
