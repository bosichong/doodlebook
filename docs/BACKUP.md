# Backup and Recovery

## 备份对象

- D1：全部业务表，包含作品元数据、系统设置、会话、登录限流、审计和清理任务。
- R2：`doodlebook/images`、`recordings`；旧数据另含 `shares`、`snapshots`。
- Secrets：Turnstile Secret、邮箱加密密钥等，使用密码管理器或组织的 Secret 库保存，
  不写入备份仓库。
- `wrangler.jsonc`：绑定和域名配置。

管理后台的 JSON 备份导出限制媒体原始总量为 32 MB，最终 JSON 不超过 64 MB。
公开或隐藏作品缺少原图、缩略图或 recording 时，导出会明确失败，避免生成无法完整恢复
的备份。

平台差异：Netlify Functions 缓冲请求/响应各只有 6 MB，走 Netlify + MongoDB 部署时备份导出
和导入的 JSON 都要小于 6 MB（超出会得到 Netlify 的 413/502，而不是应用的 JSON 错误）；
数据量大时先在 Cloudflare 或自托管环境导出。自托管 Node/Docker 默认请求体上限 64 MB。

## 备份频率

建议：

- D1：每天一次完整 SQL 导出，保留 30 天。
- R2：每天一次增量同步，每周一次完整同步。
- Secrets：每次轮换后立即更新加密的离线副本。

## D1 备份

```bash
mkdir -p backups
pnpm dlx wrangler@4.34.0 d1 export doodlebook \
  --remote \
  --env production \
  --output "backups/doodlebook-$(date +%Y%m%d-%H%M%S).sql"
```

导出文件包含业务数据。传输和长期保存时应加密，并限制访问权限。

本地开发数据库可直接复制：

```bash
cp .wrangler/dev/doodlebook.sqlite backups/doodlebook-local.sqlite
```

## R2 备份

R2 兼容 S3 API。使用组织现有工具（如 rclone、AWS CLI 或 Cloudflare API 脚本）把
`doodlebook` bucket 同步到独立备份位置。必须保留完整 key，例如：

```text
doodlebook/images/{work_id}/original.png
```

doodlebook 的 rclone remote 配置示意：

```ini
[doodlebook-r2]
type = s3
provider = Cloudflare
access_key_id = <R2_ACCESS_KEY_ID>
secret_access_key = <R2_SECRET_ACCESS_KEY>
endpoint = https://<ACCOUNT_ID>.r2.cloudflarestorage.com
region = auto
```

同步：

```bash
rclone sync doodlebook-r2:doodlebook /backup/doodlebook-r2 --checksum
```

恢复：

```bash
rclone sync /backup/doodlebook-r2 doodlebook-r2:doodlebook --checksum
```

不要把 R2 API 凭证写入仓库或日志。

## 完整恢复演练

1. 创建新的 D1 数据库和新 R2 bucket，建议使用独立名称进行首次演练。
2. 把 D1 SQL 备份导入新数据库。
3. 先用同一份 `wrangler.jsonc` 和 Secrets 指向新资源，避免影响生产。
4. 用 rclone 恢复 R2 全部对象，保持 key 不变。
5. 部署 Worker。
6. 验证：
   - `GET /api/config` 返回原始设置。
   - `GET /api/works` 数量与备份前一致。
   - 随机作品详情、原图和缩略图可访问。
   - 随机作品 recording 可加载、可回放；旧作品快照也能兼容读取。
   - 管理后台能看到隐藏、删除和审计记录。
7. 记录恢复耗时、缺失对象和校验结果。

## 恢复注意事项

- D1 与 R2 不是同一事务；恢复时必须使用同一时间点的 D1 和 R2 备份。
- `email_encrypted` 依赖原始 `EMAIL_ENCRYPTION_KEY`。密钥丢失后历史邮箱无法解密。
- 清理任务与 deleted 作品应一起恢复，避免永久删除审计信息丢失。

## 恢复验收

至少每季度在非生产 bucket 执行一次完整恢复测试，并把日期、D1 导出、R2 对象数、
抽查作品 ID、回放结果和发现问题记录下来。
