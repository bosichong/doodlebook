export type ChangelogLocale = "en" | "zh-CN" | "zh-TW";

export interface ChangelogEntry {
  version: string;
  date: string;
  changes: Record<ChangelogLocale, string[]>;
}

// 新版本加在最上面；版本号与根目录 package.json 保持一致。
export const CHANGELOG: ChangelogEntry[] = [
  {
    version: "0.7.3",
    date: "2026-12-30",
    changes: {
      "zh-CN": [
        "画板工具栏改为图标按钮：画笔、橡皮、撤销、重做、清空全部图标化，鼠标悬停显示工具名称提示（含快捷键），不再占文字按钮的空间",
        "工具栏更紧凑：粗细滑块压细，删除画布下方快捷键提示行，工具栏高度明显降低",
        "回放控制改为图标按钮：播放/暂停同一按钮图标切换，重新开始为图标按钮，速度由下拉框改为 2×/4×/8× 分段按钮",
        "作品详情页与嵌入回放页的回放控制统一为同一套紧凑图标设计",
        "修复图标按钮被多语言脚本清空内容导致作品详情页卡在「正在加载作品」的问题",
      ],
      en: [
        'Workbench toolbar reworked into compact icon buttons: pen, eraser, undo, redo and clear are all icons with hover tooltips (including shortcuts), no more text buttons',
        'Toolbar is tighter: slimmer size slider, shortcut hint row removed under the canvas, noticeably shorter toolbar',
        'Replay controls reworked into icon buttons: play/pause toggle icons in one button, restart as icon, speed selector replaced by 2x/4x/8x segmented buttons',
        'Work detail and embed replay pages share the same compact icon design',
        'Fixed icon buttons being wiped by the i18n script, which left work detail pages stuck on "Loading work"',
      ],
      "zh-TW": [
        "畫板工具列改為圖示按鈕：畫筆、橡皮、復原、重做、清除全部圖示化，滑鼠懸停顯示工具名稱提示（含快捷鍵），不再佔文字按鈕的空間",
        "工具列更緊湊：粗細滑桿壓細，刪除畫布下方快捷鍵提示列，工具列高度明顯降低",
        "回放控制改為圖示按鈕：播放/暫停同一按鈕圖示切換，重新開始為圖示按鈕，速度由下拉框改為 2×/4×/8× 分段按鈕",
        "作品詳情頁與嵌入回放頁的回放控制統一為同一套緊湊圖示設計",
        "修復圖示按鈕被多語言腳本清空內容導致作品詳情頁卡在「正在載入作品」的問題",
      ],
    },
  },
  {
    version: "0.7.2",
    date: "2026-12-30",
    changes: {
      "zh-CN": [
        "新增作品审核模式：后台设置开启后，用户提交的作品先进入「待审核」，审核通过后才在作品广场展示；拒绝的作品保留数据，可撤销拒绝或彻底删除",
        "后台作品列表新增「待审核 / 已拒绝」筛选，待审核作品提供「通过 / 拒绝」快捷操作，统计概览新增待审核计数",
        "审核模式下前端提交成功提示「作品正在等待站长审核」，不再跳转未公开的作品详情页",
      ],
      en: [
        'New work review mode: when enabled in admin settings, submissions wait in review before appearing in the gallery; rejected works keep their data and can be un-rejected or deleted',
        'Admin works list gains pending/rejected filters with quick approve/reject actions, and stats show a pending count',
        'In review mode the front end shows a "waiting for review" notice after submitting instead of redirecting to a private detail page',
      ],
      "zh-TW": [
        "新增作品審核模式：後台設定開啟後，使用者提交的作品先進入「待審核」，審核通過後才在作品廣場顯示；拒絕的作品保留資料，可撤銷拒絕或徹底刪除",
        "後台作品列表新增「待審核 / 已拒絕」篩選，待審核作品提供「通過 / 拒絕」快捷操作，統計概覽新增待審核計數",
        "審核模式下前端提交成功提示「作品正在等待站長審核」，不再跳轉未公開的作品詳情頁",
      ],
    },
  },
  {
    version: "0.7.1",
    date: "2026-12-29",
    changes: {
      "zh-CN": [
        "新增「宿主嵌入页地址」设置：独立站点页面关闭时访客访问首页或作品广场 3 秒后跳转到此地址，留空则显示「站点页面已关闭展示」提示不跳转",
        "嵌入态详情页「返回留言墙」配了宿主地址直接跳宿主嵌入页",
        "仅留言墙嵌入页（/embed/gallery）顶部新增「我也要画画」链接跳宿主嵌入页",
        "嵌入构建器从独立 /embed 页搬进后台「嵌入」标签页，侧栏不再外链",
      ],
      en: [
        'New "Host embed page URL" setting: when standalone pages are off, visitors to home/gallery redirect here after 3 seconds; empty shows a notice page (no redirect)',
        'Embed-detail "Back" button jumps to host embed page when configured',
        'Gallery-only embed page (/embed/gallery) shows "I want to draw too" link to host embed page',
        'Embed builder moved from standalone /embed page into admin "Embed" tab',
      ],
      "zh-TW": [
        "新增「宿主嵌入頁地址」設定：獨立站點頁面關閉時訪客訪問首頁或作品廣場 3 秒後跳轉到此地址，留空則顯示「站點頁面已關閉展示」提示不跳轉",
        "嵌入態詳情頁「返回留言牆」配了宿主地址直接跳宿主嵌入頁",
        "僅留言牆嵌入頁（/embed/gallery）頂部新增「我也要畫畫」連結跳宿主嵌入頁",
        "嵌入建置器從獨立 /embed 頁搬進後台「嵌入」標籤頁，側欄不再外鏈",
      ],
    },
  },
  {
    version: "0.7.0",
    date: "2026-12-29",
    changes: {
      "zh-CN": [
        "「独立站点页面」改名为「启用独立站点页面」，语义更明确，勾选即启用",
        "修复 Vercel 部署下独立站点页面开关不生效的问题：构建后删除静态首页和广场页，请求走 server function 执行开关检查",
        "独立站点页面关闭时访问首页或作品广场，显示提示页「独立站点页面未启用」，3 秒后自动跳转到画板嵌入页",
      ],
      en: [
        'Renamed "Standalone site pages" to "Enable standalone site pages" for clarity; checking the box enables them',
        "Fixed the standalone-site toggle not working on Vercel: the build now removes the static home and gallery pages so requests reach the server function that checks the setting",
        "When standalone pages are disabled, visiting the home or gallery shows a notice page that auto-redirects to the embed view after 3 seconds",
      ],
      "zh-TW": [
        "「獨立站點頁面」改名為「啟用獨立站點頁面」，語意更明確，勾選即啟用",
        "修復 Vercel 部署下獨立站點頁面開關不生效的問題：建置後刪除靜態首頁和廣場頁，請求走 server function 執行開關檢查",
        "獨立站點頁面關閉時訪問首頁或作品廣場，顯示提示頁「獨立站點頁面未啟用」，3 秒後自動跳轉到畫板嵌入頁",
      ],
    },
  },
  {
    version: "0.6.1",
    date: "2026-12-28",
    changes: {
      "zh-CN": [
        "嵌入页拆分为独立路由：/embed 配置页与 /embed/full|canvas|gallery 内容页彻底分离，不再闪现",
        "修复 full 模式只显示画板不显示广场的问题",
        "移动端作品卡片留言内容改为显示（原来 display:none），最多 2 行截断",
        "清空对话框加 max-height + overflow-y:auto，防止移动端溢出屏幕",
        "分享链接优化：嵌入页内分享按钮复制博客页面地址 + ?doodlebook=works/xxx，别人点链接回到博客内嵌展示作品详情，博客端无需改代码",
        "embed.js 检测 ?doodlebook= 参数自动嵌入作品详情，并隐藏正常嵌入容器",
        "draw 页面：有 ?doodlebook= 参数时立即加载 embed.js，不等动画播完",
        "回放工具栏 UI 优化：模糊背景 + 粗边框 + 自定义进度条深浅适配，按钮加实色背景，文字加粗深色",
        "后台作品列表新增回放记录文件大小显示（KB/MB）",
        "回放记录存储改为 gzip 压缩（省约 70% 空间），读取时自动识别压缩/未压缩，旧作品数据无需迁移即可正常回放",
      ],
      en: [
        "Embed page split into separate routes: /embed for builder, /embed/full|canvas|gallery for content, no more flash",
        "Fixed full mode showing only the canvas without the gallery",
        "Mobile gallery card description now visible (was display:none), clamped to 2 lines",
        "Clear dialog gets max-height + overflow-y:auto to prevent mobile overflow",
        "Share links: embed mode copies blog page URL + ?doodlebook=works/xxx, visitors land back on the blog with embedded detail, no blog code changes needed",
        "embed.js detects ?doodlebook= param and auto-embeds work detail, hiding normal embed container",
        "draw page loads embed.js immediately when ?doodlebook= param is present, skipping animation wait",
        "Replay toolbar UI: blur background + thick border + custom progress bar for light/dark, solid button backgrounds, bold text",
        "Admin work list now shows recording file size (KB/MB)",
        "Recording storage now gzip-compressed (~70% space saved), reads auto-detect compressed vs plain, old works replay without migration",
      ],
      "zh-TW": [
        "嵌入頁拆分為獨立路由：/embed 設定頁與 /embed/full|canvas|gallery 內容頁徹底分離，不再閃現",
        "修復 full 模式只顯示畫板不顯示廣場的問題",
        "行動端作品卡片留言內容改為顯示（原本 display:none），最多 2 行截斷",
        "清空對話框加 max-height + overflow-y:auto，防止行動端溢出螢幕",
        "分享連結優化：嵌入頁內分享按鈕複製博客頁面網址 + ?doodlebook=works/xxx，別人點連結回到博客內嵌展示作品詳情，博客端無需改程式碼",
        "embed.js 偵測 ?doodlebook= 參數自動嵌入作品詳情，並隱藏正常嵌入容器",
        "draw 頁面：有 ?doodlebook= 參數時立即載入 embed.js，不等動畫播完",
        "回放工具列 UI 優化：模糊背景 + 粗邊框 + 自訂進度條深淺適配，按鈕加實色背景，文字加粗深色",
        "後台作品列表新增回放記錄檔案大小顯示（KB/MB）",
      ],
    },
  },
  {
    version: "0.5.1",
    date: "2026-12-27",
    changes: {
      "zh-CN": [
        "清空按钮改为完全清空：画布上的全部内容与过程都会被删除，记录从头开始，清空后无法撤销",
        "嵌入 iframe 页面隐藏滚动条，避免内容宽度来回抖动",
      ],
      en: [
        "The clear button now fully resets the canvas: everything drawn and its recorded process are erased, replay starts from scratch, and clearing can no longer be undone",
        "Embedded pages hide scrollbars inside iframes to avoid width jitter",
      ],
      "zh-TW": [
        "清空按鈕改為完全清空：畫布上的全部內容與過程都會被刪除，記錄從頭開始，清空後無法復原",
        "嵌入 iframe 頁面隱藏捲動條，避免內容寬度來回抖動",
      ],
    },
  },
  {
    version: "0.5.0",
    date: "2026-12-26",
    changes: {
      "zh-CN": [
        "后台改为两栏管理系统布局：左侧导航栏 + 右侧内容面板，手机端自动改为上下堆叠",
        "帮助文档按前台/后台分开：/docs 只展示访客画图帮助，管理员文档只从后台侧栏「帮助」进入",
        "关于页分开：前台 /about 只介绍画板站点与站点页面；项目介绍、作者、赞赏支持与版本更新记录移到后台「关于」标签页",
        "作品支持作者头像：填写邮箱的投稿展示 Gravatar/Cravatar 头像，没有邮箱或加载失败时回退昵称首字母头像",
        "邮箱改为选填，新增「留言字数上限」设置（10–2000，默认 500，迁移 0009），前台留言框同步限制",
        "页脚只保留版本号，更新提示的「查看更新内容」直接跳到后台更新记录",
      ],
      en: [
        "Reworked admin into a two-column layout: fixed sidebar navigation plus a content panel, stacking on mobile",
        "Split help docs by audience: /docs shows visitor drawing help only, admin docs are reachable from the admin sidebar Help link",
        "Split the About page: /about now describes the board site and its pages; project, author, sponsorship and changelog moved to the admin About tab",
        "Works now show author avatars: submissions with an email use Gravatar/Cravatar, falling back to a nickname-initial avatar without an email or on load failure",
        "Email is now optional; added a message length limit setting (10–2000, default 500, migration 0009) applied to the composer as well",
        "Footer shows only the version number, and the update notice link jumps straight to the admin changelog",
      ],
      "zh-TW": [
        "後台改為兩欄管理系統版型：左側導覽列 + 右側內容面板，手機端自動改為上下堆疊",
        "說明文件依前台／後台分開：/docs 只顯示訪客畫圖說明，管理員文件只從後台側欄「說明」進入",
        "關於頁分開：前台 /about 只介紹畫板站點與站點頁面；專案介紹、作者、贊助支持與版本更新紀錄移到後台「關於」標籤頁",
        "作品支援作者頭像：填寫信箱的投稿顯示 Gravatar/Cravatar 頭像，沒有信箱或載入失敗時回退暱稱首字頭像",
        "信箱改為選填，新增「留言字數上限」設定（10–2000，預設 500，遷移 0009），前台留言框同步限制",
        "頁尾只保留版本號，更新提示的「檢視更新內容」直接跳到後台更新紀錄",
      ],
    },
  },
  {
    version: "0.4.1",
    date: "2026-12-26",
    changes: {
      "zh-CN": [
        "三份 README 开头增加项目源码仓库地址",
        "帮助文档页面（/docs 与 /docs/admin）底部增加「项目源码」链接",
      ],
      en: [
        "All three READMEs now link to the source repository at the top",
        'Help pages (/docs and /docs/admin) now have a "Source code" link at the bottom',
      ],
      "zh-TW": [
        "三份 README 開頭新增專案原始碼倉庫網址",
        "說明文件頁面（/docs 與 /docs/admin）底部新增「專案原始碼」連結",
      ],
    },
  },
  {
    version: "0.4.0",
    date: "2026-12-26",
    changes: {
      "zh-CN": [
        "后台「每页作品数」改名为「作品广场默认显示个数」，默认值从 20 调整为 9（范围仍为 4–50）；新增迁移 0008，升级时仍是旧默认 20 的站点自动改为 9",
        "首页「最新涂鸦」预览不再写死 8 个，改为跟随「作品广场默认显示个数」设置",
        "README 增加 English 与繁體中文版本，并在各版本顶部提供语言切换",
      ],
      en: [
        '"Works per page" is now "Works shown in gallery" with the default changed from 20 to 9 (range stays 4–50); migration 0008 moves existing sites still on the old default of 20 to 9',
        'The home "Latest doodles" preview no longer hardcodes 8 works and follows the gallery display count setting instead',
        "README now has English and Traditional Chinese versions with a language switcher at the top of each",
      ],
      "zh-TW": [
        "後台「每頁作品數」改名為「作品廣場預設顯示個數」，預設值從 20 調整為 9（範圍仍為 4–50）；新增遷移 0008，升級時仍是舊預設 20 的站點自動改為 9",
        "首頁「最新塗鴉」預覽不再固定 8 個，改為跟隨「作品廣場預設顯示個數」設定",
        "README 新增 English 與繁體中文版本，並在各版本頂部提供語言切換",
      ],
    },
  },
  {
    version: "0.3.0",
    date: "2026-12-26",
    changes: {
      "zh-CN": [
        "新增「默认语言」设置（后台 → 系统设置）：可设为跟随浏览器，或固定为简体中文 / 繁體中文 / English；访客自己选过的语言始终优先",
        "帮助文档拆分为两份：前台 /docs 只讲访客使用，后台 /docs/admin 讲安装部署、嵌入与后台维护，两页可互相切换；后台标签栏新增「帮助」入口",
        "操作日志的时间筛选改为「时间范围」下拉（全部 / 最近 24 小时 / 3 天 / 7 天 / 30 天），不再手填日期时间，手机上更好操作",
        "后台按钮统一改为小圆角，重新排版手机端标签栏、筛选栏和作品操作按钮",
        "新增数据库迁移 0007（system_settings.default_locale，默认 auto）",
      ],
      en: [
        'New "Default language" setting (Admin → Settings): follow the browser, or force Simplified Chinese / Traditional Chinese / English; a visitor\'s own language choice always wins',
        "Help docs split into two pages: /docs covers visitor usage, /docs/admin covers install, deployment, embedding and admin maintenance; the admin tab bar gets a Help entry",
        "Audit log time filter is now a single range dropdown (all time / last 24 hours / 3 days / 7 days / 30 days) instead of manual date-time inputs",
        "Admin buttons now use small corner radii, with a reworked mobile layout for tabs, filters and work actions",
        "New database migration 0007 (system_settings.default_locale, defaults to auto)",
      ],
      "zh-TW": [
        "新增「預設語言」設定（後台 → 系統設定）：可設為跟隨瀏覽器，或固定為簡體中文 / 繁體中文 / English；訪客自己選過的語言始終優先",
        "說明文件拆分為兩份：前台 /docs 只講訪客使用，後台 /docs/admin 講安裝部署、嵌入與後台維護，兩頁可互相切換；後台標籤列新增「說明」入口",
        "操作日誌的時間篩選改為「時間範圍」下拉（全部 / 最近 24 小時 / 3 天 / 7 天 / 30 天），不再手填日期時間，手機上更好操作",
        "後台按鈕統一改為小圓角，重新排版行動端標籤列、篩選列和作品操作按鈕",
        "新增資料庫遷移 0007（system_settings.default_locale，預設 auto）",
      ],
    },
  },
  {
    version: "0.2.0",
    date: "2026-12-26",
    changes: {
      "zh-CN": [
        "管理后台日志升级：记录访客提交、点赞、管理员登录/退出和后台页面访问，附带 IP 与浏览器信息；修改设置和作品时记录字段级前后值",
        "操作日志支持按动作、关键词（IP / 浏览器 / 操作者）和时间范围筛选，并可按筛选条件导出 CSV",
        "移动端触屏绘画与平板手写笔支持：手写笔按压力改变线条粗细，增加手掌误触防护",
        "帮助中心补充 Cloudflare Workers 首次部署 8 步教程与后续更新说明",
        "全站页脚与关于页显示当前版本和更新记录；老访客在版本更新后的首次访问会看到右下角更新提示，可跳转查看更新内容",
      ],
      en: [
        "Detailed admin audit logs: visitor submissions, likes, admin login/logout and admin page views include IP and browser; settings and work edits record field-level before/after values",
        "Audit logs can be filtered by action, keyword (IP / browser / actor) and time range, and exported as CSV",
        "Mobile touch drawing and tablet stylus support: pressure-sensitive stroke width and palm rejection",
        "Help center adds an 8-step first-time Cloudflare Workers deployment guide and update instructions",
        "Site footer and About page show the current version and changelog; returning visitors get a dismissible update notice after a release with a link to what's new",
      ],
      "zh-TW": [
        "管理後台日誌升級：記錄訪客提交、按讚、管理員登入/登出和後台頁面瀏覽，附帶 IP 與瀏覽器資訊；修改設定和作品時記錄欄位級前後值",
        "操作日誌支援依動作、關鍵字（IP / 瀏覽器 / 操作者）和時間範圍篩選，並可依篩選條件匯出 CSV",
        "行動裝置觸控繪畫與平板手寫筆支援：手寫筆依壓力改變線條粗細，增加手掌誤觸防護",
        "說明中心補充 Cloudflare Workers 首次部署 8 步教學與後續更新說明",
        "全站頁尾與關於頁顯示目前版本和更新紀錄；舊訪客在版本更新後首次瀏覽會看到右下角更新提示，可前往查看更新內容",
      ],
    },
  },
  {
    version: "0.1.0",
    date: "2026-12-25",
    changes: {
      "zh-CN": [
        "在线画板与留言墙：画笔/橡皮、56 色板、撤销重做、本地草稿、PNG 导出与分享卡片",
        "完整绘画过程录制与 0.5×–4× 回放、作品详情页与点赞",
        "三语界面、嵌入脚本（full / canvas / gallery）、管理后台、系统设置、数据备份与恢复",
      ],
      en: [
        "Online drawing board and guestbook: pen/eraser, 56-colour palette, undo/redo, local drafts, PNG export and share cards",
        "Full drawing replay at 0.5×–4×, work detail pages and likes",
        "Three-language interface, embed script (full / canvas / gallery), admin panel, system settings, backup and restore",
      ],
      "zh-TW": [
        "線上畫板與留言牆：畫筆/橡皮擦、56 色色板、復原重做、本機草稿、PNG 匯出與分享卡片",
        "完整繪畫過程錄製與 0.5×–4× 回放、作品詳情頁與按讚",
        "三語介面、嵌入指令碼（full / canvas / gallery）、管理後台、系統設定、資料備份與還原",
      ],
    },
  },
];
