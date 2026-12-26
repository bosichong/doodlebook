export type ChangelogLocale = "en" | "zh-CN" | "zh-TW";

export interface ChangelogEntry {
  version: string;
  date: string;
  changes: Record<ChangelogLocale, string[]>;
}

// 新版本加在最上面；版本号与根目录 package.json 保持一致。
export const CHANGELOG: ChangelogEntry[] = [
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
