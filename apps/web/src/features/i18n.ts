export type Locale = "zh-CN";

const messages = {
  "zh-CN": {
    tagline: "画一点，留一段记忆。",
    "nav.gallery": "作品广场",
    "nav.embed": "嵌入",
    "nav.docs": "文档",
    "nav.about": "关于",
    "nav.privacy": "隐私",
    "nav.admin": "管理",
    "nav.primary": "主导航",
    "meta.gallery": "作品广场",
    "meta.embed": "嵌入",
    "embed.hostDraw": "我也要画画",
    "meta.docs": "帮助文档",
    "meta.about": "关于",
    "meta.privacy": "隐私说明",
    "meta.admin": "管理后台",
    "meta.adminLogin": "管理员入口",
    "meta.notFound": "页面未找到",
    "meta.embedTest": "嵌入集成测试",
    "home.eyebrow": "在线绘画与回放留言簿",
    "home.title": "随手画几笔。",
    "home.lead":
      "画几笔，写一句，发布。Doodlebook 会留下创作过程，让画作也能被重新播放。",
    "gallery.eyebrow": "社区",
    "gallery.heading": "作品广场",
    "gallery.lead": "每一幅画都具有独立地址，也都可以重新播放创作过程。",
    "gallery.title": "最新涂鸦",
    "gallery.description": "每一张画，都保留着从第一笔到完成的过程。",
    "gallery.loadMore": "加载更多",
    "gallery.loading": "正在加载作品…",
    "gallery.loadingMore": "正在加载更多…",
    "gallery.emptyStatus": "这里还没有作品，画下第一笔吧。",
    "gallery.emptyCard": "这一页还是空白。",
    "gallery.loadError": "作品加载失败。",
    "gallery.replay": "回放",
    "gallery.viewAria": "查看作品：{title}",
    "gallery.altWithTitle": "{title}，作者 {author}",
    "gallery.alt": "{author} 的涂鸦作品",
    "gallery.likeAria": "点赞，当前 {count} 个赞",
    "gallery.likedAria": "已点赞，当前 {count} 个赞",
    "workbench.canvasAria": "{width} × {height} 绘画画布",
    "workbench.toolbarAria": "绘画工具栏",
    "workbench.toolsAria": "工具",
    "workbench.pen": "画笔",
    "workbench.eraser": "橡皮擦",
    "workbench.undo": "撤销",
    "workbench.redo": "重做",
    "workbench.clear": "清空",
    "workbench.clearTitle": "清空前会再次确认",
    "workbench.tooltip.pen": "画笔",
    "workbench.tooltip.eraser": "橡皮擦",
    "workbench.tooltip.undo": "撤销（Ctrl/Cmd+Z）",
    "workbench.tooltip.redo": "重做（Ctrl/Cmd+Shift+Z 或 Y）",
    "workbench.tooltip.clear": "清空画布（会先确认）",
    "workbench.colorsAria": "画笔颜色",
    "workbench.colorPicker": "更多颜色",
    "workbench.paletteAria": "颜色色板",
    "workbench.color.black": "黑色",
    "workbench.color.white": "白色",
    "workbench.size": "粗细",
    "workbench.undoShortcut": "撤销",
    "workbench.or": "或",
    "workbench.redoShortcut": "重做",
    "workbench.draftInitial": "草稿会保存在此浏览器",
    "workbench.draftSaving": "正在保存草稿…",
    "workbench.draftSaved": "草稿已自动保存",
    "workbench.moderationPending":
      "提交成功！作品正在等待站长审核，通过后即可在涂鸦广场展示。",
    "workbench.draftRestored": "已恢复上次草稿",
    "workbench.draftCleanupFailed": "草稿清理失败，但作品已发布",
    "workbench.submissionsClosed": "投稿暂未开放",
    "workbench.turnstileFailed": "Turnstile 加载失败。",
    "workbench.configFailed": "系统配置加载失败。",
    "workbench.publishing": "正在发布…",
    "workbench.emptyCanvas": "画布还是空的，请先留下几笔。",
    "workbench.submissionsDisabled": "投稿暂未开放。",
    "workbench.recordingTooLarge": "绘画记录超过大小限制，请减少笔迹后重试。",
    "workbench.turnstileRequired": "请先完成人机验证。",
    "workbench.cooldown": "请等待 {seconds} 秒后再发布。",
    "workbench.publishFailed": "发布失败，请稍后重试。",
    "workbench.publishedLink": "作品已发布，查看详情",
    "form.title": "标题",
    "form.titlePlaceholder": "给这幅画一个名字（可选）",
    "form.nickname": "昵称",
    "form.nicknamePlaceholder": "如何称呼你",
    "form.description": "留言",
    "form.descriptionPlaceholder": "写下一句想留下的话（可选）",
    "form.email": "邮箱",
    "form.emailOptional": "选填 · 不会公开",
    "form.emailPlaceholder": "仅用于展示头像",
    "form.emailRequiredNote": "选填 · 不会公开",
    "form.website": "网址",
    "form.websiteOptional": "选填",
    "form.websitePlaceholder": "https://example.com",
    "form.publish": "发布",
    "clear.eyebrow": "清空画布",
    "clear.title": "清空整幅画？",
    "clear.body": "画布上的全部内容与过程都会被删除，且无法恢复。",
    "clear.cancel": "取消",
    "clear.confirm": "清空",
    "clear.nativeConfirm": "确定清空整幅画吗？画布上的全部内容都会被删除。",
    "detail.loading": "正在加载作品…",
    "detail.loadError": "作品加载失败。",
    "detail.eyebrow": "一幅可以回放的涂鸦",
    "detail.backToGallery": "← 返回留言墙",
    "detail.by": "作者",
    "detail.messageInfo": "留言信息",
    "detail.workTitle": "标题",
    "detail.message": "留言",
    "detail.visitorNickname": "访客昵称",
    "detail.website": "网站",
    "detail.archive": "作品信息",
    "detail.moreInfo": "其他信息",
    "detail.noDescription": "没有留下留言。",
    "detail.published": "发布时间",
    "detail.drawingTime": "绘画时长",
    "detail.downloadOriginal": "下载原图",
    "detail.copyImage": "复制图片",
    "detail.downloadShare": "下载分享卡片",
    "detail.copyShare": "复制分享卡片",
    "detail.copyLink": "复制链接",
    "detail.share": "分享链接",
    "detail.shareCode": "分享代码",
    "detail.shareContentCopied": "已复制标题、留言和链接。",
    "detail.shareContentCopyFailed": "复制失败，请手动复制地址栏链接。",
    "shareCode.eyebrow": "分享代码",
    "shareCode.heading": "粘贴到任何支持 HTML 的地方",
    "shareCode.hint":
      "复制下面的代码，粘贴到博客、markdown 文档或其他支持 HTML 的位置即可。回放画面会随页面宽度自动缩放。",
    "shareCode.copy": "复制代码",
    "shareCode.close": "关闭",
    "shareCode.copied": "分享代码已复制。",
    "shareCode.copyFailed": "复制失败，请手动选择代码复制。",
    "shareCode.copiedButton": "已复制 ✓",
    "replayShare.missingWork": "缺少作品参数。",
    "replayShare.loadFailed": "回放加载失败。",
    "detail.preparingImage": "正在准备图片…",
    "detail.copyFallback": "当前浏览器不支持复制图片，已改为下载。",
    "detail.originalDownloading": "原图已开始下载。",
    "detail.originalCopied": "原图已复制。",
    "detail.shareDownloading": "分享卡片已开始下载。",
    "detail.shareCopied": "分享卡片已复制。",
    "detail.linkCopied": "作品链接已复制。",
    "detail.linkCopyFailed": "复制失败，请手动复制地址栏链接。",
    "detail.downloadFailed": "下载失败。",
    "detail.copyFailed": "复制失败。",
    "detail.imageFetchFailed": "图片下载失败（{status}）。",
    "detail.invalidUrl": "作品地址无效。",
    "replay.eyebrow": "绘画回放",
    "replay.heading": "看它如何被画出来",
    "replay.load": "加载回放",
    "replay.loading": "正在加载回放…",
    "replay.retry": "重新加载回放",
    "replay.loadingRecording": "正在加载绘画记录…",
    "replay.ready": "回放已准备好，点击播放开始。",
    "replay.loadFailed": "回放加载失败。",
    "replay.play": "播放",
    "replay.pause": "暂停",
    "replay.playAgain": "再次播放",
    "replay.restart": "重新开始",
    "replay.progress": "回放进度",
    "replay.speed": "速度",
    "replay.speed2": "2x",
    "replay.speed4": "4x",
    "replay.speed8": "8x",
    "replay.canvasAria": "绘画回放画布",
    "common.untitled": "未命名涂鸦",
    "error.imageDecode": "图片解析失败。",
    "duration.seconds": "{seconds} 秒",
    "duration.minutes": "{minutes} 分 {seconds} 秒",
    "validation.nicknameRequired": "请填写昵称。",
    "validation.nicknameLength": "昵称最多 20 个字符。",
    "validation.titleLength": "标题最多 40 个字符。",
    "validation.descriptionLength": "留言最多 {max} 个字符。",
    "validation.emailInvalid": "请输入有效的邮箱地址。",
    "validation.emailRequired": "请填写邮箱。",
    "validation.websiteInvalid": "请输入有效的 http 或 https 网址。",
    "validation.controlCharacters": "不能包含控制字符。",
    "admin.eyebrow": "管理",
    "admin.heading": "管理后台",
    "admin.lead": "管理公开作品、留言、系统设置与操作记录。",
    "admin.statsAria": "数据概览",
    "admin.stats.total": "全部作品",
    "admin.stats.today": "今日新增",
    "admin.stats.published": "公开",
    "admin.stats.pending": "待审核",
    "admin.stats.hidden": "隐藏",
    "admin.stats.deleted": "已删除",
    "admin.tabsAria": "管理模块",
    "admin.tab.works": "作品与留言",
    "admin.tab.settings": "系统设置",
    "admin.tab.logs": "操作日志",
    "admin.tab.embed": "嵌入",
    "admin.tab.about": "关于",
    "admin.tab.docs": "帮助",
    "admin.tab.backup": "数据备份",
    "admin.backup.exportTitle": "导出备份",
    "admin.backup.exportHelp":
      "把全部作品、留言、图片、绘画过程、点赞和设置打包成一个 JSON 文件下载，请妥善保存。",
    "admin.backup.export": "下载备份",
    "admin.backup.importTitle": "导入备份",
    "admin.backup.importHelp":
      "从备份文件恢复作品和设置。ID 相同的作品会被覆盖，其他现有作品保留。",
    "admin.backup.import": "导入",
    "admin.backup.importing": "正在导入备份…",
    "admin.backup.imported":
      "已导入 {works} 个作品：新增 {created} 个，更新 {updated} 个。",
    "admin.backup.noFile": "请先选择备份文件。",
    "admin.back": "返回管理后台",
    "admin.filter.status": "状态",
    "admin.filter.all": "全部",
    "admin.filter.search": "搜索昵称或留言",
    "admin.filter.searchPlaceholder": "输入关键词",
    "admin.filter.apply": "筛选",
    "admin.filter.logOperation": "动作",
    "admin.filter.logQuery": "关键词（IP / 浏览器 / 操作者）",
    "admin.filter.logQueryPlaceholder": "例如 IP、浏览器或操作者",
    "admin.filter.logRange": "时间范围",
    "admin.filter.rangeAll": "全部时间",
    "admin.filter.range24h": "最近 24 小时",
    "admin.filter.range3d": "最近 3 天",
    "admin.filter.range7d": "最近一周",
    "admin.filter.range30d": "最近一个月",
    "admin.log.export": "导出 CSV",
    "admin.log.exporting": "正在导出…",
    "admin.log.exported": "已导出 {count} 条日志。",
    "admin.log.exportedTruncated": "已导出前 {count} 条日志（超出导出上限）。",
    "admin.works.loading": "正在加载作品…",
    "admin.works.updating": "正在更新作品…",
    "admin.works.updated": "作品状态已更新。",
    "admin.works.restoring": "正在恢复作品…",
    "admin.works.restored": "作品已恢复为公开。",
    "admin.works.empty": "没有匹配的作品。",
    "admin.works.deleting": "正在删除作品…",
    "admin.works.deleteConfirm":
      "确定删除这幅作品吗？删除后会尝试清理 R2 文件。",
    "admin.works.deleteSuccess": "作品已删除，文件清理完成。",
    "admin.works.deletePartial": "作品已删除，但部分文件清理失败，可稍后重试。",
    "admin.works.noDescription": "没有留言",
    "admin.works.recordingSize": "回放大小",
    "admin.works.view": "查看",
    "admin.works.hide": "隐藏",
    "admin.works.publish": "恢复公开",
    "admin.works.approve": "通过",
    "admin.works.reject": "拒绝",
    "admin.works.unreject": "撤销拒绝",
    "admin.works.restore": "尝试恢复",
    "admin.works.edit": "编辑",
    "admin.works.delete": "删除",
    "admin.works.email": "查看邮箱",
    "admin.works.emailLoading": "正在解密邮箱…",
    "admin.works.emailFailed": "邮箱读取失败。",
    "admin.settings.loading": "正在加载设置…",
    "admin.settings.saving": "正在保存设置…",
    "admin.settings.saved": "设置已保存。",
    "admin.settings.group.submissions": "投稿与限制",
    "admin.settings.group.submissionsHelp":
      "控制访客投稿、冷却时间以及作品记录和图片大小。",
    "admin.settings.group.site": "页面与画布",
    "admin.settings.group.siteHelp":
      "控制站点显示名称、页面宽度和新作品的逻辑画布尺寸；已有作品继续使用各自原始尺寸。",
    "admin.settings.group.embed": "嵌入设置",
    "admin.settings.group.embedHelp":
      "控制哪些网站可以通过 iframe 嵌入 Doodlebook。",
    "admin.settings.group.theme": "外观",
    "admin.settings.group.themeHelp":
      "主色用于按钮、链接和焦点框；边线色用于卡片边框和分割线，按半透明渲染。其余颜色会自动适配。",
    "admin.settings.submissions": "开放投稿",
    "admin.settings.submissionsHelp": "关闭后访客暂时无法发布新作品。",
    "admin.settings.turnstile": "启用 Turnstile",
    "admin.settings.turnstileHelp":
      "提交时必须通过 Cloudflare Turnstile 服务端验证。",
    "admin.settings.moderation": "启用作品审核",
    "admin.settings.moderationHelp":
      "开启后用户提交的作品先进入「待审核」，审核通过后才在作品广场展示；拒绝的作品保留数据，可在列表中撤销或删除。",
    "admin.settings.standaloneSite": "启用独立站点页面",
    "admin.settings.standaloneSiteHelp":
      "勾选后启用首页和作品广场；默认不勾选，只提供嵌入视图，文档、关于、隐私页照常可看。",
    "admin.settings.hostEmbedUrl": "宿主嵌入页地址",
    "admin.settings.hostEmbedUrlHelp":
      "独立站点页面关闭时，访客访问首页或作品广场 3 秒后跳转到此地址；留空则显示「站点页面已关闭展示，请联系管理员」。",
    "admin.settings.cooldown": "投稿冷却（秒）",
    "admin.settings.pageSize": "作品广场默认显示个数",
    "admin.settings.maxDescriptionLength": "留言字数上限",
    "admin.settings.recordingBytes": "绘画记录上限（字节）",
    "admin.settings.imageBytes": "图片文件上限（字节）",
    "admin.settings.canvasWidth": "画布宽度（像素）",
    "admin.settings.canvasHeight": "画布高度（像素）",
    "admin.settings.pageTitle": "页面标题",
    "admin.settings.pageWidth": "页面宽度（像素）",
    "admin.settings.pageWidthHelp":
      "控制页头、正文和页脚的最大宽度，可设置为 320–1920。",
    "admin.settings.embedAllowedOrigins": "允许嵌入的域名",
    "admin.settings.embedAllowedOriginsHelp":
      "多个来源用逗号分隔并包含 https://；* 允许任意网站，留空仅允许本站嵌入。",
    "admin.settings.accentColor": "主色",
    "admin.settings.borderColor": "边线色",
    "admin.settings.homeCopy": "首页文案",
    "admin.settings.homeCopyHelp": "表单会读取当前默认文案，可直接修改并保存。",
    "admin.settings.homeEyebrow": "顶部标签",
    "admin.settings.homeTitle": "主标题",
    "admin.settings.homeLead": "首页介绍",
    "admin.settings.galleryCopy": "作品广场文案",
    "admin.settings.galleryCopyHelp":
      "表单会读取当前默认文案，可直接修改并保存。",
    "admin.settings.galleryEyebrow": "顶部标签",
    "admin.settings.galleryHeading": "主标题",
    "admin.settings.galleryLead": "页面介绍",
    "admin.settings.galleryTitle": "作品区标题",
    "admin.settings.galleryDescription": "作品区说明",
    "admin.pageCopy.title": "通用文案",
    "admin.pageCopy.help": "表单会读取当前默认文案，可直接修改并保存。",
    "admin.pageCopy.shared": "通用文字",
    "admin.settings.save": "保存设置",
    "admin.cleanup.help": "R2 清理失败的任务会保留在操作日志中，可在这里重试。",
    "admin.cleanup.retry": "重试清理",
    "admin.cleanup.running": "正在重试清理任务…",
    "admin.cleanup.none": "没有待重试的清理任务。",
    "admin.cleanup.retried": "已重试 {count} 个清理任务。",
    "admin.edit.eyebrow": "编辑作品",
    "admin.edit.heading": "编辑作品文字",
    "admin.edit.saving": "正在保存作品文字…",
    "admin.edit.updated": "作品文字已更新。",
    "admin.edit.save": "保存修改",
    "admin.message.unauthorized": "管理员会话已过期，请重新登录。",
    "admin.logout": "退出登录",
    "admin.message.failed": "请求失败。",
    "admin.status.published": "公开",
    "admin.status.pending": "待审核",
    "admin.status.rejected": "已拒绝",
    "admin.status.hidden": "隐藏",
    "admin.status.deleted": "已删除",
    "admin.result.pending": "等待中",
    "admin.result.success": "成功",
    "admin.result.failed": "失败",
    "admin.result.cancelled": "已取消",
    "admin.operation.cleanup_pending": "文件清理",
    "admin.operation.update_work": "更新作品",
    "admin.operation.change_status": "修改状态",
    "admin.operation.restore_work": "恢复作品",
    "admin.operation.update_settings": "更新设置",
    "admin.operation.view_email": "查看邮箱",
    "admin.operation.backup_export": "导出备份",
    "admin.operation.backup_import": "导入备份",
    "admin.operation.submit_work": "提交作品",
    "admin.operation.like_work": "点赞作品",
    "admin.operation.admin_login": "管理员登录",
    "admin.operation.admin_logout": "管理员退出",
    "admin.operation.admin_view": "访问后台界面",
    "admin.operation.logs_export": "导出日志",
    "admin.log.ip": "IP",
    "admin.log.browser": "浏览器",
    "login.eyebrow": "访问控制",
    "login.heading": "管理员入口",
    "login.lead": "请输入管理员用户名和密码。",
    "login.username": "用户名",
    "login.password": "密码",
    "login.button": "登录",
    "login.submitting": "正在登录…",
    "login.failed": "登录失败。",
    "docs.eyebrow": "帮助中心",
    "docs.heading": "安装、集成与使用",
    "docs.lead":
      "一份随项目一起部署的帮助文档，覆盖本地安装、嵌入已有网站、访客使用和后台日常维护。",
    "docs.navUser": "用户文档",
    "docs.navAdmin": "管理员文档",
    "docs.backAdmin": "返回管理后台",
    "docs.repoLabel": "项目源码",
    "docs.userHeading": "使用帮助",
    "docs.userLead":
      "访客需要知道的一切：怎么画、怎么发布、怎么回放、点赞和分享，以及常见问题。",
    "docs.adminDocHeading": "管理员文档",
    "docs.adminDocLead":
      "安装部署、网站嵌入、后台设置、数据备份和常见问题排查。",
    "docs.quickInstall": "快速安装",
    "docs.openBuilder": "打开嵌入配置",
    "docs.tocLabel": "目录",
    "docs.tocAria": "帮助文档目录",
    "docs.tocInstall": "安装与部署",
    "docs.tocIntegrate": "网站集成",
    "docs.tocUse": "访客使用",
    "docs.tocAdmin": "管理后台",
    "docs.tocTips": "常见问题",
    "docs.installHeading": "安装与部署",
    "docs.installLead":
      "Doodlebook 使用 pnpm workspace。本地模式不依赖 Cloudflare；生产环境既可以部署到 Cloudflare Workers，也可以走 Netlify + MongoDB Atlas，或者运行在自己的服务器上。",
    "docs.installRequirementLabel": "运行要求",
    "docs.installRequirementBody":
      "需要 Node.js 24 或更高版本，以及 pnpm 11 或更高版本。用 node -v 和 pnpm -v 检查；没有 pnpm 时执行 corepack enable（或 npm i -g pnpm@11）。",
    "docs.installLocalHeading": "本地启动",
    "docs.installLocalBody":
      "克隆仓库后安装依赖并运行完整本地应用。首次启动会自动准备本地 SQLite 与文件型 R2，无需额外数据库。",
    "docs.installDataIsolation":
      "本地数据保存在 .wrangler/dev，并且不会提交到 Git。本地作品、图片和设置不会自动同步到生产；Cloudflare 生产使用远程 D1/R2，Netlify 生产使用 MongoDB Atlas，自托管生产使用 DATA_DIR 目录。",
    "docs.installAppUrl": "应用地址",
    "docs.installAdminUrl": "管理后台",
    "docs.installAdminDefault": "本地默认账号",
    "docs.installProductionHeading": "Cloudflare Workers",
    "docs.installProductionBody":
      "第一次部署按下面顺序执行，每条命令都在项目根目录运行；做完这一遍以后，日常更新只需要看第 8 步。",
    "docs.cfStep1Heading": "第 1 步：安装依赖并登录 Cloudflare",
    "docs.cfStep1Body":
      "以下命令都在仓库根目录运行。login 会打开浏览器授权你的 Cloudflare 账号；没有账号先在 dash.cloudflare.com 注册，并把域名接入 Cloudflare。",
    "docs.cfStep2Heading": "第 2 步：创建 D1 数据库和 R2 存储",
    "docs.cfStep2Body":
      "两条命令各执行一次。d1 create 的输出里有一串 database_id（UUID），下一步要填进配置；R2 名称固定为 doodlebook。",
    "docs.cfStep3Heading": "第 3 步：修改 wrangler.jsonc",
    "docs.cfStep3Body":
      "打开项目根目录的 wrangler.jsonc：把两处 database_id（顶层和 env.production 里）的占位值 00000000-0000-4000-8000-000000000001 换成第 2 步拿到的真实 ID；把 env.production 里的 routes[0].pattern 和 PUBLIC_APP_URL 改成你的域名（仓库默认是作者的 draw.suiyan.cc，不改会预检失败），域名需要已经托管在 Cloudflare 上，Custom Domain 才会自动生效。没有自有域名时：删掉整个 env.production.routes，并把 PUBLIC_APP_URL 改成 https://doodlebook-production.<你的子域>.workers.dev（首次部署后 Wrangler 输出的地址）。",
    "docs.cfStep4Heading": "第 4 步：初始化数据库",
    "docs.cfStep4Body":
      "先建表，再记录 migration 版本。两条都指向远程生产库，只需要做一次。",
    "docs.cfStep5Heading": "第 5 步：生成并写入密钥",
    "docs.cfStep5Body":
      "两个密钥分别生成、不要混用：ADMIN_PASSWORD 是后台登录密码，可以改；EMAIL_ENCRYPTION_KEY 用来加密投稿邮箱，开始接收投稿后不要更换，另外找地方保存一份。secret put 出现提示时粘贴对应的值。",
    "docs.cfStep6Heading": "第 6 步：部署上线",
    "docs.cfStep6Body":
      "这一条命令会自动检查依赖、构建页面、预检配置（占位 D1 ID、HTTPS 域名是否填对），再把 Worker 和静态页面发布到 Cloudflare。",
    "docs.cfStep7Heading": "第 7 步：部署后验证",
    "docs.cfStep7Body":
      "打开 https://你的域名/api/health，看到 status 为 ok 说明数据库、存储、配置都正常；再打开 https://你的域名/admin/login，用户名是 wrangler.jsonc 里的 ADMIN_USERNAME（默认 admin），密码是第 5 步设置的 ADMIN_PASSWORD。登录后发布一条带邮箱的测试作品，确认图片、回放和后台「查看邮箱」正常。",
    "docs.cfStep8Heading": "第 8 步：后续更新",
    "docs.cfStep8Body":
      "改代码后重新执行 pnpm deploy:production 就会替换 Worker 和页面，不会动数据库数据、图片和密钥。只有新版本增加了 database/migrations 文件时才需要更新数据库：先在后台「数据备份」导出一份 JSON，再执行 migrations list 查看待执行的迁移，有输出就执行 migrations apply，最后再部署。",
    "docs.installProductionSecrets":
      "生产环境至少要设置 ADMIN_PASSWORD 和 EMAIL_ENCRYPTION_KEY，不要使用本地默认密码 admin。开启 Turnstile 时：Site Key 写入 wrangler.jsonc 的 env.production.vars.TURNSTILE_SITE_KEY，Secret 用 pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production 写入，重新部署后在后台系统设置启用。",
    "docs.deployOptionsHeading": "生产部署方案",
    "docs.deployPlatform": "平台",
    "docs.deployMethod": "部署方式",
    "docs.deployCloudflareBody": "使用 Workers、D1 和 R2，无需维护服务器。",
    "docs.deployNetlifyBody":
      "Netlify 托管静态页面和函数，数据存 MongoDB Atlas（文档 + GridFS 存图）。",
    "docs.deployNetlifyHeading": "Netlify + MongoDB Atlas",
    "docs.deployNetlifyDescription":
      "不用维护服务器，也不用 Cloudflare 账号。静态页面由 Netlify 托管，接口由单个函数（netlify/functions/server.ts）承担，元数据存 MongoDB Atlas、图片存 GridFS；仓库里已经带好 netlify.toml，连上仓库即可。",
    "docs.deployNetlifyEnv":
      "在 Netlify 的站点设置 → 环境变量里配置：MONGO_URI（Atlas 连接串）、PUBLIC_APP_URL（最终 HTTPS 地址）、ADMIN_USERNAME、ADMIN_PASSWORD、EMAIL_ENCRYPTION_KEY（两个密钥分别用 openssl rand -base64 24 和 openssl rand -base64 32 生成）。可选：MONGO_DB（默认 doodlebook）、MONGO_GRIDFS_BUCKET（默认 doodlebook）、TURNSTILE_SITE_KEY、TURNSTILE_SECRET_KEY、EMBED_ALLOWED_ORIGINS、PUBLIC_API_ALLOWED_ORIGINS、STATS_UTC_OFFSET_MINUTES、PUBLIC_SUBMISSION_RATE_LIMIT、PUBLIC_LIKE_RATE_LIMIT。",
    "docs.netlifyStep1Heading": "第 1 步：建 MongoDB Atlas 集群",
    "docs.netlifyStep1Body":
      "在 cloud.mongodb.com 注册并创建一个免费的 M0 集群，添加数据库用户（对 doodlebook 库有读写权限），Network Access 先放开 0.0.0.0/0 让 Netlify 函数能连上。复制连接串并把密码替换进去。",
    "docs.netlifyStep2Heading": "第 2 步：把仓库导入 Netlify",
    "docs.netlifyStep2Body":
      "Netlify 控制台选 Add new site → Import an existing project → GitHub → 选 doodlebook 仓库。构建命令 pnpm build、发布目录 apps/web/dist 和函数路由都由仓库里的 netlify.toml 决定，Netlify 会自动安装 pnpm。",
    "docs.netlifyStep3Heading": "第 3 步：配置环境变量",
    "docs.netlifyStep3Body":
      "在站点设置 → 环境变量里添加 MONGO_URI、PUBLIC_APP_URL（例如 https://你的站点.netlify.app）、管理员密码和邮箱加密密钥，保存后重新部署一次，让函数读到这些变量。",
    "docs.netlifyStep4Heading": "第 4 步：验证与更新",
    "docs.netlifyStep4Body":
      "访问 https://你的域名/api/health，确认 database、storage、configuration 都是 ok，再到 /admin/login 登录。以后更新只要 git push，Netlify 会自动重建并部署，Atlas 和 GridFS 里的数据不受影响。",
    "docs.deployNetlifyNote":
      "两个限制要知道：Netlify 函数请求/响应缓冲上限 6 MB，备份导出导入或特别大的投稿要控制在这个范围（Cloudflare 和自托管更宽松）。想不注册 Netlify 先在本地试这套：docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7，然后 MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local（监听 8788）。",
    "docs.deployCloudVpsBody":
      "国内云主机（阿里云/腾讯云）源码安装部署，逐步指南见项目 docs/deploy/cloud-vps.md。",
    "docs.deployNodeBody":
      "直接在 Linux 主机运行，使用 SQLite 和本地文件目录。",
    "docs.deployCloudVpsHeading": "云主机（阿里云/腾讯云）",
    "docs.deployCloudVpsDescription":
      "面向国内云主机用户：不用 Docker，直接源码安装 Node.js 24 + pnpm；先在安全组放行 22/80/443，再照 docs/deploy/cloud-vps.md 逐步执行。",
    "docs.deployNodeHeading": "Node.js + systemd",
    "docs.deployNodeDescription":
      "服务器已安装 Node.js 24 时，克隆仓库后可以使用 pnpm start:server 直接运行生产服务。通过环境变量设置域名、管理员密码、加密密钥和独立的 DATA_DIR，再用 systemd 托管并放在 HTTPS 反向代理后面。",
    "docs.updateHeading": "更新已有部署",
    "docs.updateSelfHostedBody":
      "Node.js 自托管更新：拉取新代码后执行 pnpm install && pnpm build，再重启 systemd 服务。SQLite migration 会在服务启动时自动执行，数据在 DATA_DIR 里不受影响。",
    "docs.deploySecretsNote":
      "无论选择哪种平台，都请先备份原有数据，并把 EMAIL_ENCRYPTION_KEY 保存到安全位置；更换该密钥后历史邮箱密文将无法解密。",
    "docs.deployCredentialsHeading": "管理员凭据与邮箱加密密钥",
    "docs.deployCredentialsBody":
      "请分别生成管理员密码和邮箱加密密钥，不要重复使用。ADMIN_PASSWORD 只用于后台登录，可以修改；EMAIL_ENCRYPTION_KEY 用于加密投稿邮箱，从接收第一份投稿起就必须稳定保存。",
    "docs.changeAdminHeading": "修改管理员用户名或密码",
    "docs.changeAdminBody":
      "Cloudflare 环境修改 wrangler.jsonc 中的 ADMIN_USERNAME，并用 wrangler secret put 更新 ADMIN_PASSWORD 后重新部署。systemd 环境修改对应的环境变量文件，再重启服务。已有会话最长保留 7 天；如需立即全部退出，请清空数据库中的 admin_sessions 表。",
    "docs.changeAdminNote":
      "修改管理员密码不会改变邮箱加密密钥。不要为了修改管理员密码而更换 EMAIL_ENCRYPTION_KEY。",
    "docs.integrateHeading": "网站集成",
    "docs.integrateLead":
      "推荐使用官方 embed.js。只需一段 HTML，脚本便会创建 iframe、校验来源并自动调整高度。",
    "docs.integrateScriptHeading": "官方脚本接入",
    "docs.integrateScriptBody":
      "下面的代码已自动使用当前部署地址。把 full 改成 canvas 或 gallery，即可切换显示模式。",
    "docs.integrateCopy": "复制代码",
    "docs.integrateCopied": "嵌入代码已复制。",
    "docs.integrateCopyFailed": "无法自动复制，请手动选择并复制代码。",
    "docs.integrateModesHeading": "三种显示模式",
    "docs.integrateMode": "模式",
    "docs.integrateDescription": "用途",
    "docs.integrateModeFull": "同时显示画板、发布表单和公开作品列表。",
    "docs.integrateModeCanvas": "只显示绘画和发布表单，不显示公开作品列表。",
    "docs.integrateModeGallery": "只显示公开作品列表，适合嵌在文章或展示页中。",
    "docs.integrateBuilderHeading": "可选参数与 iframe",
    "docs.integrateBuilderBody":
      "登录后台后可在嵌入配置页实时预览并生成代码；不能插入脚本的编辑器也可以直接使用 iframe 地址。",
    "docs.integrateDirectBody":
      '脚本还支持 data-height、data-title 和 data-loading 参数；自行创建 iframe 时请保留 allow="clipboard-write"。',
    "docs.integrateSecurityHeading": "允许嵌入与 CSP",
    "docs.integrateSecurityBody":
      "在管理后台的系统设置中维护允许嵌入的域名。填写完整来源并用逗号分隔；* 允许任意网站，留空仅允许本站嵌入。",
    "docs.integrateCspLabel":
      "宿主页面如果启用了内容安全策略，需要允许当前 Doodlebook 域名作为脚本和 iframe 来源。",
    "docs.useHeading": "访客使用",
    "docs.useLead":
      "访客无需注册。绘画事件与未提交的草稿只保存在当前浏览器，发布后才会写入服务器。",
    "docs.useDrawHeading": "绘画与编辑",
    "docs.useDrawBody":
      "支持鼠标、触屏和触控笔；可切换工具、颜色与粗细，并使用撤销、重做和清空画布。",
    "docs.usePublishHeading": "填写并发布",
    "docs.usePublishBody":
      "填写昵称、可选邮箱、可选留言与个人网址。邮箱加密保存，不会出现在公开页面；填写了邮箱的作品会尝试用邮箱获取 Gravatar 头像，没填则使用昵称首字母头像。",
    "docs.useReplayHeading": "回放与点赞",
    "docs.useReplayBody":
      "作品详情保留完整绘画过程，可暂停、跳转进度和使用 2×/4×/8× 倍速；每位访客可点赞一次。",
    "docs.useShareHeading": "分享作品",
    "docs.useShareBody":
      "可以复制包含作品文字与链接的分享内容，或打开原图地址，分享最终画面与回放页面；「分享代码」可以复制一段 iframe 代码，粘贴到博客、markdown 文档等任何支持 HTML 的位置即可播放回放。",
    "docs.useMobileHeading": "移动端体验",
    "docs.useMobileBody":
      "画布、工具栏与作品列表均适配窄屏；作品列表会根据页面宽度自动分列，手机上单列展示。",
    "docs.useDraftHeading": "本地草稿",
    "docs.useDraftBody":
      "绘画、留言、昵称、邮箱和网址会保存在 IndexedDB 草稿中，刷新后可恢复。发布成功后只清除绘画和留言，昵称、邮箱和网址会保留供下一次使用。",
    "docs.adminHeading": "管理后台",
    "docs.adminLead":
      "管理员通过 /admin 登录后，可以维护作品、留言、站点设置、嵌入方式和数据备份。",
    "docs.adminWorksHeading": "作品与留言",
    "docs.adminWorksBody":
      "可按状态或关键词筛选作品，查看加密邮箱，编辑文字内容，并执行隐藏、恢复公开、恢复或删除。",
    "docs.adminSettingsHeading": "系统设置",
    "docs.adminSettingsBody":
      "可调整投稿开关、冷却时间、作品广场默认显示个数、画布尺寸、页面宽度、默认语言、允许嵌入的域名、主题颜色和站点文案；保存后立即应用到新请求。",
    "docs.adminBackupHeading": "完整备份与恢复",
    "docs.adminBackupBody":
      "数据备份会把作品、留言、设置、点赞，以及原图、缩略图、绘画过程和旧快照一起导出一个 JSON 文件。图片以 Base64 写入 objects 字段。",
    "docs.adminBackupStorageHeading": "妥善保存",
    "docs.adminBackupStorageBody":
      "备份文件包含站点完整内容，应离线加密保存并限制访问。媒体原始总量上限为 32 MB，最终 JSON 上限为 64 MB。",
    "docs.adminBackupRestoreBody":
      "导入时会完整校验文件与绘画记录；相同作品 ID 会覆盖，其他现有作品保留。恢复后的邮箱密文仍需原来的加密密钥才能解密。",
    "docs.adminLogsHeading": "操作日志",
    "docs.adminLogsBody":
      "登录、设置修改、作品状态变化、邮箱查看、备份操作及文件清理结果都会留下记录，便于排查问题。",
    "docs.tipsHeading": "常见问题",
    "docs.tipsLead":
      "部署和使用时最常见的问题通常来自投稿开关、人机验证、嵌入来源或上传大小。",
    "docs.userTipsLead": "使用画板时最常遇到的问题。",
    "docs.tipSubmissionsHeading": "访客提示“投稿暂未开放”",
    "docs.tipSubmissionsBody": "站点暂时关闭了投稿，稍后再来试试。",
    "docs.tipEmbedHeading": "嵌入后画板没有显示",
    "docs.tipEmbedBody":
      "检查宿主页面是否允许脚本和 iframe，并确认管理后台中的允许嵌入域名包含宿主站点来源。",
    "docs.tipUploadHeading": "发布时提示文件过大",
    "docs.tipUploadBody": "减少笔迹数量再发布，或者稍后重试。",
    "docs.tipSecurityHeading": "恢复备份后看不到历史邮箱",
    "docs.tipSecurityBody":
      "邮箱在备份中保持密文。恢复环境必须继续使用导出时同一份 EMAIL_ENCRYPTION_KEY。",
    "about.eyebrow": "关于",
    "about.heading": "关于 Doodlebook",
    "about.lead":
      "一个随手涂鸦、留下留言的小画板。画一幅画，写一句话，看看它是怎么被画出来的。",
    "about.siteHeading": "这个画板",
    "about.siteBody":
      "这里是 Doodlebook 在线画板：打开就能画，写下昵称和一句留言就能发布。每一笔都会被记录下来，之后谁都能回放它是怎么画出来的，也能点赞和分享。作品会出现在作品广场，画板还可以嵌进其他网站。",
    "about.siteNavHeading": "站点页面",
    "about.siteNavBoard": "画板",
    "about.siteNavGallery": "作品广场",
    "about.siteNavDocs": "使用帮助",
    "about.siteNavPrivacy": "隐私说明",
    "about.projectHeading": "这个项目",
    "about.projectBody":
      "Doodlebook 是一个在线涂鸦画板加留言墙：不用注册，打开就能画；发布时会保存完整绘画过程，之后任何人都可以回放它被画出来的每一步。画板只有一套通用主题，可以嵌进任何网页，明色暗色彩色背景都能用。整个站点可以直接部署在自己的 Cloudflare 账号上。",
    "about.authorHeading": "关于作者",
    "about.authorBody":
      "我是 J.sky，一个喜欢折腾技术和博客的独立开发者。平时写写代码、读读书，偶尔打打游戏、遛遛狗，把一些奇怪的想法和生活点滴记在碎言博客上。这个画板就是用碎言博客的角落搭起来的小玩具。",
    "about.linkBlog": "碎言博客",
    "about.sponsorHeading": "赞赏支持",
    "about.sponsorBody":
      "如果这个小站点让你觉得有趣，欢迎请我喝杯咖啡，或者给我家那位四脚吞金兽续点口粮。你的每一分打赏，都在阻止我转行去送外卖。大恩不言谢，祝你代码永无报错，摸鱼不被抓包！",
    "about.sponsorHint": "扫码赞赏，金额随意",
    "about.sponsorAlt": "赞赏码",
    "about.versionHeading": "版本与更新记录",
    "about.versionLead":
      "当前运行的版本和主要更新内容。每次发布新版本会在这里补充记录。",
    "about.versionCurrent": "当前版本",
    "footer.changelog": "更新记录",
    "notice.updated": "站点已更新到",
    "notice.viewChangelog": "查看更新内容",
    "notice.dismiss": "知道了",
    "privacy.eyebrow": "隐私",
    "privacy.heading": "隐私说明",
    "privacy.lead":
      "发布后，昵称、留言、作品图片、绘画回放和发布时间会对所有访客可见。",
    "privacy.savedHeading": "我们保存什么",
    "privacy.savedBody":
      "提交的邮箱会以应用层加密形式存储在服务器，不会公开。为免每次重复填写，昵称、邮箱和网址会保留在当前浏览器的 IndexedDB 草稿中；清除站点数据后它们会被删除。投稿与点赞限流只保存临时的密钥哈希 IP；投稿、点赞和管理后台的审计日志会记录访客 IP 地址与浏览器 User-Agent，仅在后台可见。",
    "privacy.anonymousHeading": "匿名创作",
    "privacy.anonymousBody":
      "Doodlebook 不要求注册。绘画过程中，坐标与事件只保存在当前浏览器；只有在提交作品时才上传到服务器。",
    "privacy.draftHeading": "本地草稿",
    "privacy.draftBody":
      "当前绘画和留言会保存在 IndexedDB 草稿中，刷新页面后可恢复。发布成功后只清除绘画和留言，昵称、邮箱和网址会保留在浏览器中供下一次创作使用，直到清除站点数据。",
    "notFound.eyebrow": "404",
    "notFound.heading": "这一页还是空白。",
    "notFound.lead": "也许这幅作品已被隐藏或删除。",
    "notFound.button": "回到画板",
    "embedBuilder.eyebrow": "嵌入",
    "embedBuilder.heading": "把画板嵌入你的网站。",
    "embedBuilder.lead":
      "选择显示内容和主题，复制一段代码，就能在博客或网站里使用画板和留言墙。",
    "embedBuilder.mode": "显示内容",
    "embedBuilder.modeFull": "画板 + 留言墙",
    "embedBuilder.modeCanvas": "仅画板",
    "embedBuilder.modeGallery": "仅留言墙",
    "embedBuilder.modeFullHelp":
      "同时显示绘画画板和公开留言墙，访客可以绘画、发布并浏览作品。",
    "embedBuilder.modeCanvasHelp":
      "只显示绘画画板和发布表单，不展示公开留言墙。",
    "embedBuilder.modeGalleryHelp":
      "只显示公开留言墙，适合嵌入文章或页面中展示已发布作品。",
    "embedBuilder.copy": "复制嵌入代码",
    "embedBuilder.copied": "嵌入代码已复制",
    "embedBuilder.copyFailed": "无法自动复制，请手动选择代码。",
    "embedBuilder.code": "嵌入代码",
    "embedBuilder.pointScript": "只需一段脚本，无需自行创建 iframe。",
    "embedBuilder.pointHeight": "会按内容自动调整高度。",
    "embedBuilder.pointTheme": "单一通用主题，浅色、深色、彩色背景都能用。",
    "embedBuilder.preview": "嵌入效果预览",
    "embedBuilder.previewTabsAria": "嵌入预览模式",
    "embedBuilder.previewFrameTitle": "Doodlebook 嵌入效果预览",
    "embedTest.eyebrow": "ASTRO IFRAME 测试",
    "embedTest.heading": "嵌入测试页",
    "embedTest.lead":
      "下方 iframe 通过受 origin 校验的 postMessage 自动调整高度。",
    "embedTest.frameTitle": "Doodlebook 嵌入式画板",
    "apiError.UNAUTHORIZED": "需要管理员身份验证。",
    "apiError.INVALID_CREDENTIALS": "用户名或密码错误。",
    "apiError.LOGIN_RATE_LIMITED": "登录失败次数过多，请稍后再试。",
    "apiError.ADMIN_AUTH_UNCONFIGURED": "服务器尚未配置管理员登录。",
    "apiError.NOT_FOUND": "请求的内容不存在。",
    "apiError.VALIDATION_ERROR": "部分内容或文件不符合要求。",
    "apiError.TURNSTILE_FAILED": "人机验证失败。",
    "apiError.TURNSTILE_REQUIRED": "请先完成人机验证。",
    "apiError.SUBMISSIONS_DISABLED": "投稿暂未开放。",
    "apiError.SUBMISSION_COOLDOWN": "请稍后再发布。",
    "apiError.EMAIL_ENCRYPTION_UNCONFIGURED": "邮箱加密尚未配置。",
    "apiError.STORAGE_UPLOAD_FAILED": "作品文件保存失败。",
    "apiError.DATABASE_WRITE_FAILED": "作品信息保存失败。",
    "apiError.RECORDING_TOO_LARGE": "绘画记录超过大小限制。",
    "apiError.PAYLOAD_TOO_LARGE": "上传内容过大。",
    "apiError.INVALID_FORM_DATA": "提交的表单无效。",
    "apiError.INVALID_CURSOR": "分页游标无效。",
    "apiError.RATE_LIMITED": "请求过于频繁，请稍后再试。",
    "apiError.BACKUP_MISSING_OBJECTS": "部分媒体文件缺失，无法生成完整备份。",
    "apiError.TURNSTILE_UNCONFIGURED": "Turnstile 已启用，但尚未配置密钥。",
    "apiError.WORK_PURGED": "作品文件已被清理，无法恢复该作品。",
    "apiError.WORK_PARTIALLY_PURGED": "部分作品文件已被清理，无法恢复该作品。",
    "apiError.CROSS_ORIGIN_ADMIN_REQUEST": "管理请求必须来自本站。",
    "apiError.SERVICE_UNAVAILABLE": "服务暂时不可用。",
    "apiError.METHOD_NOT_ALLOWED": "不支持该请求方法。",
    "apiError.INTERNAL_ERROR": "服务暂时无法完成请求。",
  },
} as const;
export type MessageKey = keyof (typeof messages)["zh-CN"];

/** 后台「页面文案」与内置默认完全相同时视为未定制。 */
export const isUnsetPageCopy = (field: string, value: string): boolean =>
  (messages["zh-CN"] as Record<string, string>)[field] === value;

export const getLocale = (): Locale => "zh-CN";

const interpolate = (
  template: string,
  variables: Record<string, string | number>,
): string =>
  template.replace(/\{([a-zA-Z0-9_]+)\}/gu, (match, name: string) =>
    name in variables ? String(variables[name]) : match,
  );

export const t = (
  key: MessageKey,
  variables: Record<string, string | number> = {},
): string => {
  const template = messages["zh-CN"][key] ?? (key as string);
  return interpolate(template, variables);
};

export const translateApiError = (code: string, fallback: string): string => {
  const key = `apiError.${code}` as MessageKey;
  return key in messages["zh-CN"] ? t(key) : fallback;
};

export const translateOptional = (key: string, fallback: string): string => {
  const candidate = key as MessageKey;
  return candidate in messages["zh-CN"] ? t(candidate) : fallback;
};

const parseAttributeTranslations = (
  value: string,
): Array<{ attribute: string; key: MessageKey }> =>
  value
    .split(";")
    .map((entry) => entry.trim())
    .filter(Boolean)
    .map((entry) => {
      const [attribute = "", key = ""] = entry.split(":", 2);
      return { attribute, key: key as MessageKey };
    })
    .filter(({ attribute, key }) => attribute && key in messages["zh-CN"]);

export const applyTranslations = (root: ParentNode = document): void => {
  for (const node of Array.from(root.querySelectorAll("[data-i18n]"))) {
    const element = node as HTMLElement;
    const key = element.dataset.i18n as MessageKey | undefined;
    if (key && key in messages["zh-CN"]) {
      element.textContent = t(key);
    }
  }

  for (const node of Array.from(root.querySelectorAll("[data-i18n-attr]"))) {
    const element = node as HTMLElement;
    for (const { attribute, key } of parseAttributeTranslations(
      element.dataset.i18nAttr ?? "",
    )) {
      element.setAttribute(attribute, t(key));
    }
  }

  const titleKey = document.documentElement.dataset.pageTitleKey as
    MessageKey | undefined;
  if (titleKey && titleKey in messages["zh-CN"]) {
    document.title = `${t(titleKey)} | Doodlebook`;
  }
};

export const initI18n = (): void => {
  document.documentElement.lang = "zh-CN";
  applyTranslations();
};
