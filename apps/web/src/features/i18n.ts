export type Locale = "en" | "zh-CN" | "zh-TW";

const LOCALE_STORAGE_KEY = "doodlebook.locale";
const messages = {
  en: {
    tagline: "Draw a little. Leave a memory.",
    "nav.gallery": "Gallery",
    "nav.embed": "Embed",
    "nav.privacy": "Privacy",
    "nav.admin": "Admin",
    "nav.primary": "Primary navigation",
    "nav.language": "Language",
    "meta.gallery": "Gallery",
    "meta.embed": "Embed",
    "meta.privacy": "Privacy",
    "meta.admin": "Admin",
    "meta.adminLogin": "Admin Login",
    "meta.notFound": "Not Found",
    "meta.embedTest": "Embed Integration Test",
    "home.eyebrow": "ONLINE DRAWING & REPLAY GUESTBOOK",
    "home.title": "Draw a little.",
    "home.lead":
      "Sketch a few lines, leave a message, and publish. Doodlebook keeps the creative process so every drawing can be played back.",
    "gallery.eyebrow": "COMMUNITY",
    "gallery.heading": "Gallery",
    "gallery.lead":
      "Every drawing has its own address and a creation process that can be replayed.",
    "gallery.title": "Latest doodles",
    "gallery.description":
      "Every drawing keeps the process from the first stroke to the final mark.",
    "gallery.loadMore": "Load more",
    "gallery.loading": "Loading works…",
    "gallery.loadingMore": "Loading more…",
    "gallery.emptyStatus": "No works yet. Leave the first mark.",
    "gallery.emptyCard": "The page is still blank.",
    "gallery.loadError": "Unable to load works.",
    "gallery.replay": "Replay",
    "gallery.viewAria": "View work: {title}",
    "gallery.altWithTitle": "{title}, by {author}",
    "gallery.alt": "A doodle by {author}",
    "gallery.likeAria": "Like this work, {count} likes",
    "gallery.likedAria": "Liked, {count} likes",
    "workbench.canvasAria": "{width} × {height} drawing canvas",
    "workbench.toolbarAria": "Drawing toolbar",
    "workbench.toolsAria": "Tools",
    "workbench.pen": "Pen",
    "workbench.eraser": "Eraser",
    "workbench.undo": "Undo",
    "workbench.redo": "Redo",
    "workbench.clear": "Clear",
    "workbench.clearTitle": "You will be asked to confirm",
    "workbench.colorsAria": "Brush colors",
    "workbench.colorPicker": "More colors",
    "workbench.paletteAria": "Color palette",
    "workbench.color.black": "Black",
    "workbench.color.white": "White",
    "workbench.size": "Size",
    "workbench.undoShortcut": "Undo",
    "workbench.or": "or",
    "workbench.redoShortcut": "Redo",
    "workbench.draftInitial": "Drafts are saved in this browser",
    "workbench.draftSaving": "Saving draft…",
    "workbench.draftSaved": "Draft saved automatically",
    "workbench.draftRestored": "Restored your previous draft",
    "workbench.draftCleanupFailed":
      "Draft cleanup failed, but the work was published",
    "workbench.submissionsClosed": "Submissions closed",
    "workbench.turnstileFailed": "Turnstile failed to load.",
    "workbench.configFailed": "Unable to load site configuration.",
    "workbench.publishing": "Publishing…",
    "workbench.emptyCanvas": "The canvas is empty. Add a few strokes first.",
    "workbench.submissionsDisabled": "Submissions are temporarily closed.",
    "workbench.recordingTooLarge":
      "The drawing recording is too large. Remove some strokes and try again.",
    "workbench.turnstileRequired": "Complete the human verification first.",
    "workbench.cooldown":
      "Please wait {seconds} seconds before publishing again.",
    "workbench.publishFailed": "Publishing failed. Please try again later.",
    "workbench.publishedLink": "Published. View the work",
    "form.title": "Title",
    "form.titlePlaceholder": "Give this drawing a name (optional)",
    "form.nickname": "Nickname",
    "form.nicknamePlaceholder": "What should we call you?",
    "form.description": "Message",
    "form.descriptionPlaceholder": "Leave a message (optional)",
    "form.email": "Email",
    "form.emailOptional": "required · never public",
    "form.emailPlaceholder": "Only for future contact; never shown publicly",
    "form.emailRequiredNote": "required · never public",
    "form.website": "Website",
    "form.websiteOptional": "optional",
    "form.websitePlaceholder": "https://example.com",
    "form.publish": "Publish",
    "clear.eyebrow": "CLEAR CANVAS",
    "clear.title": "Clear the whole drawing?",
    "clear.body":
      "Clearing is recorded as one history step and can still be undone.",
    "clear.cancel": "Cancel",
    "clear.confirm": "Clear",
    "clear.nativeConfirm":
      "Clear the whole drawing? You can still undo the action.",
    "detail.loading": "Loading work…",
    "detail.loadError": "Unable to load this work.",
    "detail.eyebrow": "A REPLAYABLE DOODLE",
    "detail.by": "By",
    "detail.messageInfo": "Message details",
    "detail.workTitle": "Title",
    "detail.message": "Message",
    "detail.visitorNickname": "Visitor nickname",
    "detail.website": "Website",
    "detail.archive": "Artwork details",
    "detail.moreInfo": "More information",
    "detail.noDescription": "No message was left.",
    "detail.published": "Published",
    "detail.drawingTime": "Drawing time",
    "detail.downloadOriginal": "Download Original",
    "detail.copyImage": "Copy Image",
    "detail.downloadShare": "Download Share Card",
    "detail.copyShare": "Copy Share Card",
    "detail.copyLink": "Copy Link",
    "detail.share": "Share",
    "detail.shareContentCopied": "Share text copied: title, message, and link.",
    "detail.shareContentCopyFailed":
      "Copy failed. Copy the address bar URL manually.",
    "detail.preparingImage": "Preparing image…",
    "detail.copyFallback": "Image copy is unavailable; downloading instead.",
    "detail.originalDownloading": "Original image download started.",
    "detail.originalCopied": "Original image copied.",
    "detail.shareDownloading": "Share card download started.",
    "detail.shareCopied": "Share card copied.",
    "detail.linkCopied": "Work link copied.",
    "detail.linkCopyFailed": "Copy failed. Copy the address bar URL manually.",
    "detail.downloadFailed": "Download failed.",
    "detail.copyFailed": "Copy failed.",
    "detail.imageFetchFailed": "Image download failed ({status}).",
    "detail.invalidUrl": "This work URL is invalid.",
    "replay.eyebrow": "DRAWING REPLAY",
    "replay.heading": "See how it was made",
    "replay.load": "Load replay",
    "replay.loading": "Loading replay…",
    "replay.retry": "Reload replay",
    "replay.loadingRecording": "Loading drawing recording…",
    "replay.ready": "Replay is ready. Press Play to begin.",
    "replay.loadFailed": "Unable to load the replay.",
    "replay.play": "Play",
    "replay.pause": "Pause",
    "replay.playAgain": "Play again",
    "replay.restart": "Restart",
    "replay.progress": "Playback progress",
    "replay.speed": "Speed",
    "replay.canvasAria": "Drawing replay canvas",
    "common.untitled": "Untitled doodle",
    "error.imageDecode": "Unable to decode the image.",
    "duration.seconds": "{seconds} sec",
    "duration.minutes": "{minutes} min {seconds} sec",
    "validation.nicknameRequired": "Nickname is required.",
    "validation.nicknameLength": "Nickname must be at most 30 characters.",
    "validation.titleLength": "Title must be at most 40 characters.",
    "validation.descriptionLength": "Message must be at most 300 characters.",
    "validation.emailInvalid": "Enter a valid email address.",
    "validation.emailRequired": "Email is required.",
    "validation.websiteInvalid": "Enter a valid http or https website.",
    "validation.controlCharacters": "Control characters are not allowed.",
    "admin.eyebrow": "ADMIN",
    "admin.heading": "Admin",
    "admin.lead": "Manage published works, messages, settings, and audit logs.",
    "admin.statsAria": "Overview statistics",
    "admin.stats.total": "All works",
    "admin.stats.today": "Added today",
    "admin.stats.published": "Published",
    "admin.stats.hidden": "Hidden",
    "admin.stats.deleted": "Deleted",
    "admin.tabsAria": "Admin sections",
    "admin.tab.works": "Works & messages",
    "admin.tab.settings": "Settings",
    "admin.tab.logs": "Audit logs",
    "admin.tab.embed": "Embed",
    "admin.back": "Back to admin",
    "admin.filter.status": "Status",
    "admin.filter.all": "All",
    "admin.filter.search": "Search nickname or message",
    "admin.filter.searchPlaceholder": "Enter keywords",
    "admin.filter.apply": "Filter",
    "admin.works.loading": "Loading works…",
    "admin.works.updating": "Updating work…",
    "admin.works.updated": "Work status updated.",
    "admin.works.empty": "No matching works.",
    "admin.works.deleting": "Deleting work…",
    "admin.works.deleteConfirm":
      "Delete this work? Its R2 files will also be cleaned up.",
    "admin.works.deleteSuccess": "Work deleted and files cleaned up.",
    "admin.works.deletePartial":
      "Work deleted, but some files could not be cleaned up. Retry later.",
    "admin.works.noDescription": "No message",
    "admin.works.view": "View",
    "admin.works.hide": "Hide",
    "admin.works.publish": "Publish again",
    "admin.works.restore": "Try restore",
    "admin.works.edit": "Edit",
    "admin.works.delete": "Delete",
    "admin.settings.loading": "Loading settings…",
    "admin.settings.saving": "Saving settings…",
    "admin.settings.saved": "Settings saved.",
    "admin.settings.submissions": "Enable submissions",
    "admin.settings.submissionsHelp":
      "When disabled, visitors cannot publish new works.",
    "admin.settings.turnstile": "Enable Turnstile",
    "admin.settings.turnstileHelp":
      "Submissions must pass server-side Cloudflare Turnstile verification.",
    "admin.settings.cooldown": "Submission cooldown (seconds)",
    "admin.settings.pageSize": "Works per page",
    "admin.settings.recordingBytes": "Recording limit (bytes)",
    "admin.settings.imageBytes": "Image file limit (bytes)",
    "admin.settings.canvasWidth": "Canvas width (px)",
    "admin.settings.canvasHeight": "Canvas height (px)",
    "admin.settings.canvasHelp":
      "Logical canvas size for new works. Existing works keep their original dimensions.",
    "admin.settings.pageTitle": "Page title",
    "admin.settings.pageWidth": "Page width (px)",
    "admin.settings.pageWidthHelp":
      "Sets the maximum width of the header, content, and footer. Available range: 320–1920.",
    "admin.settings.projectId": "Project identifier",
    "admin.settings.accentColor": "Accent colour",
    "admin.settings.accentColorHelp":
      "Enter a 6-digit hex colour such as #557694. The rest of the theme adapts automatically.",
    "admin.settings.borderColor": "Border colour",
    "admin.settings.borderColorHelp":
      "Enter a 6-digit hex colour such as #546474 for card borders and dividers.",
    "admin.settings.homeCopy": "Home copy",
    "admin.settings.homeCopyHelp":
      "Fields are prefilled with the current default text. Edit and save to customize them.",
    "admin.settings.homeEyebrow": "Top label",
    "admin.settings.homeTitle": "Main heading",
    "admin.settings.homeLead": "Home introduction",
    "admin.settings.galleryCopy": "Gallery copy",
    "admin.settings.galleryCopyHelp":
      "Fields are prefilled with the current default text. Edit and save to customize them.",
    "admin.settings.galleryEyebrow": "Top label",
    "admin.settings.galleryHeading": "Main heading",
    "admin.settings.galleryLead": "Page introduction",
    "admin.settings.galleryTitle": "Works section heading",
    "admin.settings.galleryDescription": "Works section description",
    "admin.pageCopy.title": "Shared copy",
    "admin.pageCopy.help":
      "Fields are prefilled with the current default text. Edit and save to customize them.",
    "admin.pageCopy.shared": "Shared text",
    "admin.settings.save": "Save settings",
    "admin.cleanup.help":
      "Failed R2 cleanups stay in the audit log and can be retried here.",
    "admin.cleanup.retry": "Retry cleanup",
    "admin.cleanup.running": "Retrying cleanup tasks…",
    "admin.cleanup.none": "There are no cleanup tasks to retry.",
    "admin.cleanup.retried": "Retried cleanup for {count} work item(s).",
    "admin.edit.eyebrow": "EDIT WORK",
    "admin.edit.heading": "Edit work text",
    "admin.edit.saving": "Saving work text…",
    "admin.edit.updated": "Work text updated.",
    "admin.edit.save": "Save changes",
    "admin.message.unauthorized":
      "Your admin session has expired. Please sign in again.",
    "admin.logout": "Log out",
    "admin.message.failed": "Request failed.",
    "admin.status.published": "Published",
    "admin.status.hidden": "Hidden",
    "admin.status.deleted": "Deleted",
    "admin.result.pending": "Pending",
    "admin.result.success": "Success",
    "admin.result.failed": "Failed",
    "admin.result.cancelled": "Cancelled",
    "admin.operation.cleanup_pending": "Cleanup",
    "admin.operation.update_work": "Update work",
    "admin.operation.change_status": "Change status",
    "admin.operation.restore_work": "Restore work",
    "admin.operation.update_settings": "Update settings",
    "login.eyebrow": "ACCESS",
    "login.heading": "Admin access",
    "login.lead": "Enter the administrator username and password.",
    "login.username": "Username",
    "login.password": "Password",
    "login.button": "Sign in",
    "login.submitting": "Signing in…",
    "login.failed": "Unable to sign in.",
    "privacy.eyebrow": "PRIVACY",
    "privacy.heading": "Privacy",
    "privacy.lead":
      "After publishing, the nickname, message, artwork, replay, and publication time are visible to all visitors.",
    "privacy.savedHeading": "What we store",
    "privacy.savedBody":
      "The required email is encrypted at the application layer and never appears publicly or in drafts. Likes store only a keyed IP hash for duplicate prevention, never the raw IP.",
    "privacy.anonymousHeading": "Anonymous drawing",
    "privacy.anonymousBody":
      "Doodlebook does not require registration. Coordinates and events stay in your browser while drawing and are uploaded only when you publish.",
    "privacy.draftHeading": "Local drafts",
    "privacy.draftBody":
      "The current drawing, message, and nickname are saved in IndexedDB and restored after refresh. The draft is cleared after publishing.",
    "notFound.eyebrow": "404",
    "notFound.heading": "This page is still blank.",
    "notFound.lead": "The work may have been hidden or deleted.",
    "notFound.button": "Back to canvas",
    "embedBuilder.eyebrow": "EMBED",
    "embedBuilder.heading": "Put the canvas on your site.",
    "embedBuilder.lead":
      "Choose a mode and copy one snippet to add the drawing board and guestbook to your blog or website.",
    "embedBuilder.mode": "What to show",
    "embedBuilder.modeFull": "Canvas + guestbook",
    "embedBuilder.modeCanvas": "Canvas only",
    "embedBuilder.modeGallery": "Guestbook only",
    "embedBuilder.modeFullHelp":
      "Shows the drawing canvas and public guestbook so visitors can draw, publish, and browse works.",
    "embedBuilder.modeCanvasHelp":
      "Shows only the drawing canvas and publishing form, without the public guestbook.",
    "embedBuilder.modeGalleryHelp":
      "Shows only the public guestbook for browsing published doodles.",
    "embedBuilder.copy": "Copy embed code",
    "embedBuilder.copied": "Embed code copied",
    "embedBuilder.copyFailed": "Unable to copy automatically; select the code.",
    "embedBuilder.code": "Embed code",
    "embedBuilder.pointScript":
      "Use one script instead of creating an iframe yourself.",
    "embedBuilder.pointHeight": "Height adjusts automatically to the content.",
    "embedBuilder.pointTheme":
      "One universal theme that works on light, dark, and coloured backgrounds.",
    "embedBuilder.preview": "Embed preview",
    "embedBuilder.previewTabsAria": "Embed preview modes",
    "embedBuilder.previewFrameTitle": "Doodlebook embed preview",
    "embedTest.eyebrow": "ASTRO IFRAME TEST",
    "embedTest.heading": "Embed test page",
    "embedTest.lead":
      "The iframe below resizes automatically through origin-checked postMessage.",
    "embedTest.frameTitle": "Doodlebook embedded drawing board",
    "apiError.UNAUTHORIZED": "Authentication is required.",
    "apiError.INVALID_CREDENTIALS": "The username or password is incorrect.",
    "apiError.LOGIN_RATE_LIMITED":
      "Too many failed login attempts. Please wait before trying again.",
    "apiError.ADMIN_AUTH_UNCONFIGURED":
      "Admin login is not configured on the server.",
    "apiError.NOT_FOUND": "Not found.",
    "apiError.VALIDATION_ERROR": "Some fields or files are invalid.",
    "apiError.TURNSTILE_FAILED": "Human verification failed.",
    "apiError.TURNSTILE_REQUIRED": "Complete the human verification first.",
    "apiError.SUBMISSIONS_DISABLED": "Submissions are temporarily closed.",
    "apiError.SUBMISSION_COOLDOWN": "Please wait before publishing again.",
    "apiError.EMAIL_ENCRYPTION_UNCONFIGURED":
      "Email storage is not configured.",
    "apiError.STORAGE_UPLOAD_FAILED": "Unable to store the artwork files.",
    "apiError.DATABASE_WRITE_FAILED": "Unable to save the work metadata.",
    "apiError.RECORDING_TOO_LARGE": "The drawing recording is too large.",
    "apiError.PAYLOAD_TOO_LARGE": "The upload is too large.",
    "apiError.INVALID_FORM_DATA": "The submitted form is invalid.",
    "apiError.INVALID_CURSOR": "The pagination cursor is invalid.",
    "apiError.WORK_PARTIALLY_PURGED":
      "Some artwork files were already removed and this work cannot be restored.",
    "apiError.CROSS_ORIGIN_ADMIN_REQUEST":
      "Admin requests must come from this site.",
    "apiError.SERVICE_UNAVAILABLE": "The service is temporarily unavailable.",
    "apiError.METHOD_NOT_ALLOWED": "This request method is not supported.",
    "apiError.INTERNAL_ERROR": "The service could not complete the request.",
  },
  "zh-CN": {
    tagline: "画一点，留一段记忆。",
    "nav.gallery": "作品广场",
    "nav.embed": "嵌入",
    "nav.privacy": "隐私",
    "nav.admin": "管理",
    "nav.primary": "主导航",
    "nav.language": "语言",
    "meta.gallery": "作品广场",
    "meta.embed": "嵌入",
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
    "form.emailOptional": "必填 · 不会公开",
    "form.emailPlaceholder": "仅用于后续联系，不会公开展示",
    "form.emailRequiredNote": "必填 · 不会公开",
    "form.website": "网址",
    "form.websiteOptional": "选填",
    "form.websitePlaceholder": "https://example.com",
    "form.publish": "发布",
    "clear.eyebrow": "清空画布",
    "clear.title": "清空整幅画？",
    "clear.body": "清空会作为一步历史操作记录，仍可以通过撤销恢复。",
    "clear.cancel": "取消",
    "clear.confirm": "清空",
    "clear.nativeConfirm": "确定清空整幅画吗？清空后仍可撤销。",
    "detail.loading": "正在加载作品…",
    "detail.loadError": "作品加载失败。",
    "detail.eyebrow": "一幅可以回放的涂鸦",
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
    "detail.share": "分享",
    "detail.shareContentCopied": "已复制标题、留言和链接。",
    "detail.shareContentCopyFailed": "复制失败，请手动复制地址栏链接。",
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
    "replay.canvasAria": "绘画回放画布",
    "common.untitled": "未命名涂鸦",
    "error.imageDecode": "图片解析失败。",
    "duration.seconds": "{seconds} 秒",
    "duration.minutes": "{minutes} 分 {seconds} 秒",
    "validation.nicknameRequired": "请填写昵称。",
    "validation.nicknameLength": "昵称最多 30 个字符。",
    "validation.titleLength": "标题最多 40 个字符。",
    "validation.descriptionLength": "留言最多 300 个字符。",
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
    "admin.stats.hidden": "隐藏",
    "admin.stats.deleted": "已删除",
    "admin.tabsAria": "管理模块",
    "admin.tab.works": "作品与留言",
    "admin.tab.settings": "系统设置",
    "admin.tab.logs": "操作日志",
    "admin.tab.embed": "嵌入",
    "admin.back": "返回管理后台",
    "admin.filter.status": "状态",
    "admin.filter.all": "全部",
    "admin.filter.search": "搜索昵称或留言",
    "admin.filter.searchPlaceholder": "输入关键词",
    "admin.filter.apply": "筛选",
    "admin.works.loading": "正在加载作品…",
    "admin.works.updating": "正在更新作品…",
    "admin.works.updated": "作品状态已更新。",
    "admin.works.empty": "没有匹配的作品。",
    "admin.works.deleting": "正在删除作品…",
    "admin.works.deleteConfirm":
      "确定删除这幅作品吗？删除后会尝试清理 R2 文件。",
    "admin.works.deleteSuccess": "作品已删除，文件清理完成。",
    "admin.works.deletePartial": "作品已删除，但部分文件清理失败，可稍后重试。",
    "admin.works.noDescription": "没有留言",
    "admin.works.view": "查看",
    "admin.works.hide": "隐藏",
    "admin.works.publish": "恢复公开",
    "admin.works.restore": "尝试恢复",
    "admin.works.edit": "编辑",
    "admin.works.delete": "删除",
    "admin.settings.loading": "正在加载设置…",
    "admin.settings.saving": "正在保存设置…",
    "admin.settings.saved": "设置已保存。",
    "admin.settings.submissions": "开放投稿",
    "admin.settings.submissionsHelp": "关闭后访客暂时无法发布新作品。",
    "admin.settings.turnstile": "启用 Turnstile",
    "admin.settings.turnstileHelp":
      "提交时必须通过 Cloudflare Turnstile 服务端验证。",
    "admin.settings.cooldown": "投稿冷却（秒）",
    "admin.settings.pageSize": "每页作品数",
    "admin.settings.recordingBytes": "绘画记录上限（字节）",
    "admin.settings.imageBytes": "图片文件上限（字节）",
    "admin.settings.canvasWidth": "画布宽度（像素）",
    "admin.settings.canvasHeight": "画布高度（像素）",
    "admin.settings.canvasHelp":
      "控制新作品的逻辑画布尺寸；已有作品继续使用各自原始尺寸。",
    "admin.settings.pageTitle": "页面标题",
    "admin.settings.pageWidth": "页面宽度（像素）",
    "admin.settings.pageWidthHelp":
      "控制页头、正文和页脚的最大宽度，可设置为 320–1920。",
    "admin.settings.projectId": "项目标识",
    "admin.settings.accentColor": "主色",
    "admin.settings.accentColorHelp":
      "填写 6 位十六进制颜色值，如 #557694。其余样式会跟随主色自动适配。",
    "admin.settings.borderColor": "边线色",
    "admin.settings.borderColorHelp":
      "填写 6 位十六进制颜色值，如 #546474，用于卡片边框和分割线。",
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
    "login.eyebrow": "访问控制",
    "login.heading": "管理员入口",
    "login.lead": "请输入管理员用户名和密码。",
    "login.username": "用户名",
    "login.password": "密码",
    "login.button": "登录",
    "login.submitting": "正在登录…",
    "login.failed": "登录失败。",
    "privacy.eyebrow": "隐私",
    "privacy.heading": "隐私说明",
    "privacy.lead":
      "发布后，昵称、留言、作品图片、绘画回放和发布时间会对所有访客可见。",
    "privacy.savedHeading": "我们保存什么",
    "privacy.savedBody":
      "邮箱以应用层加密形式存储，不会公开或进入草稿。点赞仅保存经过密钥哈希的 IP 用于限制重复点赞，不保存原始 IP。",
    "privacy.anonymousHeading": "匿名创作",
    "privacy.anonymousBody":
      "Doodlebook 不要求注册。绘画过程中，坐标与事件只保存在当前浏览器；只有在提交作品时才上传到服务器。",
    "privacy.draftHeading": "本地草稿",
    "privacy.draftBody":
      "当前绘画、留言和昵称会保存在 IndexedDB，刷新页面后可恢复。发布成功后草稿会被清除。",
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
    "apiError.WORK_PARTIALLY_PURGED": "部分作品文件已被清理，无法恢复该作品。",
    "apiError.CROSS_ORIGIN_ADMIN_REQUEST": "管理请求必须来自本站。",
    "apiError.SERVICE_UNAVAILABLE": "服务暂时不可用。",
    "apiError.METHOD_NOT_ALLOWED": "不支持该请求方法。",
    "apiError.INTERNAL_ERROR": "服务暂时无法完成请求。",
  },
  "zh-TW": {
    tagline: "畫一點，留一段記憶。",
    "nav.gallery": "作品廣場",
    "nav.embed": "嵌入",
    "nav.privacy": "隱私",
    "nav.admin": "管理",
    "nav.primary": "主導覽",
    "nav.language": "語言",
    "meta.gallery": "作品廣場",
    "meta.embed": "嵌入",
    "meta.privacy": "隱私說明",
    "meta.admin": "管理後台",
    "meta.adminLogin": "管理員入口",
    "meta.notFound": "找不到頁面",
    "meta.embedTest": "嵌入整合測試",
    "home.eyebrow": "線上繪畫與回放留言簿",
    "home.title": "隨手畫幾筆。",
    "home.lead":
      "畫幾筆，寫一句，發布。Doodlebook 會保留創作過程，讓畫作也能重新播放。",
    "gallery.eyebrow": "社群",
    "gallery.heading": "作品廣場",
    "gallery.lead": "每一幅畫都有獨立網址，也可以重新播放創作過程。",
    "gallery.title": "最新塗鴉",
    "gallery.description": "每一張畫，都保留從第一筆到完成的過程。",
    "gallery.loadMore": "載入更多",
    "gallery.loading": "正在載入作品…",
    "gallery.loadingMore": "正在載入更多…",
    "gallery.emptyStatus": "這裡還沒有作品，畫下第一筆吧。",
    "gallery.emptyCard": "這一頁還是空白。",
    "gallery.loadError": "作品載入失敗。",
    "gallery.replay": "回放",
    "gallery.viewAria": "檢視作品：{title}",
    "gallery.altWithTitle": "{title}，作者 {author}",
    "gallery.alt": "{author} 的塗鴉作品",
    "gallery.likeAria": "按讚，目前 {count} 個讚",
    "gallery.likedAria": "已按讚，目前 {count} 個讚",
    "workbench.canvasAria": "{width} × {height} 繪畫畫布",
    "workbench.toolbarAria": "繪畫工具列",
    "workbench.toolsAria": "工具",
    "workbench.pen": "畫筆",
    "workbench.eraser": "橡皮擦",
    "workbench.undo": "復原",
    "workbench.redo": "重做",
    "workbench.clear": "清除",
    "workbench.clearTitle": "清除前會再次確認",
    "workbench.colorsAria": "畫筆顏色",
    "workbench.colorPicker": "更多顏色",
    "workbench.paletteAria": "顏色色板",
    "workbench.color.black": "黑色",
    "workbench.color.white": "白色",
    "workbench.size": "粗細",
    "workbench.undoShortcut": "復原",
    "workbench.or": "或",
    "workbench.redoShortcut": "重做",
    "workbench.draftInitial": "草稿會儲存在此瀏覽器",
    "workbench.draftSaving": "正在儲存草稿…",
    "workbench.draftSaved": "草稿已自動儲存",
    "workbench.draftRestored": "已還原上次草稿",
    "workbench.draftCleanupFailed": "草稿清理失敗，但作品已發布",
    "workbench.submissionsClosed": "投稿暫未開放",
    "workbench.turnstileFailed": "Turnstile 載入失敗。",
    "workbench.configFailed": "系統設定載入失敗。",
    "workbench.publishing": "正在發布…",
    "workbench.emptyCanvas": "畫布還是空的，請先留下幾筆。",
    "workbench.submissionsDisabled": "投稿暫未開放。",
    "workbench.recordingTooLarge": "繪畫紀錄超過大小限制，請減少筆跡後重試。",
    "workbench.turnstileRequired": "請先完成人機驗證。",
    "workbench.cooldown": "請等待 {seconds} 秒後再發布。",
    "workbench.publishFailed": "發布失敗，請稍後重試。",
    "workbench.publishedLink": "作品已發布，檢視詳情",
    "form.title": "標題",
    "form.titlePlaceholder": "給這幅畫一個名字（選填）",
    "form.nickname": "暱稱",
    "form.nicknamePlaceholder": "如何稱呼你",
    "form.description": "留言",
    "form.descriptionPlaceholder": "寫下一句想留下的話（選填）",
    "form.email": "電子郵件",
    "form.emailOptional": "必填 · 不會公開",
    "form.emailPlaceholder": "僅用於後續聯絡，不會公開顯示",
    "form.emailRequiredNote": "必填 · 不會公開",
    "form.website": "網址",
    "form.websiteOptional": "選填",
    "form.websitePlaceholder": "https://example.com",
    "form.publish": "發布",
    "clear.eyebrow": "清除畫布",
    "clear.title": "清除整幅畫？",
    "clear.body": "清除會作為一步歷史操作記錄，仍可使用復原還原。",
    "clear.cancel": "取消",
    "clear.confirm": "清除",
    "clear.nativeConfirm": "確定清除整幅畫嗎？清除後仍可復原。",
    "detail.loading": "正在載入作品…",
    "detail.loadError": "作品載入失敗。",
    "detail.eyebrow": "一幅可以回放的塗鴉",
    "detail.by": "作者",
    "detail.messageInfo": "留言資訊",
    "detail.workTitle": "標題",
    "detail.message": "留言",
    "detail.visitorNickname": "訪客暱稱",
    "detail.website": "網站",
    "detail.archive": "作品資訊",
    "detail.moreInfo": "其他資訊",
    "detail.noDescription": "沒有留下留言。",
    "detail.published": "發布時間",
    "detail.drawingTime": "繪畫時長",
    "detail.downloadOriginal": "下載原圖",
    "detail.copyImage": "複製圖片",
    "detail.downloadShare": "下載分享卡片",
    "detail.copyShare": "複製分享卡片",
    "detail.copyLink": "複製連結",
    "detail.share": "分享",
    "detail.shareContentCopied": "已複製標題、留言和連結。",
    "detail.shareContentCopyFailed": "複製失敗，請手動複製網址列連結。",
    "detail.preparingImage": "正在準備圖片…",
    "detail.copyFallback": "目前瀏覽器不支援複製圖片，已改為下載。",
    "detail.originalDownloading": "原圖已開始下載。",
    "detail.originalCopied": "原圖已複製。",
    "detail.shareDownloading": "分享卡片已開始下載。",
    "detail.shareCopied": "分享卡片已複製。",
    "detail.linkCopied": "作品連結已複製。",
    "detail.linkCopyFailed": "複製失敗，請手動複製網址列連結。",
    "detail.downloadFailed": "下載失敗。",
    "detail.copyFailed": "複製失敗。",
    "detail.imageFetchFailed": "圖片下載失敗（{status}）。",
    "detail.invalidUrl": "作品網址無效。",
    "replay.eyebrow": "繪畫回放",
    "replay.heading": "看它如何被畫出來",
    "replay.load": "載入回放",
    "replay.loading": "正在載入回放…",
    "replay.retry": "重新載入回放",
    "replay.loadingRecording": "正在載入繪畫紀錄…",
    "replay.ready": "回放已準備好，點擊播放開始。",
    "replay.loadFailed": "回放載入失敗。",
    "replay.play": "播放",
    "replay.pause": "暫停",
    "replay.playAgain": "再次播放",
    "replay.restart": "重新開始",
    "replay.progress": "回放進度",
    "replay.speed": "速度",
    "replay.canvasAria": "繪畫回放畫布",
    "common.untitled": "未命名塗鴉",
    "error.imageDecode": "圖片解析失敗。",
    "duration.seconds": "{seconds} 秒",
    "duration.minutes": "{minutes} 分 {seconds} 秒",
    "validation.nicknameRequired": "請填寫暱稱。",
    "validation.nicknameLength": "暱稱最多 30 個字元。",
    "validation.titleLength": "標題最多 40 個字元。",
    "validation.descriptionLength": "留言最多 300 個字元。",
    "validation.emailInvalid": "請輸入有效的電子郵件地址。",
    "validation.emailRequired": "請填寫電子郵件。",
    "validation.websiteInvalid": "請輸入有效的 http 或 https 網址。",
    "validation.controlCharacters": "不能包含控制字元。",
    "admin.eyebrow": "管理",
    "admin.heading": "管理後台",
    "admin.lead": "管理公開作品、留言、系統設定與操作紀錄。",
    "admin.statsAria": "資料概覽",
    "admin.stats.total": "全部作品",
    "admin.stats.today": "今日新增",
    "admin.stats.published": "公開",
    "admin.stats.hidden": "隱藏",
    "admin.stats.deleted": "已刪除",
    "admin.tabsAria": "管理模組",
    "admin.tab.works": "作品與留言",
    "admin.tab.settings": "系統設定",
    "admin.tab.logs": "操作紀錄",
    "admin.tab.embed": "嵌入",
    "admin.back": "返回管理後台",
    "admin.filter.status": "狀態",
    "admin.filter.all": "全部",
    "admin.filter.search": "搜尋暱稱或留言",
    "admin.filter.searchPlaceholder": "輸入關鍵字",
    "admin.filter.apply": "篩選",
    "admin.works.loading": "正在載入作品…",
    "admin.works.updating": "正在更新作品…",
    "admin.works.updated": "作品狀態已更新。",
    "admin.works.empty": "沒有符合的作品。",
    "admin.works.deleting": "正在刪除作品…",
    "admin.works.deleteConfirm":
      "確定刪除這幅作品嗎？刪除後會嘗試清理 R2 檔案。",
    "admin.works.deleteSuccess": "作品已刪除，檔案清理完成。",
    "admin.works.deletePartial": "作品已刪除，但部分檔案清理失敗，可稍後重試。",
    "admin.works.noDescription": "沒有留言",
    "admin.works.view": "檢視",
    "admin.works.hide": "隱藏",
    "admin.works.publish": "恢復公開",
    "admin.works.restore": "嘗試恢復",
    "admin.works.edit": "編輯",
    "admin.works.delete": "刪除",
    "admin.settings.loading": "正在載入設定…",
    "admin.settings.saving": "正在儲存設定…",
    "admin.settings.saved": "設定已儲存。",
    "admin.settings.submissions": "開放投稿",
    "admin.settings.submissionsHelp": "關閉後訪客暫時無法發布新作品。",
    "admin.settings.turnstile": "啟用 Turnstile",
    "admin.settings.turnstileHelp":
      "提交時必須通過 Cloudflare Turnstile 伺服器端驗證。",
    "admin.settings.cooldown": "投稿冷卻（秒）",
    "admin.settings.pageSize": "每頁作品數",
    "admin.settings.recordingBytes": "繪畫紀錄上限（位元組）",
    "admin.settings.imageBytes": "圖片檔案上限（位元組）",
    "admin.settings.canvasWidth": "畫布寬度（像素）",
    "admin.settings.canvasHeight": "畫布高度（像素）",
    "admin.settings.canvasHelp":
      "控制新作品的邏輯畫布尺寸；既有作品繼續使用各自原始尺寸。",
    "admin.settings.pageTitle": "頁面標題",
    "admin.settings.pageWidth": "頁面寬度（像素）",
    "admin.settings.pageWidthHelp":
      "控制頁首、正文和頁尾的最大寬度，可設定為 320–1920。",
    "admin.settings.projectId": "專案識別碼",
    "admin.settings.accentColor": "主色",
    "admin.settings.accentColorHelp":
      "填寫 6 位十六進位顏色值，如 #557694。其餘樣式會跟隨主色自動適配。",
    "admin.settings.borderColor": "邊線色",
    "admin.settings.borderColorHelp":
      "填寫 6 位十六進位顏色值，如 #546474，用於卡片邊框和分隔線。",
    "admin.settings.homeCopy": "首頁文案",
    "admin.settings.homeCopyHelp": "表單會讀取目前預設文案，可直接修改並儲存。",
    "admin.settings.homeEyebrow": "頂部標籤",
    "admin.settings.homeTitle": "主標題",
    "admin.settings.homeLead": "首頁介紹",
    "admin.settings.galleryCopy": "作品廣場文案",
    "admin.settings.galleryCopyHelp":
      "表單會讀取目前預設文案，可直接修改並儲存。",
    "admin.settings.galleryEyebrow": "頂部標籤",
    "admin.settings.galleryHeading": "主標題",
    "admin.settings.galleryLead": "頁面介紹",
    "admin.settings.galleryTitle": "作品區標題",
    "admin.settings.galleryDescription": "作品區說明",
    "admin.pageCopy.title": "通用文案",
    "admin.pageCopy.help": "表單會讀取目前預設文案，可直接修改並儲存。",
    "admin.pageCopy.shared": "通用文字",
    "admin.settings.save": "儲存設定",
    "admin.cleanup.help": "R2 清理失敗的工作會保留在操作紀錄中，可在此重試。",
    "admin.cleanup.retry": "重試清理",
    "admin.cleanup.running": "正在重試清理工作…",
    "admin.cleanup.none": "沒有待重試的清理工作。",
    "admin.cleanup.retried": "已重試 {count} 個清理工作。",
    "admin.edit.eyebrow": "編輯作品",
    "admin.edit.heading": "編輯作品文字",
    "admin.edit.saving": "正在儲存作品文字…",
    "admin.edit.updated": "作品文字已更新。",
    "admin.edit.save": "儲存修改",
    "admin.message.unauthorized": "管理員工作階段已過期，請重新登入。",
    "admin.logout": "登出",
    "admin.message.failed": "請求失敗。",
    "admin.status.published": "公開",
    "admin.status.hidden": "隱藏",
    "admin.status.deleted": "已刪除",
    "admin.result.pending": "等待中",
    "admin.result.success": "成功",
    "admin.result.failed": "失敗",
    "admin.result.cancelled": "已取消",
    "admin.operation.cleanup_pending": "檔案清理",
    "admin.operation.update_work": "更新作品",
    "admin.operation.change_status": "修改狀態",
    "admin.operation.restore_work": "恢復作品",
    "admin.operation.update_settings": "更新設定",
    "login.eyebrow": "存取控制",
    "login.heading": "管理員入口",
    "login.lead": "請輸入管理員使用者名稱和密碼。",
    "login.username": "使用者名稱",
    "login.password": "密碼",
    "login.button": "登入",
    "login.submitting": "正在登入…",
    "login.failed": "登入失敗。",
    "privacy.eyebrow": "隱私",
    "privacy.heading": "隱私說明",
    "privacy.lead":
      "發布後，暱稱、留言、作品圖片、繪畫回放和發布時間會對所有訪客可見。",
    "privacy.savedHeading": "我們儲存什麼",
    "privacy.savedBody":
      "電子郵件以應用層加密形式保存，不會公開或進入草稿。按讚僅保存經過密鑰雜湊的 IP 用於限制重複按讚，不保存原始 IP。",
    "privacy.anonymousHeading": "匿名創作",
    "privacy.anonymousBody":
      "Doodlebook 不要求註冊。繪畫過程中，座標與事件只儲存在目前瀏覽器；只有在提交作品時才上傳到伺服器。",
    "privacy.draftHeading": "本機草稿",
    "privacy.draftBody":
      "目前的繪畫、留言和暱稱會儲存在 IndexedDB，重新整理頁面後可還原。發布成功後草稿會被清除。",
    "notFound.eyebrow": "404",
    "notFound.heading": "這一頁還是空白。",
    "notFound.lead": "也許這幅作品已被隱藏或刪除。",
    "notFound.button": "回到畫板",
    "embedBuilder.eyebrow": "嵌入",
    "embedBuilder.heading": "把畫板嵌入你的網站。",
    "embedBuilder.lead":
      "選擇顯示內容和主題，複製一段程式碼，就能在部落格或網站裡使用畫板和留言牆。",
    "embedBuilder.mode": "顯示內容",
    "embedBuilder.modeFull": "畫板 + 留言牆",
    "embedBuilder.modeCanvas": "僅畫板",
    "embedBuilder.modeGallery": "僅留言牆",
    "embedBuilder.modeFullHelp":
      "同時顯示繪畫畫板和公開留言牆，訪客可以繪畫、發布並瀏覽作品。",
    "embedBuilder.modeCanvasHelp":
      "只顯示繪畫畫板和發布表單，不展示公開留言牆。",
    "embedBuilder.modeGalleryHelp":
      "只顯示公開留言牆，適合嵌入文章或頁面中展示已發布作品。",
    "embedBuilder.copy": "複製嵌入程式碼",
    "embedBuilder.copied": "嵌入程式碼已複製",
    "embedBuilder.copyFailed": "無法自動複製，請手動選取程式碼。",
    "embedBuilder.code": "嵌入程式碼",
    "embedBuilder.pointScript": "只需一段指令碼，無需自行建立 iframe。",
    "embedBuilder.pointHeight": "會依內容自動調整高度。",
    "embedBuilder.pointTheme": "單一通用主題，淺色、深色、彩色背景都能用。",
    "embedBuilder.preview": "嵌入效果預覽",
    "embedBuilder.previewTabsAria": "嵌入預覽模式",
    "embedBuilder.previewFrameTitle": "Doodlebook 嵌入效果預覽",
    "embedTest.eyebrow": "ASTRO IFRAME 測試",
    "embedTest.heading": "嵌入測試頁",
    "embedTest.lead":
      "下方 iframe 透過受 origin 驗證的 postMessage 自動調整高度。",
    "embedTest.frameTitle": "Doodlebook 嵌入式畫板",
    "apiError.UNAUTHORIZED": "需要管理員身分驗證。",
    "apiError.INVALID_CREDENTIALS": "使用者名稱或密碼錯誤。",
    "apiError.LOGIN_RATE_LIMITED": "登入失敗次數過多，請稍後再試。",
    "apiError.ADMIN_AUTH_UNCONFIGURED": "伺服器尚未設定管理員登入。",
    "apiError.NOT_FOUND": "請求的內容不存在。",
    "apiError.VALIDATION_ERROR": "部分內容或檔案不符合要求。",
    "apiError.TURNSTILE_FAILED": "人機驗證失敗。",
    "apiError.TURNSTILE_REQUIRED": "請先完成人機驗證。",
    "apiError.SUBMISSIONS_DISABLED": "投稿暫未開放。",
    "apiError.SUBMISSION_COOLDOWN": "請稍後再發布。",
    "apiError.EMAIL_ENCRYPTION_UNCONFIGURED": "電子郵件加密尚未設定。",
    "apiError.STORAGE_UPLOAD_FAILED": "作品檔案儲存失敗。",
    "apiError.DATABASE_WRITE_FAILED": "作品資訊儲存失敗。",
    "apiError.RECORDING_TOO_LARGE": "繪畫紀錄超過大小限制。",
    "apiError.PAYLOAD_TOO_LARGE": "上傳內容過大。",
    "apiError.INVALID_FORM_DATA": "提交的表單無效。",
    "apiError.INVALID_CURSOR": "分頁游標無效。",
    "apiError.WORK_PARTIALLY_PURGED": "部分作品檔案已被清理，無法還原該作品。",
    "apiError.CROSS_ORIGIN_ADMIN_REQUEST": "管理請求必須來自本站。",
    "apiError.SERVICE_UNAVAILABLE": "服務暫時無法使用。",
    "apiError.METHOD_NOT_ALLOWED": "不支援該請求方法。",
    "apiError.INTERNAL_ERROR": "服務暫時無法完成請求。",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];

const SUPPORTED_LOCALES: Locale[] = ["en", "zh-CN", "zh-TW"];
const beforeReloadTasks = new Set<() => Promise<unknown>>();

export const onBeforeLocaleReload = (
  task: () => Promise<unknown>,
): (() => void) => {
  beforeReloadTasks.add(task);
  return () => beforeReloadTasks.delete(task);
};

const normalizeLocale = (value: string | null | undefined): Locale | null => {
  if (!value) {
    return null;
  }
  const normalized = value.toLowerCase();
  if (normalized === "en" || normalized.startsWith("en-")) {
    return "en";
  }
  if (
    normalized === "zh-tw" ||
    normalized === "zh-hk" ||
    normalized === "zh-mo" ||
    normalized.includes("hant")
  ) {
    return "zh-TW";
  }
  if (normalized === "zh" || normalized.startsWith("zh-")) {
    return "zh-CN";
  }
  return null;
};

export const getLocale = (): Locale => {
  if (typeof document !== "undefined") {
    const datasetLocale = normalizeLocale(
      document.documentElement.dataset.locale,
    );
    if (datasetLocale) {
      return datasetLocale;
    }
  }

  if (typeof localStorage !== "undefined") {
    const stored = normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY));
    if (stored) {
      return stored;
    }
  }

  if (typeof document !== "undefined") {
    for (const part of document.cookie.split(";")) {
      const [name, ...value] = part.trim().split("=");
      if (name === "doodlebook_locale") {
        const cookieLocale = normalizeLocale(
          decodeURIComponent(value.join("=")),
        );
        if (cookieLocale) {
          return cookieLocale;
        }
      }
    }
  }

  if (typeof navigator !== "undefined") {
    for (const language of navigator.languages ?? [navigator.language]) {
      const detected = normalizeLocale(language);
      if (detected) {
        return detected;
      }
    }
  }

  return "zh-CN";
};

export const setLocale = (locale: Locale, reload = true): void => {
  if (!SUPPORTED_LOCALES.includes(locale)) {
    return;
  }
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Private browsing may disable local storage.
  }
  document.cookie = `doodlebook_locale=${encodeURIComponent(
    locale,
  )}; Path=/; Max-Age=31536000; SameSite=Lax`;
  document.documentElement.dataset.locale = locale;
  document.documentElement.lang = locale;
  if (reload) {
    void Promise.allSettled(
      Array.from(beforeReloadTasks, (task) => Promise.resolve().then(task)),
    ).finally(() => location.reload());
  }
};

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
  const locale = getLocale();
  const template = messages[locale][key] ?? messages.en[key] ?? (key as string);
  return interpolate(template, variables);
};

export const translateApiError = (code: string, fallback: string): string => {
  const key = `apiError.${code}` as MessageKey;
  return key in messages.en ? t(key) : fallback;
};

export const translateOptional = (key: string, fallback: string): string => {
  const candidate = key as MessageKey;
  return candidate in messages.en ? t(candidate) : fallback;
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
      return {
        attribute,
        key: key as MessageKey,
      };
    })
    .filter(({ attribute, key }) => attribute && key in messages.en);

export const applyTranslations = (root: ParentNode = document): void => {
  for (const node of Array.from(root.querySelectorAll("[data-i18n]"))) {
    const element = node as HTMLElement;
    const key = element.dataset.i18n as MessageKey | undefined;
    if (key && key in messages.en) {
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
  if (titleKey && titleKey in messages.en) {
    document.title = `${t(titleKey)} | Doodlebook`;
  }
};

export const initI18n = (): void => {
  const locale = getLocale();
  document.documentElement.dataset.locale = locale;
  document.documentElement.lang = locale;
  applyTranslations();

  for (const node of Array.from(
    document.querySelectorAll("[data-locale-select]"),
  )) {
    const select = node as unknown as HTMLSelectElement;
    select.value = locale;
    select.addEventListener("change", () => {
      setLocale(select.value as Locale);
    });
  }
};
