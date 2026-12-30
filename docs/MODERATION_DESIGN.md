# 作品审核模式设计方案

状态：已定稿（2026-12-30），按此实现。

## 决策记录

1. **拒绝作品**：标记为 `rejected` 状态，**保留数据**（不删图片、不删记录）；只有管理员在后台点「删除」才彻底删除（复用现有 deleted 流程清理 R2 图片）。
2. **旧作品**：开启审核模式时已发布的作品保持 `published` 不变，不追溯审核。
3. **批量操作**：不支持批量审核，必须一个一个检查。

## 1. 数据模型

**works 表 status 枚举扩展**：

```
published（正常显示）| pending（待审核）| rejected（已拒绝，仅后台可见）| hidden（隐藏）| deleted（删除）
```

CHECK 约束扩展（migration 0012 重写 status 约束）。

**system_settings 表**：新增 `moderation_enabled INTEGER NOT NULL DEFAULT 0`。

## 2. 状态流转

```
用户提交 ──[审核模式开]──→ pending
       └──[审核模式关]──→ published

管理员操作：
  pending → published   审核通过（广场显示）
  pending → rejected    拒绝（保留数据）
  rejected → pending    撤销拒绝（重新待审核）
  rejected → deleted    彻底删除（清理 R2 图片）
  published → hidden    事后隐藏（现有功能不变）
```

## 3. 后台管理（admin）

- **系统设置页**：新增「作品审核模式」开关，开启/关闭即时生效（system_settings 单行表，读写已有模式）。
- **作品列表**：
  - 状态筛选 Tab：全部 / 待审核 / 已通过 / 已拒绝 / 已隐藏（deleted 不进列表，与现有一致）
  - 「待审核」Tab：每个作品提供 **通过 / 拒绝** 两个快捷按钮
  - 「已拒绝」Tab：提供 **撤销拒绝**（回到 pending）+ **删除** 按钮
  - pending / rejected 作品显示对应状态徽章
- **统计概览**：显示「待审核 N 件」计数，站长不用翻列表。
- **审计日志**：通过 / 拒绝 / 撤销拒绝全部记 audit_logs（现有 change_status 机制覆盖）。

## 4. 公开 API / 前端

- **公开列表与作品详情**：只返回 `published`；pending / rejected / hidden / deleted 一律 404，与现有 hidden 行为一致。
- **提交接口**：按 `moderation_enabled` 决定入库 status（pending 或 published），响应体带 `moderation: true/false`。
- **前端提交成功提示**：
  - 审核模式开：绿色 toast「**提交成功！作品正在等待站长审核，通过后即可在涂鸦广场展示**」
  - 审核模式关：保持现有「发布成功」文案
- **嵌入分享**：pending / rejected 作品的分享代码生成时提示不可用（作品未公开）；审核通过后才可分享。
- **站点地图 / RSS 等公开聚合**：天然只含 published，无需改动。

## 5. 边界规则

- 开启审核模式**之前**已发布的旧作品：保持 published。
- 关闭审核模式后新提交：直接 published。
- rejected 作品不显示、不可点赞、分享码无效。
- 用户草稿（IndexedDB）不受影响，发布动作不变。
- pending 作品点赞：不可见即不可点，无需处理。

## 6. 实现清单

- [ ] migration 0012：`moderation_enabled` 设置项 + works.status CHECK 约束扩展（加 pending / rejected）
- [ ] `WorkStatus` 类型扩展（worker/src/types.ts）
- [ ] 提交接口（public.ts）：按设置决定 status；响应加 moderation 标记
- [ ] 公开列表/详情查询：确认只查 published（详情接口补过滤）
- [ ] 后台 status 更新接口（admin.ts）：STATUS_VALUES 加 pending / rejected；rejected → deleted 走图片清理
- [ ] 后台设置页 UI：审核模式开关
- [ ] 后台作品列表 UI：状态筛选 Tab；通过/拒绝/撤销拒绝/删除按钮；状态徽章
- [ ] 后台统计：待审核计数
- [ ] 前端提交成功提示：两态文案（workbench.ts / work-detail.ts）
- [ ] 三语文案（i18n.ts）
- [ ] 测试：提交两态、状态流转、公开过滤
