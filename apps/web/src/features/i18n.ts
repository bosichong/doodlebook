export type Locale = "en" | "zh-CN" | "zh-TW";

const LOCALE_STORAGE_KEY = "doodlebook.locale";
const messages = {
  en: {
    tagline: "Draw a little. Leave a memory.",
    "nav.gallery": "Gallery",
    "nav.embed": "Embed",
    "nav.docs": "Docs",
    "nav.about": "About",
    "nav.privacy": "Privacy",
    "nav.admin": "Admin",
    "nav.primary": "Primary navigation",
    "nav.language": "Language",
    "meta.gallery": "Gallery",
    "meta.embed": "Embed",
    "embed.hostDraw": "I want to draw too",
    "meta.docs": "Help",
    "meta.about": "About",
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
    "workbench.tooltip.pen": "Pen",
    "workbench.tooltip.eraser": "Eraser",
    "workbench.tooltip.undo": "Undo (Ctrl/Cmd+Z)",
    "workbench.tooltip.redo": "Redo (Ctrl/Cmd+Shift+Z or Y)",
    "workbench.tooltip.clear": "Clear canvas (asks first)",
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
    "workbench.moderationPending":
      "Submitted! Your work is waiting for the site owner's review; it will appear in the gallery once approved.",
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
    "form.emailOptional": "optional · never public",
    "form.emailPlaceholder": "Only used to show your avatar",
    "form.emailRequiredNote": "optional · never public",
    "form.website": "Website",
    "form.websiteOptional": "optional",
    "form.websitePlaceholder": "https://example.com",
    "form.publish": "Publish",
    "clear.eyebrow": "CLEAR CANVAS",
    "clear.title": "Clear the whole drawing?",
    "clear.body":
      "Everything on the canvas and its recorded history will be erased. This cannot be undone.",
    "clear.cancel": "Cancel",
    "clear.confirm": "Clear",
    "clear.nativeConfirm":
      "Clear the whole drawing? Everything on the canvas will be erased.",
    "detail.loading": "Loading work…",
    "detail.loadError": "Unable to load this work.",
    "detail.eyebrow": "A REPLAYABLE DOODLE",
    "detail.backToGallery": "← Back to the gallery",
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
    "detail.share": "Share link",
    "detail.shareCode": "Share code",
    "detail.shareContentCopied": "Share text copied: title, message, and link.",
    "detail.shareContentCopyFailed":
      "Copy failed. Copy the address bar URL manually.",
    "shareCode.eyebrow": "Share code",
    "shareCode.heading": "Paste anywhere HTML is supported",
    "shareCode.hint":
      "Copy the code below and paste it into a blog, a markdown document, or anywhere HTML is supported. The replay scales with the page width.",
    "shareCode.copy": "Copy code",
    "shareCode.close": "Close",
    "shareCode.copied": "Share code copied.",
    "shareCode.copyFailed": "Copy failed — select the code manually.",
    "shareCode.copiedButton": "Copied ✓",
    "replayShare.missingWork": "Missing work parameter.",
    "replayShare.loadFailed": "Unable to load the replay.",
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
    "replay.speed2": "2x",
    "replay.speed4": "4x",
    "replay.speed8": "8x",
    "replay.canvasAria": "Drawing replay canvas",
    "common.untitled": "Untitled doodle",
    "error.imageDecode": "Unable to decode the image.",
    "duration.seconds": "{seconds} sec",
    "duration.minutes": "{minutes} min {seconds} sec",
    "validation.nicknameRequired": "Nickname is required.",
    "validation.nicknameLength": "Nickname must be at most 20 characters.",
    "validation.titleLength": "Title must be at most 40 characters.",
    "validation.descriptionLength": "Message must be at most {max} characters.",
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
    "admin.stats.pending": "Pending review",
    "admin.stats.hidden": "Hidden",
    "admin.stats.deleted": "Deleted",
    "admin.tabsAria": "Admin sections",
    "admin.tab.works": "Works & messages",
    "admin.tab.settings": "Settings",
    "admin.tab.logs": "Audit logs",
    "admin.tab.embed": "Embed",
    "admin.tab.about": "About",
    "admin.tab.docs": "Help",
    "admin.tab.backup": "Backup",
    "admin.backup.exportTitle": "Export backup",
    "admin.backup.exportHelp":
      "Download every work, message, drawing, recording, like, and setting as a single JSON file. Keep the file somewhere safe.",
    "admin.backup.export": "Download backup",
    "admin.backup.importTitle": "Import backup",
    "admin.backup.importHelp":
      "Restore works and settings from a backup file. Works with the same ID are overwritten; other existing works are kept.",
    "admin.backup.import": "Import",
    "admin.backup.importing": "Importing backup…",
    "admin.backup.imported":
      "Imported {works} work(s): {created} new, {updated} updated.",
    "admin.backup.noFile": "Choose a backup file first.",
    "admin.back": "Back to admin",
    "admin.filter.status": "Status",
    "admin.filter.all": "All",
    "admin.filter.search": "Search nickname or message",
    "admin.filter.searchPlaceholder": "Enter keywords",
    "admin.filter.apply": "Filter",
    "admin.filter.logOperation": "Action",
    "admin.filter.logQuery": "Keyword (IP / browser / actor)",
    "admin.filter.logQueryPlaceholder": "e.g. IP, browser or actor",
    "admin.filter.logRange": "Time range",
    "admin.filter.rangeAll": "All time",
    "admin.filter.range24h": "Last 24 hours",
    "admin.filter.range3d": "Last 3 days",
    "admin.filter.range7d": "Last 7 days",
    "admin.filter.range30d": "Last 30 days",
    "admin.log.export": "Export CSV",
    "admin.log.exporting": "Exporting…",
    "admin.log.exported": "Exported {count} log entries.",
    "admin.log.exportedTruncated":
      "Exported the first {count} log entries (export limit reached).",
    "admin.works.loading": "Loading works…",
    "admin.works.updating": "Updating work…",
    "admin.works.updated": "Work status updated.",
    "admin.works.restoring": "Restoring the work…",
    "admin.works.restored": "The work has been restored and is public again.",
    "admin.works.empty": "No matching works.",
    "admin.works.deleting": "Deleting work…",
    "admin.works.deleteConfirm":
      "Delete this work? Its R2 files will also be cleaned up.",
    "admin.works.deleteSuccess": "Work deleted and files cleaned up.",
    "admin.works.deletePartial":
      "Work deleted, but some files could not be cleaned up. Retry later.",
    "admin.works.noDescription": "No message",
    "admin.works.recordingSize": "Recording size",
    "admin.works.view": "View",
    "admin.works.hide": "Hide",
    "admin.works.publish": "Publish again",
    "admin.works.approve": "Approve",
    "admin.works.reject": "Reject",
    "admin.works.unreject": "Un-reject",
    "admin.works.restore": "Try restore",
    "admin.works.edit": "Edit",
    "admin.works.delete": "Delete",
    "admin.works.email": "Show email",
    "admin.works.emailLoading": "Decrypting email…",
    "admin.works.emailFailed": "Could not read the email.",
    "admin.settings.loading": "Loading settings…",
    "admin.settings.saving": "Saving settings…",
    "admin.settings.saved": "Settings saved.",
    "admin.settings.group.submissions": "Submissions and limits",
    "admin.settings.group.submissionsHelp":
      "Control visitor submissions, cooldown, and recording and image limits.",
    "admin.settings.group.site": "Page and canvas",
    "admin.settings.group.siteHelp":
      "Control the display title, page width, and logical canvas size for new works. Existing works keep their original dimensions.",
    "admin.settings.group.embed": "Embedding",
    "admin.settings.group.embedHelp":
      "Control which websites may embed Doodlebook in an iframe.",
    "admin.settings.group.theme": "Appearance",
    "admin.settings.group.themeHelp":
      "The accent colours buttons, links, and focus rings. The border colour styles card borders and dividers at partial opacity. The remaining colours adapt automatically.",
    "admin.settings.submissions": "Enable submissions",
    "admin.settings.submissionsHelp":
      "When disabled, visitors cannot publish new works.",
    "admin.settings.turnstile": "Enable Turnstile",
    "admin.settings.turnstileHelp":
      "Submissions must pass server-side Cloudflare Turnstile verification.",
    "admin.settings.moderation": "Enable work review",
    "admin.settings.moderationHelp":
      "When enabled, new submissions wait in review before they appear in the gallery; rejected works keep their data and can be un-rejected or deleted from the list.",
    "admin.settings.standaloneSite": "Enable standalone site pages",
    "admin.settings.standaloneSiteHelp":
      "Check to enable the home and gallery pages; unchecked by default, only embed views are served. Docs, about and privacy stay reachable.",
    "admin.settings.hostEmbedUrl": "Host embed page URL",
    "admin.settings.hostEmbedUrlHelp":
      "When standalone pages are off, visitors to the home or gallery are redirected here after 3 seconds; leave empty to show a notice page asking them to contact the admin.",
    "admin.settings.cooldown": "Submission cooldown (seconds)",
    "admin.settings.pageSize": "Works shown in gallery",
    "admin.settings.maxDescriptionLength": "Message character limit",
    "admin.settings.recordingBytes": "Recording limit (bytes)",
    "admin.settings.imageBytes": "Image file limit (bytes)",
    "admin.settings.canvasWidth": "Canvas width (px)",
    "admin.settings.canvasHeight": "Canvas height (px)",
    "admin.settings.pageTitle": "Page title",
    "admin.settings.pageWidth": "Page width (px)",
    "admin.settings.pageWidthHelp":
      "Sets the maximum width of the header, content, and footer. Available range: 320–1920.",
    "admin.settings.defaultLocale": "Default language",
    "admin.settings.defaultLocaleAuto": "Follow browser",
    "admin.settings.defaultLocaleHelp":
      'Language for visitors who have not picked one themselves. "Follow browser" keeps the browser language; a visitor\'s own choice always wins.',
    "admin.settings.embedAllowedOrigins": "Allowed embed origins",
    "admin.settings.embedAllowedOriginsHelp":
      "Separate origins with commas and include https://. Use * to allow any site, or leave empty to allow only this site to embed.",
    "admin.settings.embedTheme": "Embed colour mode",
    "admin.settings.embedThemeHelp":
      "Embed pages have no background, only text and borders. Pick light for light pages, dark for dark pages.",
    "admin.settings.embedThemeLight": "Light (for light pages)",
    "admin.settings.embedThemeDark": "Dark (for dark pages)",
    "admin.settings.accentColor": "Accent colour",
    "admin.settings.borderColor": "Border colour",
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
    "admin.status.pending": "Pending review",
    "admin.status.rejected": "Rejected",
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
    "admin.operation.view_email": "View email",
    "admin.operation.backup_export": "Export backup",
    "admin.operation.backup_import": "Import backup",
    "admin.operation.submit_work": "Submit work",
    "admin.operation.like_work": "Like work",
    "admin.operation.admin_login": "Admin login",
    "admin.operation.admin_logout": "Admin logout",
    "admin.operation.admin_view": "Admin page view",
    "admin.operation.logs_export": "Export logs",
    "admin.log.ip": "IP",
    "admin.log.browser": "Browser",
    "login.eyebrow": "ACCESS",
    "login.heading": "Admin access",
    "login.lead": "Enter the administrator username and password.",
    "login.username": "Username",
    "login.password": "Password",
    "login.button": "Sign in",
    "login.submitting": "Signing in…",
    "login.failed": "Unable to sign in.",
    "docs.eyebrow": "HELP CENTER",
    "docs.heading": "Install, embed, and use",
    "docs.lead":
      "A help guide deployed with the project, covering local setup, embedding in another site, everyday publishing and replay, and admin maintenance.",
    "docs.navUser": "User guide",
    "docs.navAdmin": "Admin guide",
    "docs.backAdmin": "Back to admin",
    "docs.repoLabel": "Source code",
    "docs.userHeading": "Using Doodlebook",
    "docs.userLead":
      "Everything visitors need: how to draw, publish, replay, like and share, plus answers to common questions.",
    "docs.adminDocHeading": "Managing Doodlebook",
    "docs.adminDocLead":
      "Install and deployment, website embedding, admin settings, backups, and troubleshooting.",
    "docs.quickInstall": "Quick install",
    "docs.openBuilder": "Open embed builder",
    "docs.tocLabel": "Contents",
    "docs.tocAria": "Help document contents",
    "docs.tocInstall": "Install and deploy",
    "docs.tocIntegrate": "Website embedding",
    "docs.tocUse": "Visitor guide",
    "docs.tocAdmin": "Admin guide",
    "docs.tocTips": "Troubleshooting",
    "docs.installHeading": "Install and deploy",
    "docs.installLead":
      "Doodlebook uses a pnpm workspace. Local mode does not require Cloudflare; production can run on Cloudflare Workers, Netlify + MongoDB Atlas, or your own server.",
    "docs.installRequirementLabel": "Requirements",
    "docs.installRequirementBody":
      "Node.js 24 or later and pnpm 11 or later are required. Check with node -v and pnpm -v; without pnpm run corepack enable (or npm i -g pnpm@11).",
    "docs.installLocalHeading": "Run locally",
    "docs.installLocalBody":
      "Clone the repo, install dependencies and start the complete local application. The first run prepares local SQLite and filesystem-backed R2 automatically.",
    "docs.installDataIsolation":
      "Local data stays in .wrangler/dev and is ignored by Git. Local works, images, and settings never sync automatically to production; Cloudflare production uses remote D1/R2, Netlify production uses MongoDB Atlas, and self-hosted production uses a DATA_DIR directory.",
    "docs.installAppUrl": "Application URL",
    "docs.installAdminUrl": "Admin URL",
    "docs.installAdminDefault": "Local default login",
    "docs.installProductionHeading": "Cloudflare Workers",
    "docs.installProductionBody":
      "Follow these steps in order for the first deployment, running every command in the project root. Routine updates later only need step 8.",
    "docs.cfStep1Heading":
      "Step 1: Install dependencies and log in to Cloudflare",
    "docs.cfStep1Body":
      "Run every command in the repo root. login opens a browser to authorize your Cloudflare account; register at dash.cloudflare.com first if needed, and make sure your domain is added to Cloudflare.",
    "docs.cfStep2Heading": "Step 2: Create the D1 database and R2 bucket",
    "docs.cfStep2Body":
      "Run each command once. The d1 create output contains a database_id (UUID) used in the next step; the R2 bucket name is fixed to doodlebook.",
    "docs.cfStep3Heading": "Step 3: Edit wrangler.jsonc",
    "docs.cfStep3Body":
      "Open wrangler.jsonc in the project root: replace both database_id placeholders (top level and env.production) 00000000-0000-4000-8000-000000000001 with the real ID from step 2, then change env.production routes[0].pattern and PUBLIC_APP_URL to your domain (the repo ships with the author's draw.suiyan.cc, which fails the preflight). The domain must already be on Cloudflare for the Custom Domain to bind automatically. Without your own domain: delete env.production.routes and set PUBLIC_APP_URL to https://doodlebook-production.<your-subdomain>.workers.dev (the address Wrangler prints on the first deploy).",
    "docs.cfStep4Heading": "Step 4: Initialize the database",
    "docs.cfStep4Body":
      "Create the tables first, then record the migration version. Both target the remote production database and only run once.",
    "docs.cfStep5Heading": "Step 5: Generate and store secrets",
    "docs.cfStep5Body":
      "Generate the two values separately and never reuse them: ADMIN_PASSWORD is the admin login password and can be changed; EMAIL_ENCRYPTION_KEY encrypts submitted emails, must stay stable once submissions start, and should be backed up elsewhere. Paste the matching value when secret put prompts.",
    "docs.cfStep6Heading": "Step 6: Deploy",
    "docs.cfStep6Body":
      "This command validates dependencies, builds the site, checks the config (placeholder D1 ID, HTTPS domain), then publishes the Worker and static pages to Cloudflare.",
    "docs.cfStep7Heading": "Step 7: Verify after deploy",
    "docs.cfStep7Body":
      "Open https://your-domain/api/health and confirm status is ok (database, storage, configuration). Then open https://your-domain/admin/login with ADMIN_USERNAME from wrangler.jsonc (default admin) and the ADMIN_PASSWORD from step 5. Publish a test work with an email to confirm images, replay, and admin email viewing.",
    "docs.cfStep8Heading": "Step 8: Later updates",
    "docs.cfStep8Body":
      "After code changes, run pnpm deploy:production again: it replaces the Worker and pages without touching database data, images, or secrets. Only when a release adds files under database/migrations does the database need an update: export a JSON backup in the admin panel, run migrations list to see pending migrations, run migrations apply if any are listed, then deploy.",
    "docs.installProductionSecrets":
      "Production must set ADMIN_PASSWORD and EMAIL_ENCRYPTION_KEY, never reuse the local default admin password. To enable Turnstile, put the Site Key into env.production.vars.TURNSTILE_SITE_KEY in wrangler.jsonc, store the Secret with pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production, redeploy, then enable it in Admin settings.",
    "docs.deployOptionsHeading": "Production deployment options",
    "docs.deployPlatform": "Platform",
    "docs.deployMethod": "Deployment",
    "docs.deployCloudflareBody":
      "Runs on Workers, D1, and R2 with no server to maintain.",
    "docs.deployNetlifyBody":
      "Static pages and one function on Netlify, with MongoDB Atlas documents and GridFS for images.",
    "docs.deployNetlifyHeading": "Netlify + MongoDB Atlas",
    "docs.deployNetlifyDescription":
      "No server to maintain and no Cloudflare account needed. Netlify serves the built site and runs one function (netlify/functions/server.ts) that keeps metadata in MongoDB Atlas and images in GridFS; netlify.toml already ships in the repo, so connecting the repository is enough.",
    "docs.deployNetlifyEnv":
      "Set these environment variables in Netlify (Site configuration → Environment variables): MONGO_URI (Atlas connection string), PUBLIC_APP_URL (final HTTPS address), ADMIN_USERNAME, ADMIN_PASSWORD, EMAIL_ENCRYPTION_KEY (generate the two secrets with openssl rand -base64 24 and openssl rand -base64 32). Optional: MONGO_DB (default doodlebook), MONGO_GRIDFS_BUCKET (default doodlebook), TURNSTILE_SITE_KEY, TURNSTILE_SECRET_KEY, EMBED_ALLOWED_ORIGINS, PUBLIC_API_ALLOWED_ORIGINS, STATS_UTC_OFFSET_MINUTES, PUBLIC_SUBMISSION_RATE_LIMIT, PUBLIC_LIKE_RATE_LIMIT.",
    "docs.netlifyStep1Heading": "Step 1: Create a MongoDB Atlas cluster",
    "docs.netlifyStep1Body":
      "Sign up at cloud.mongodb.com, create a free M0 cluster, add a database user with readWrite on the doodlebook database, and allow access from anywhere (0.0.0.0/0) so Netlify functions can connect. Copy the connection string and substitute your password.",
    "docs.netlifyStep2Heading": "Step 2: Import the repository into Netlify",
    "docs.netlifyStep2Body":
      "In the Netlify dashboard choose Add new site → Import an existing project → GitHub → the doodlebook repository. The build command pnpm build, the publish directory apps/web/dist and the function routes all come from netlify.toml in the repo, and Netlify installs pnpm automatically.",
    "docs.netlifyStep3Heading": "Step 3: Add environment variables",
    "docs.netlifyStep3Body":
      "Under Site configuration → Environment variables add MONGO_URI, PUBLIC_APP_URL (for example https://your-site.netlify.app), the admin password and the email encryption key, then redeploy once so the function picks them up.",
    "docs.netlifyStep4Heading": "Step 4: Verify and update",
    "docs.netlifyStep4Body":
      "Open https://your-domain/api/health and confirm database, storage and configuration are ok, then log in at /admin/login. Later updates are just git push: Netlify rebuilds and redeploys automatically, and data in Atlas and GridFS is untouched.",
    "docs.deployNetlifyNote":
      "Two things to know: Netlify functions buffer requests and responses up to 6 MB, so backup export/import and very large submissions must stay under that (Cloudflare and self-hosted are roomier). To try this path locally without a Netlify account: docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7, then MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local (listens on 8788).",
    "docs.deployCloudVpsBody":
      "Source install on Chinese cloud hosts (Aliyun ECS / Tencent Cloud CVM); see the repo docs/deploy/cloud-vps.md guide.",
    "docs.deployNodeBody":
      "Runs directly on Linux with SQLite and local filesystem storage.",
    "docs.deployCloudVpsHeading": "Cloud host (Aliyun / Tencent)",
    "docs.deployCloudVpsDescription":
      "For Chinese cloud host users: install Node.js 24 + pnpm from source (no Docker), whitelist ports 22/80/443 in the security group, then follow docs/deploy/cloud-vps.md step by step.",
    "docs.deployNodeHeading": "Node.js + systemd",
    "docs.deployNodeDescription":
      "On a server with Node.js 24, clone the repo and run the production service with pnpm start:server. Set the domain, admin password, encryption key, and a dedicated DATA_DIR via environment variables, then run it under systemd behind an HTTPS reverse proxy.",
    "docs.updateHeading": "Updating an existing deployment",
    "docs.updateSelfHostedBody":
      "For Node.js self-hosting: pull the new code, run pnpm install && pnpm build, then restart the systemd service. SQLite migrations apply automatically on startup; data in DATA_DIR is untouched.",
    "docs.deploySecretsNote":
      "Whichever platform you choose, back up existing data first and keep EMAIL_ENCRYPTION_KEY safe. Historical encrypted emails cannot be decrypted after changing that key.",
    "docs.deployCredentialsHeading":
      "Admin credentials and email encryption key",
    "docs.deployCredentialsBody":
      "Generate separate values for the administrator password and email encryption key; do not reuse them. ADMIN_PASSWORD only controls admin login and can be changed. EMAIL_ENCRYPTION_KEY encrypts submitted emails and must remain stable and backed up after the first submission.",
    "docs.changeAdminHeading": "Change the administrator username or password",
    "docs.changeAdminBody":
      "On Cloudflare, edit ADMIN_USERNAME in wrangler.jsonc, update ADMIN_PASSWORD with wrangler secret put, and redeploy. On systemd, edit the environment file and restart the service. Existing sessions last up to 7 days; delete the admin_sessions table to sign every session out immediately.",
    "docs.changeAdminNote":
      "Changing the administrator password does not change the email encryption key. Do not replace EMAIL_ENCRYPTION_KEY when only changing the admin password.",
    "docs.integrateHeading": "Website embedding",
    "docs.integrateLead":
      "Use the official embed.js script. One HTML block creates the iframe, validates its origin, and adjusts the height automatically.",
    "docs.integrateScriptHeading": "Official script",
    "docs.integrateScriptBody":
      "The snippet below automatically uses this deployment's address. Change full to canvas or gallery to switch display modes.",
    "docs.integrateCopy": "Copy code",
    "docs.integrateCopied": "Embed code copied.",
    "docs.integrateCopyFailed":
      "Automatic copy failed. Select and copy the code manually.",
    "docs.integrateModesHeading": "Display modes",
    "docs.integrateMode": "Mode",
    "docs.integrateDescription": "Purpose",
    "docs.integrateModeFull":
      "Shows the drawing board, publishing form, and public gallery together.",
    "docs.integrateModeCanvas":
      "Shows only the drawing board and publishing form.",
    "docs.integrateModeGallery":
      "Shows only the public gallery, suitable for articles and display pages.",
    "docs.integrateBuilderHeading": "Options and direct iframe",
    "docs.integrateBuilderBody":
      "After signing in, the embed builder provides a live preview and generated code. Editors that disallow scripts can use an iframe URL directly.",
    "docs.integrateDirectBody":
      'The script also accepts data-height, data-title, and data-loading. When creating an iframe manually, keep allow="clipboard-write".',
    "docs.integrateSecurityHeading": "Allowed origins and CSP",
    "docs.integrateSecurityBody":
      "Configure allowed origins in Admin → Settings. Enter full comma-separated origins; * allows any site and an empty value allows only this site to embed.",
    "docs.integrateCspLabel":
      "If the host page uses a Content Security Policy, allow this Doodlebook origin as a source for scripts and frames.",
    "docs.useHeading": "Visitor guide",
    "docs.useLead":
      "Visitors do not need an account. Drawing events and unpublished drafts stay in the browser until a work is published.",
    "docs.useDrawHeading": "Draw and edit",
    "docs.useDrawBody":
      "Supports mouse, touch, and pen input. Switch tools, colours, and brush sizes, then undo, redo, or clear the canvas.",
    "docs.usePublishHeading": "Write and publish",
    "docs.usePublishBody":
      "Enter a nickname, optional email, and optional message and website fields. Email is encrypted and never shown publicly; works with an email show a Gravatar-style avatar, otherwise the nickname initial.",
    "docs.useReplayHeading": "Replay and like",
    "docs.useReplayBody":
      "Each work keeps its full drawing process. Pause, seek, and play at 2×/4×/8× speed; each visitor can like a work once.",
    "docs.useShareHeading": "Share a work",
    "docs.useShareBody":
      "Copy a ready-to-share title, message, and work link, or open the image URL to share the final drawing and replay page. Use “Share code” to copy an iframe snippet that plays the replay anywhere HTML is supported.",
    "docs.useMobileHeading": "Mobile experience",
    "docs.useMobileBody":
      "The canvas, toolbar, and gallery adapt to narrow screens. Gallery columns follow the page width and use a single column on phones.",
    "docs.useDraftHeading": "Local drafts",
    "docs.useDraftBody":
      "The drawing, message, nickname, email, and website are saved in an IndexedDB draft and restored after refresh. After publishing, only the drawing and message are cleared; nickname, email, and website are kept for your next work.",
    "docs.adminHeading": "Admin guide",
    "docs.adminLead":
      "After signing in at /admin, administrators can manage works, messages, site settings, embed options, and backups.",
    "docs.adminWorksHeading": "Works and messages",
    "docs.adminWorksBody":
      "Filter by status or keyword, view encrypted email, edit text fields, and hide, republish, restore, or delete works.",
    "docs.adminSettingsHeading": "System settings",
    "docs.adminSettingsBody":
      "Adjust submissions, cooldown, gallery works shown, canvas size, page width, default language, allowed embed origins, colours, and site copy. Changes apply to new requests immediately.",
    "docs.adminBackupHeading": "Full backup and restore",
    "docs.adminBackupBody":
      "A backup exports works, messages, settings, likes, original images, thumbnails, drawings, and legacy snapshots in one JSON file. Images are stored as Base64 strings in objects.",
    "docs.adminBackupStorageHeading": "Store it safely",
    "docs.adminBackupStorageBody":
      "The backup contains the complete site and should be encrypted and stored offline with restricted access. Media is limited to 32 MB before Base64 encoding and the final JSON is capped at 64 MB.",
    "docs.adminBackupRestoreBody":
      "Import validates the file and drawing records. Matching work IDs are overwritten while other works remain. Encrypted emails still require the original encryption key.",
    "docs.adminLogsHeading": "Audit log",
    "docs.adminLogsBody":
      "Sign-ins, settings changes, work status changes, email views, backup operations, and file cleanup results are recorded for troubleshooting.",
    "docs.tipsHeading": "Troubleshooting",
    "docs.tipsLead":
      "Common deployment and usage issues usually involve submissions, human verification, embed origins, or upload limits.",
    "docs.userTipsLead": "The questions visitors run into most often.",
    "docs.tipSubmissionsHeading": "Visitors see “Submissions closed”",
    "docs.tipSubmissionsBody":
      "The site has submissions paused right now — come back a bit later.",
    "docs.tipEmbedHeading": "The embedded board does not appear",
    "docs.tipEmbedBody":
      "Check that the host allows scripts and frames, and confirm the allowed embed origins in Admin settings include the host site origin.",
    "docs.tipUploadHeading": "Publishing reports that a file is too large",
    "docs.tipUploadBody": "Try fewer strokes, or publish again a little later.",
    "docs.tipSecurityHeading":
      "Historical emails cannot be viewed after restore",
    "docs.tipSecurityBody":
      "Emails remain encrypted in the backup. The restored environment must use the same EMAIL_ENCRYPTION_KEY as the export.",
    "about.eyebrow": "ABOUT",
    "about.heading": "About Doodlebook",
    "about.lead":
      "A little board for quick doodles and short notes. Draw something, leave a message, and watch how it was drawn.",
    "about.siteHeading": "This board",
    "about.siteBody":
      "Doodlebook is a small online drawing board: open the page and start drawing, then add a nickname and a short message to publish. Every stroke is recorded, so anyone can replay how a work was drawn, and like or share it. Works show up in the gallery, and the board can also be embedded into other websites.",
    "about.siteNavHeading": "Pages on this site",
    "about.siteNavBoard": "Drawing board",
    "about.siteNavGallery": "Gallery",
    "about.siteNavDocs": "Help",
    "about.siteNavPrivacy": "Privacy",
    "about.projectHeading": "The project",
    "about.projectBody":
      "Doodlebook is an online drawing board and message wall: no sign-up needed, just start drawing. Every published work keeps its full drawing process, so anyone can replay it stroke by stroke. One universal theme works on light, dark, and colorful pages, and it can be embedded in any website. The whole site can be deployed on your own Cloudflare account.",
    "about.authorHeading": "About the author",
    "about.authorBody":
      "I am J.sky, an independent developer who likes tinkering with code and blogs. I read, write, play games, walk the dog, and jot down odd thoughts and everyday moments on my Suiyan Blog. Doodlebook is a small toy built in a corner of that blog.",
    "about.linkBlog": "Suiyan Blog",
    "about.sponsorHeading": "Support",
    "about.sponsorBody":
      "If this little site made you smile, feel free to buy me a coffee — or help feed the four-legged money pit at home. Every tip keeps me from delivering takeout for a living. Thanks a lot, and may your code never throw an error.",
    "about.sponsorHint": "Scan to tip, any amount is welcome",
    "about.sponsorAlt": "Tip QR code",
    "about.versionHeading": "Version and changelog",
    "about.versionLead":
      "The version you are running and what changed recently. Each new release is recorded here.",
    "about.versionCurrent": "Current version",
    "footer.changelog": "Changelog",
    "notice.updated": "Site updated to",
    "notice.viewChangelog": "See what's new",
    "notice.dismiss": "Got it",
    "privacy.eyebrow": "PRIVACY",
    "privacy.heading": "Privacy",
    "privacy.lead":
      "After publishing, the nickname, message, artwork, replay, and publication time are visible to all visitors.",
    "privacy.savedHeading": "What we store",
    "privacy.savedBody":
      "The email, when provided, is encrypted at the application layer on the server and never appears publicly. To save you from re-entering your details, nickname, email, and website are kept in this browser's IndexedDB draft; clearing site data removes them. Submission and like limits store only a temporary keyed IP hash, never the raw IP. Submission, like and admin audit logs record the visitor IP address and browser User-Agent; they are visible only in the admin panel.",
    "privacy.anonymousHeading": "Anonymous drawing",
    "privacy.anonymousBody":
      "Doodlebook does not require registration. Coordinates and events stay in your browser while drawing and are uploaded only when you publish.",
    "privacy.draftHeading": "Local drafts",
    "privacy.draftBody":
      "The current drawing and message are saved in IndexedDB and restored after refresh. After publishing, the drawing and message are cleared, while nickname, email, and website remain in this browser for your next work until you clear site data.",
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
    "apiError.RATE_LIMITED": "Too many requests. Please wait and try again.",
    "apiError.BACKUP_MISSING_OBJECTS":
      "The backup is incomplete because some media files are missing.",
    "apiError.TURNSTILE_UNCONFIGURED":
      "Turnstile is enabled but its keys are not configured.",
    "apiError.WORK_PURGED":
      "The artwork files were already removed and this work cannot be restored.",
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
    "nav.docs": "文档",
    "nav.about": "关于",
    "nav.privacy": "隐私",
    "nav.admin": "管理",
    "nav.primary": "主导航",
    "nav.language": "语言",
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
    "admin.settings.defaultLocale": "默认语言",
    "admin.settings.defaultLocaleAuto": "跟随浏览器",
    "admin.settings.defaultLocaleHelp":
      "访客没有手动切换过语言时的界面语言：「跟随浏览器」按浏览器语言自动选择；访客自己选过语言后始终以访客的选择为准。",
    "admin.settings.embedAllowedOrigins": "允许嵌入的域名",
    "admin.settings.embedAllowedOriginsHelp":
      "多个来源用逗号分隔并包含 https://；* 允许任意网站，留空仅允许本站嵌入。",
    "admin.settings.embedTheme": "嵌入颜色适配",
    "admin.settings.embedThemeHelp":
      "嵌入页背景透明，只切文字和边线的深浅：放到浅色页面选亮色，放到深色页面选暗色。",
    "admin.settings.embedThemeLight": "亮色（浅色页面）",
    "admin.settings.embedThemeDark": "暗色（深色页面）",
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
  "zh-TW": {
    tagline: "畫一點，留一段記憶。",
    "nav.gallery": "作品廣場",
    "nav.embed": "嵌入",
    "nav.docs": "文件",
    "nav.about": "關於",
    "nav.privacy": "隱私",
    "nav.admin": "管理",
    "nav.primary": "主導覽",
    "nav.language": "語言",
    "meta.gallery": "作品廣場",
    "meta.embed": "嵌入",
    "embed.hostDraw": "我也要畫畫",
    "meta.docs": "說明文件",
    "meta.about": "關於",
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
    "workbench.tooltip.pen": "畫筆",
    "workbench.tooltip.eraser": "橡皮擦",
    "workbench.tooltip.undo": "復原（Ctrl/Cmd+Z）",
    "workbench.tooltip.redo": "重做（Ctrl/Cmd+Shift+Z 或 Y）",
    "workbench.tooltip.clear": "清空畫布（會先確認）",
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
    "workbench.moderationPending":
      "提交成功！作品正在等待站長審核，通過後即可在塗鴉廣場展示。",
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
    "form.emailOptional": "選填 · 不會公開",
    "form.emailPlaceholder": "僅用於顯示頭像",
    "form.emailRequiredNote": "選填 · 不會公開",
    "form.website": "網址",
    "form.websiteOptional": "選填",
    "form.websitePlaceholder": "https://example.com",
    "form.publish": "發布",
    "clear.eyebrow": "清除畫布",
    "clear.title": "清除整幅畫？",
    "clear.body": "畫布上的全部內容與過程都會被刪除，且無法復原。",
    "clear.cancel": "取消",
    "clear.confirm": "清除",
    "clear.nativeConfirm": "確定清除整幅畫嗎？畫布上的全部內容都會被刪除。",
    "detail.loading": "正在載入作品…",
    "detail.loadError": "作品載入失敗。",
    "detail.eyebrow": "一幅可以回放的塗鴉",
    "detail.backToGallery": "← 返回留言牆",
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
    "detail.share": "分享連結",
    "detail.shareCode": "分享程式碼",
    "detail.shareContentCopied": "已複製標題、留言和連結。",
    "detail.shareContentCopyFailed": "複製失敗，請手動複製網址列連結。",
    "shareCode.eyebrow": "分享程式碼",
    "shareCode.heading": "貼到任何支援 HTML 的地方",
    "shareCode.hint":
      "複製下面的程式碼，貼到部落格、markdown 文件或其他支援 HTML 的位置即可。回放畫面會隨頁面寬度自動縮放。",
    "shareCode.copy": "複製程式碼",
    "shareCode.close": "關閉",
    "shareCode.copied": "分享程式碼已複製。",
    "shareCode.copyFailed": "複製失敗，請手動選擇程式碼複製。",
    "shareCode.copiedButton": "已複製 ✓",
    "replayShare.missingWork": "缺少作品參數。",
    "replayShare.loadFailed": "回放載入失敗。",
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
    "replay.speed2": "2x",
    "replay.speed4": "4x",
    "replay.speed8": "8x",
    "replay.canvasAria": "繪畫回放畫布",
    "common.untitled": "未命名塗鴉",
    "error.imageDecode": "圖片解析失敗。",
    "duration.seconds": "{seconds} 秒",
    "duration.minutes": "{minutes} 分 {seconds} 秒",
    "validation.nicknameRequired": "請填寫暱稱。",
    "validation.nicknameLength": "暱稱最多 20 個字元。",
    "validation.titleLength": "標題最多 40 個字元。",
    "validation.descriptionLength": "留言最多 {max} 個字元。",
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
    "admin.stats.pending": "待審核",
    "admin.stats.hidden": "隱藏",
    "admin.stats.deleted": "已刪除",
    "admin.tabsAria": "管理模組",
    "admin.tab.works": "作品與留言",
    "admin.tab.settings": "系統設定",
    "admin.tab.logs": "操作紀錄",
    "admin.tab.embed": "嵌入",
    "admin.tab.about": "關於",
    "admin.tab.docs": "說明",
    "admin.tab.backup": "資料備份",
    "admin.backup.exportTitle": "匯出備份",
    "admin.backup.exportHelp":
      "將全部作品、留言、圖片、繪畫過程、按讚和設定打包成一個 JSON 檔案下載，請妥善保存。",
    "admin.backup.export": "下載備份",
    "admin.backup.importTitle": "匯入備份",
    "admin.backup.importHelp":
      "從備份檔案恢復作品和設定。ID 相同的作品會被覆蓋，其他現有作品保留。",
    "admin.backup.import": "匯入",
    "admin.backup.importing": "正在匯入備份…",
    "admin.backup.imported":
      "已匯入 {works} 個作品：新增 {created} 個，更新 {updated} 個。",
    "admin.backup.noFile": "請先選擇備份檔案。",
    "admin.back": "返回管理後台",
    "admin.filter.status": "狀態",
    "admin.filter.all": "全部",
    "admin.filter.search": "搜尋暱稱或留言",
    "admin.filter.searchPlaceholder": "輸入關鍵字",
    "admin.filter.apply": "篩選",
    "admin.filter.logOperation": "動作",
    "admin.filter.logQuery": "關鍵字（IP / 瀏覽器 / 操作者）",
    "admin.filter.logQueryPlaceholder": "例如 IP、瀏覽器或操作者",
    "admin.filter.logRange": "時間範圍",
    "admin.filter.rangeAll": "全部時間",
    "admin.filter.range24h": "最近 24 小時",
    "admin.filter.range3d": "最近 3 天",
    "admin.filter.range7d": "最近一週",
    "admin.filter.range30d": "最近一個月",
    "admin.log.export": "匯出 CSV",
    "admin.log.exporting": "正在匯出…",
    "admin.log.exported": "已匯出 {count} 筆日誌。",
    "admin.log.exportedTruncated": "已匯出前 {count} 筆日誌（超出匯出上限）。",
    "admin.works.loading": "正在載入作品…",
    "admin.works.updating": "正在更新作品…",
    "admin.works.updated": "作品狀態已更新。",
    "admin.works.restoring": "正在還原作品…",
    "admin.works.restored": "作品已還原並重新公開。",
    "admin.works.empty": "沒有符合的作品。",
    "admin.works.deleting": "正在刪除作品…",
    "admin.works.deleteConfirm":
      "確定刪除這幅作品嗎？刪除後會嘗試清理 R2 檔案。",
    "admin.works.deleteSuccess": "作品已刪除，檔案清理完成。",
    "admin.works.deletePartial": "作品已刪除，但部分檔案清理失敗，可稍後重試。",
    "admin.works.noDescription": "沒有留言",
    "admin.works.recordingSize": "回放大小",
    "admin.works.view": "檢視",
    "admin.works.hide": "隱藏",
    "admin.works.publish": "恢復公開",
    "admin.works.approve": "通過",
    "admin.works.reject": "拒絕",
    "admin.works.unreject": "撤銷拒絕",
    "admin.works.restore": "嘗試恢復",
    "admin.works.edit": "編輯",
    "admin.works.delete": "刪除",
    "admin.works.email": "顯示郵箱",
    "admin.works.emailLoading": "正在解密郵箱…",
    "admin.works.emailFailed": "郵箱讀取失敗。",
    "admin.settings.loading": "正在載入設定…",
    "admin.settings.saving": "正在儲存設定…",
    "admin.settings.saved": "設定已儲存。",
    "admin.settings.group.submissions": "投稿與限制",
    "admin.settings.group.submissionsHelp":
      "控制訪客投稿、冷卻時間以及作品紀錄和圖片大小。",
    "admin.settings.group.site": "頁面與畫布",
    "admin.settings.group.siteHelp":
      "控制網站顯示名稱、頁面寬度與新作品的邏輯畫布尺寸；既有作品繼續使用各自原始尺寸。",
    "admin.settings.group.embed": "嵌入設定",
    "admin.settings.group.embedHelp":
      "控制哪些網站可以透過 iframe 嵌入 Doodlebook。",
    "admin.settings.group.theme": "外觀",
    "admin.settings.group.themeHelp":
      "主色用於按鈕、連結與焦點框；邊線色用於卡片邊框與分割線，按半透明渲染。其餘顏色會自動適配。",
    "admin.settings.submissions": "開放投稿",
    "admin.settings.submissionsHelp": "關閉後訪客暫時無法發布新作品。",
    "admin.settings.turnstile": "啟用 Turnstile",
    "admin.settings.turnstileHelp":
      "提交時必須通過 Cloudflare Turnstile 伺服器端驗證。",
    "admin.settings.moderation": "啟用作品審核",
    "admin.settings.moderationHelp":
      "開啟後使用者提交的作品先進入「待審核」，審核通過後才在作品廣場顯示；拒絕的作品保留資料，可在列表中撤銷或刪除。",
    "admin.settings.standaloneSite": "啟用獨立站點頁面",
    "admin.settings.standaloneSiteHelp":
      "勾選後啟用首頁和作品廣場；預設不勾選，只提供嵌入檢視，文件、關於、隱私頁照常可看。",
    "admin.settings.hostEmbedUrl": "宿主嵌入頁地址",
    "admin.settings.hostEmbedUrlHelp":
      "獨立站點頁面關閉時，訪客訪問首頁或作品廣場 3 秒後跳轉到此地址；留空則顯示「站點頁面已關閉展示，請聯絡管理員」。",
    "admin.settings.cooldown": "投稿冷卻（秒）",
    "admin.settings.pageSize": "作品廣場預設顯示個數",
    "admin.settings.maxDescriptionLength": "留言字數上限",
    "admin.settings.recordingBytes": "繪畫紀錄上限（位元組）",
    "admin.settings.imageBytes": "圖片檔案上限（位元組）",
    "admin.settings.canvasWidth": "畫布寬度（像素）",
    "admin.settings.canvasHeight": "畫布高度（像素）",
    "admin.settings.pageTitle": "頁面標題",
    "admin.settings.pageWidth": "頁面寬度（像素）",
    "admin.settings.pageWidthHelp":
      "控制頁首、正文和頁尾的最大寬度，可設定為 320–1920。",
    "admin.settings.defaultLocale": "預設語言",
    "admin.settings.defaultLocaleAuto": "跟隨瀏覽器",
    "admin.settings.defaultLocaleHelp":
      "訪客沒有手動切換過語言時的介面語言：「跟隨瀏覽器」依瀏覽器語言自動選擇；訪客自己選過語言後始終以訪客的選擇為準。",
    "admin.settings.embedAllowedOrigins": "允許嵌入的網域",
    "admin.settings.embedAllowedOriginsHelp":
      "多個來源以逗號分隔並包含 https://；* 允許任意網站，留空僅允許本站嵌入。",
    "admin.settings.embedTheme": "嵌入顏色適配",
    "admin.settings.embedThemeHelp":
      "嵌入頁背景透明，只切換文字與邊線的深淺：放到淺色頁面選亮色，放到深色頁面選暗色。",
    "admin.settings.embedThemeLight": "亮色（淺色頁面）",
    "admin.settings.embedThemeDark": "暗色（深色頁面）",
    "admin.settings.accentColor": "主色",
    "admin.settings.borderColor": "邊線色",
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
    "admin.status.pending": "待審核",
    "admin.status.rejected": "已拒絕",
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
    "admin.operation.view_email": "檢視郵箱",
    "admin.operation.backup_export": "匯出備份",
    "admin.operation.backup_import": "匯入備份",
    "admin.operation.submit_work": "提交作品",
    "admin.operation.like_work": "按讚作品",
    "admin.operation.admin_login": "管理員登入",
    "admin.operation.admin_logout": "管理員登出",
    "admin.operation.admin_view": "瀏覽後台介面",
    "admin.operation.logs_export": "匯出日誌",
    "admin.log.ip": "IP",
    "admin.log.browser": "瀏覽器",
    "login.eyebrow": "存取控制",
    "login.heading": "管理員入口",
    "login.lead": "請輸入管理員使用者名稱和密碼。",
    "login.username": "使用者名稱",
    "login.password": "密碼",
    "login.button": "登入",
    "login.submitting": "正在登入…",
    "login.failed": "登入失敗。",
    "docs.eyebrow": "說明中心",
    "docs.heading": "安裝、整合與使用",
    "docs.lead":
      "一份隨專案一起部署的說明文件，涵蓋本機安裝、嵌入既有網站、訪客使用和後台日常維護。",
    "docs.navUser": "使用者文件",
    "docs.navAdmin": "管理員文件",
    "docs.backAdmin": "返回管理後台",
    "docs.repoLabel": "專案原始碼",
    "docs.userHeading": "使用說明",
    "docs.userLead":
      "訪客需要知道的一切：怎麼畫、怎麼發佈、怎麼回放、按讚和分享，以及常見問題。",
    "docs.adminDocHeading": "管理員文件",
    "docs.adminDocLead":
      "安裝部署、網站嵌入、後台設定、資料備份與常見問題排解。",
    "docs.quickInstall": "快速安裝",
    "docs.openBuilder": "開啟嵌入設定",
    "docs.tocLabel": "目錄",
    "docs.tocAria": "說明文件目錄",
    "docs.tocInstall": "安裝與部署",
    "docs.tocIntegrate": "網站整合",
    "docs.tocUse": "訪客使用",
    "docs.tocAdmin": "管理後台",
    "docs.tocTips": "常見問題",
    "docs.installHeading": "安裝與部署",
    "docs.installLead":
      "Doodlebook 使用 pnpm workspace。本機模式不依賴 Cloudflare；正式環境既可部署到 Cloudflare Workers，也可走 Netlify + MongoDB Atlas，或執行在自己的伺服器上。",
    "docs.installRequirementLabel": "執行需求",
    "docs.installRequirementBody":
      "需要 Node.js 24 或更新版本，以及 pnpm 11 或更新版本。用 node -v 和 pnpm -v 檢查；沒有 pnpm 時執行 corepack enable（或 npm i -g pnpm@11）。",
    "docs.installLocalHeading": "本機啟動",
    "docs.installLocalBody":
      "複製專案後安裝相依套件並啟動完整本機應用程式。首次啟動會自動準備本機 SQLite 與檔案型 R2，無需額外資料庫。",
    "docs.installDataIsolation":
      "本機資料儲存在 .wrangler/dev 且不會提交到 Git。本機作品、圖片和設定不會自動同步到正式環境；Cloudflare 正式環境使用遠端 D1/R2，Netlify 正式環境使用 MongoDB Atlas，自架正式環境使用 DATA_DIR 目錄。",
    "docs.installAppUrl": "應用程式網址",
    "docs.installAdminUrl": "管理後台",
    "docs.installAdminDefault": "本機預設帳號",
    "docs.installProductionHeading": "Cloudflare Workers",
    "docs.installProductionBody":
      "第一次部署依序執行下列步驟，每條命令都在專案根目錄執行；完成後，日常更新只需要看第 8 步。",
    "docs.cfStep1Heading": "第 1 步：安裝相依套件並登入 Cloudflare",
    "docs.cfStep1Body":
      "以下指令都在專案根目錄執行。login 會開啟瀏覽器授權你的 Cloudflare 帳號；沒有帳號先到 dash.cloudflare.com 註冊，並把網域接入 Cloudflare。",
    "docs.cfStep2Heading": "第 2 步：建立 D1 資料庫和 R2 儲存",
    "docs.cfStep2Body":
      "兩條命令各執行一次。d1 create 的輸出裡有一串 database_id（UUID），下一步要填進設定；R2 名稱固定為 doodlebook。",
    "docs.cfStep3Heading": "第 3 步：修改 wrangler.jsonc",
    "docs.cfStep3Body":
      "開啟專案根目錄的 wrangler.jsonc：把兩處 database_id（頂層和 env.production 裡）的佔位值 00000000-0000-4000-8000-000000000001 換成第 2 步拿到的真實 ID；把 env.production 裡的 routes[0].pattern 和 PUBLIC_APP_URL 改成你的網域（專案預設是作者的 draw.suiyan.cc，不改會預檢失敗），網域需要已經託管在 Cloudflare 上，Custom Domain 才會自動生效。沒有自有網域時：刪掉整個 env.production.routes，並把 PUBLIC_APP_URL 改成 https://doodlebook-production.<你的子網域>.workers.dev（首次部署後 Wrangler 輸出的位址）。",
    "docs.cfStep4Heading": "第 4 步：初始化資料庫",
    "docs.cfStep4Body":
      "先建表，再記錄 migration 版本。兩條都指向遠端正式資料庫，只需要做一次。",
    "docs.cfStep5Heading": "第 5 步：產生並寫入密鑰",
    "docs.cfStep5Body":
      "兩個密鑰分別產生、不要混用：ADMIN_PASSWORD 是後台登入密碼，可以改；EMAIL_ENCRYPTION_KEY 用來加密投稿電子郵件，開始接收投稿後不要更換，另外找地方保存一份。secret put 出現提示時貼上對應的值。",
    "docs.cfStep6Heading": "第 6 步：部署上線",
    "docs.cfStep6Body":
      "這一條命令會自動檢查相依套件、建置頁面、預檢設定（佔位 D1 ID、HTTPS 網域是否填對），再把 Worker 和靜態頁面發佈到 Cloudflare。",
    "docs.cfStep7Heading": "第 7 步：部署後驗證",
    "docs.cfStep7Body":
      "開啟 https://你的網域/api/health，看到 status 為 ok 表示資料庫、儲存、設定都正常；再開啟 https://你的網域/admin/login，使用者名稱是 wrangler.jsonc 裡的 ADMIN_USERNAME（預設 admin），密碼是第 5 步設定的 ADMIN_PASSWORD。登入後發佈一條帶電子郵件的測試作品，確認圖片、回放和後台「檢視郵箱」正常。",
    "docs.cfStep8Heading": "第 8 步：後續更新",
    "docs.cfStep8Body":
      "改程式碼後重新執行 pnpm deploy:production 就會替換 Worker 和頁面，不會動資料庫資料、圖片和密鑰。只有新版本增加了 database/migrations 檔案時才需要更新資料庫：先在後台「資料備份」匯出一份 JSON，再執行 migrations list 查看待執行的遷移，有輸出就執行 migrations apply，最後再部署。",
    "docs.installProductionSecrets":
      "正式環境至少要設定 ADMIN_PASSWORD 和 EMAIL_ENCRYPTION_KEY，不要使用本機預設密碼 admin。啟用 Turnstile 時：Site Key 寫入 wrangler.jsonc 的 env.production.vars.TURNSTILE_SITE_KEY，Secret 用 pnpm dlx wrangler@4.34.0 secret put TURNSTILE_SECRET_KEY --env production 寫入，重新部署後在後台系統設定啟用。",
    "docs.deployOptionsHeading": "正式部署方案",
    "docs.deployPlatform": "平台",
    "docs.deployMethod": "部署方式",
    "docs.deployCloudflareBody": "使用 Workers、D1 和 R2，無需維護伺服器。",
    "docs.deployNetlifyBody":
      "Netlify 託管靜態頁面和函式，資料存在 MongoDB Atlas（文件 + GridFS 存圖）。",
    "docs.deployNetlifyHeading": "Netlify + MongoDB Atlas",
    "docs.deployNetlifyDescription":
      "不用維護伺服器，也不用 Cloudflare 帳號。靜態頁面由 Netlify 託管，介面由單一函式（netlify/functions/server.ts）承擔，中繼資料存 MongoDB Atlas、圖片存 GridFS；專案裡已備好 netlify.toml，連上專案即可。",
    "docs.deployNetlifyEnv":
      "在 Netlify 的站點設定 → 環境變數裡設定：MONGO_URI（Atlas 連線字串）、PUBLIC_APP_URL（最終 HTTPS 網址）、ADMIN_USERNAME、ADMIN_PASSWORD、EMAIL_ENCRYPTION_KEY（兩個密鑰分別用 openssl rand -base64 24 和 openssl rand -base64 32 產生）。選填：MONGO_DB（預設 doodlebook）、MONGO_GRIDFS_BUCKET（預設 doodlebook）、TURNSTILE_SITE_KEY、TURNSTILE_SECRET_KEY、EMBED_ALLOWED_ORIGINS、PUBLIC_API_ALLOWED_ORIGINS、STATS_UTC_OFFSET_MINUTES、PUBLIC_SUBMISSION_RATE_LIMIT、PUBLIC_LIKE_RATE_LIMIT。",
    "docs.netlifyStep1Heading": "第 1 步：建立 MongoDB Atlas 叢集",
    "docs.netlifyStep1Body":
      "在 cloud.mongodb.com 註冊並建立免費的 M0 叢集，新增資料庫使用者（對 doodlebook 庫有讀寫權限），Network Access 先放開 0.0.0.0/0 讓 Netlify 函式能連上。複製連線字串並把密碼替換進去。",
    "docs.netlifyStep2Heading": "第 2 步：把專案匯入 Netlify",
    "docs.netlifyStep2Body":
      "Netlify 控制台選 Add new site → Import an existing project → GitHub → 選 doodlebook 專案。建置指令 pnpm build、發佈目錄 apps/web/dist 和函式路由都由專案裡的 netlify.toml 決定，Netlify 會自動安裝 pnpm。",
    "docs.netlifyStep3Heading": "第 3 步：設定環境變數",
    "docs.netlifyStep3Body":
      "在站點設定 → 環境變數裡加入 MONGO_URI、PUBLIC_APP_URL（例如 https://你的站點.netlify.app）、管理員密碼和電子郵件加密密鑰，儲存後重新部署一次，讓函式讀到這些變數。",
    "docs.netlifyStep4Heading": "第 4 步：驗證與更新",
    "docs.netlifyStep4Body":
      "開啟 https://你的網域/api/health，確認 database、storage、configuration 都是 ok，再到 /admin/login 登入。之後更新只要 git push，Netlify 會自動重建並部署，Atlas 和 GridFS 裡的資料不受影響。",
    "docs.deployNetlifyNote":
      "兩個限制要知道：Netlify 函式請求/回應緩衝上限 6 MB，備份匯出匯入或特別大的投稿要控制在這個範圍（Cloudflare 和自架更寬鬆）。想不註冊 Netlify 先在本地試這套：docker run -d --name doodlebook-mongo -p 127.0.0.1:27077:27017 mongo:7，然後 MONGO_URI=mongodb://127.0.0.1:27077 PUBLIC_APP_URL=http://127.0.0.1:8788 ENVIRONMENT=development pnpm netlify:local（監聽 8788）。",
    "docs.deployCloudVpsBody":
      "國內雲主機（阿里雲/騰訊雲）原始碼安裝部署，逐步指南見專案 docs/deploy/cloud-vps.md。",
    "docs.deployNodeBody":
      "直接在 Linux 主機執行，使用 SQLite 和本機檔案目錄。",
    "docs.deployCloudVpsHeading": "雲主機（阿里雲/騰訊雲）",
    "docs.deployCloudVpsDescription":
      "面向國內雲主機使用者：不用 Docker，直接原始碼安裝 Node.js 24 + pnpm；先在安全組放行 22/80/443，再照 docs/deploy/cloud-vps.md 逐步執行。",
    "docs.deployNodeHeading": "Node.js + systemd",
    "docs.deployNodeDescription":
      "伺服器已安裝 Node.js 24 時，複製專案後可使用 pnpm start:server 直接執行正式服務。透過環境變數設定網域、管理員密碼、加密密鑰和獨立的 DATA_DIR，再以 systemd 託管並放在 HTTPS 反向代理後方。",
    "docs.updateHeading": "更新現有部署",
    "docs.updateSelfHostedBody":
      "Node.js 自架更新：拉取新程式碼後執行 pnpm install && pnpm build，再重新啟動 systemd 服務。SQLite migration 會在服務啟動時自動執行，資料在 DATA_DIR 裡不受影響。",
    "docs.deploySecretsNote":
      "無論選擇哪個平台，都請先備份原有資料，並將 EMAIL_ENCRYPTION_KEY 保存到安全位置；更換該密鑰後歷史電子郵件密文將無法解密。",
    "docs.deployCredentialsHeading": "管理員憑證與電子郵件加密密鑰",
    "docs.deployCredentialsBody":
      "請分別產生管理員密碼和電子郵件加密密鑰，不要重複使用。ADMIN_PASSWORD 只用於後台登入，可以修改；EMAIL_ENCRYPTION_KEY 用於加密投稿電子郵件，從接收第一份投稿起就必須穩定保存。",
    "docs.changeAdminHeading": "修改管理員使用者名稱或密碼",
    "docs.changeAdminBody":
      "Cloudflare 環境修改 wrangler.jsonc 中的 ADMIN_USERNAME，並以 wrangler secret put 更新 ADMIN_PASSWORD 後重新部署。systemd 環境修改對應的環境變數檔案，再重新啟動服務。既有工作階段最長保留 7 天；如需立即全部登出，請清空資料庫中的 admin_sessions 表。",
    "docs.changeAdminNote":
      "修改管理員密碼不會改變電子郵件加密密鑰。不要為了修改管理員密碼而更換 EMAIL_ENCRYPTION_KEY。",
    "docs.integrateHeading": "網站整合",
    "docs.integrateLead":
      "建議使用官方 embed.js。只需一段 HTML，指令碼便會建立 iframe、驗證來源並自動調整高度。",
    "docs.integrateScriptHeading": "官方指令碼接入",
    "docs.integrateScriptBody":
      "下方程式碼會自動使用目前部署網址。把 full 改成 canvas 或 gallery，即可切換顯示模式。",
    "docs.integrateCopy": "複製程式碼",
    "docs.integrateCopied": "嵌入程式碼已複製。",
    "docs.integrateCopyFailed": "無法自動複製，請手動選取並複製程式碼。",
    "docs.integrateModesHeading": "三種顯示模式",
    "docs.integrateMode": "模式",
    "docs.integrateDescription": "用途",
    "docs.integrateModeFull": "同時顯示畫板、發布表單和公開作品列表。",
    "docs.integrateModeCanvas": "只顯示繪畫和發布表單，不顯示公開作品列表。",
    "docs.integrateModeGallery": "只顯示公開作品列表，適合嵌入文章或展示頁面。",
    "docs.integrateBuilderHeading": "可選參數與 iframe",
    "docs.integrateBuilderBody":
      "登入後台後可在嵌入設定頁即時預覽並產生程式碼；不能插入指令碼的編輯器也可以直接使用 iframe 網址。",
    "docs.integrateDirectBody":
      '指令碼也支援 data-height、data-title 和 data-loading 參數；自行建立 iframe 時請保留 allow="clipboard-write"。',
    "docs.integrateSecurityHeading": "允許嵌入與 CSP",
    "docs.integrateSecurityBody":
      "在管理後台的系統設定中維護允許嵌入的網域。填寫完整來源並以逗號分隔；* 允許任意網站，留空僅允許本站嵌入。",
    "docs.integrateCspLabel":
      "宿主頁面如果啟用內容安全策略，需要允許目前 Doodlebook 網域作為指令碼和 iframe 來源。",
    "docs.useHeading": "訪客使用",
    "docs.useLead":
      "訪客無需註冊。繪畫事件與未提交的草稿只儲存在目前瀏覽器，發布後才會寫入伺服器。",
    "docs.useDrawHeading": "繪畫與編輯",
    "docs.useDrawBody":
      "支援滑鼠、觸控和觸控筆；可切換工具、顏色與粗細，並使用復原、重做和清除畫布。",
    "docs.usePublishHeading": "填寫並發布",
    "docs.usePublishBody":
      "填寫暱稱、選填電子郵件、選填留言與個人網址。電子郵件加密儲存，不會出現在公開頁面；填寫了電子郵件的作品會嘗試用電子郵件取得 Gravatar 頭像，沒填則使用暱稱首字母頭像。",
    "docs.useReplayHeading": "回放與按讚",
    "docs.useReplayBody":
      "作品詳情保留完整繪畫過程，可暫停、跳轉進度和使用 2×/4×/8× 倍速；每位訪客可按讚一次。",
    "docs.useShareHeading": "分享作品",
    "docs.useShareBody":
      "可以複製包含作品文字與連結的分享內容，或開啟原圖網址，分享最終畫面與回放頁面；「分享程式碼」可以複製一段 iframe 程式碼，貼到部落格、markdown 文件等任何支援 HTML 的位置即可播放回放。",
    "docs.useMobileHeading": "行動裝置體驗",
    "docs.useMobileBody":
      "畫布、工具列與作品列表均適配窄螢幕；作品列表會依頁面寬度自動分欄，手機上單欄顯示。",
    "docs.useDraftHeading": "本機草稿",
    "docs.useDraftBody":
      "繪畫、留言、暱稱、電子郵件和網址會儲存在 IndexedDB 草稿中，重新整理後可還原。發佈成功後只清除繪畫和留言，暱稱、電子郵件和網址會保留供下一次使用。",
    "docs.adminHeading": "管理後台",
    "docs.adminLead":
      "管理員透過 /admin 登入後，可以維護作品、留言、網站設定、嵌入方式和資料備份。",
    "docs.adminWorksHeading": "作品與留言",
    "docs.adminWorksBody":
      "可依狀態或關鍵字篩選作品，檢視加密電子郵件，編輯文字內容，並執行隱藏、恢復公開、復原或刪除。",
    "docs.adminSettingsHeading": "系統設定",
    "docs.adminSettingsBody":
      "可調整投稿開關、冷卻時間、作品廣場預設顯示個數、畫布尺寸、頁面寬度、預設語言、允許嵌入的網域、主題顏色和網站文案；儲存後立即套用到新請求。",
    "docs.adminBackupHeading": "完整備份與還原",
    "docs.adminBackupBody":
      "資料備份會將作品、留言、設定、按讚，以及原圖、縮圖、繪畫過程和舊快照一起匯出為一個 JSON 檔案。圖片以 Base64 寫入 objects 欄位。",
    "docs.adminBackupStorageHeading": "妥善保存",
    "docs.adminBackupStorageBody":
      "備份檔案包含網站完整內容，應離線加密保存並限制存取。媒體原始總量上限為 32 MB，最終 JSON 上限為 64 MB。",
    "docs.adminBackupRestoreBody":
      "匯入時會完整驗證檔案與繪畫紀錄；相同作品 ID 會覆蓋，其他現有作品保留。還原後的電子郵件密文仍需原來的加密密鑰才能解密。",
    "docs.adminLogsHeading": "操作紀錄",
    "docs.adminLogsBody":
      "登入、設定修改、作品狀態變化、電子郵件檢視、備份操作及檔案清理結果都會留下紀錄，便於排查問題。",
    "docs.tipsHeading": "常見問題",
    "docs.tipsLead":
      "部署和使用時最常見的問題通常來自投稿開關、人機驗證、嵌入來源或上傳大小。",
    "docs.userTipsLead": "使用畫板時最常遇到的問題。",
    "docs.tipSubmissionsHeading": "訪客提示「投稿暫未開放」",
    "docs.tipSubmissionsBody": "站點暫時關閉了投稿，稍後再來試試。",
    "docs.tipEmbedHeading": "嵌入後畫板沒有顯示",
    "docs.tipEmbedBody":
      "檢查宿主頁面是否允許指令碼和 iframe，並確認管理後台中的允許嵌入網域包含宿主網站來源。",
    "docs.tipUploadHeading": "發布時提示檔案過大",
    "docs.tipUploadBody": "減少筆跡數量再發佈，或者稍後重試。",
    "docs.tipSecurityHeading": "還原備份後看不到歷史電子郵件",
    "docs.tipSecurityBody":
      "電子郵件在備份中保持密文。還原環境必須繼續使用匯出時同一份 EMAIL_ENCRYPTION_KEY。",
    "about.eyebrow": "關於",
    "about.heading": "關於 Doodlebook",
    "about.lead":
      "一個隨手塗鴉、留下留言的小畫板。畫一幅畫，寫一句話，看看它是怎麼被畫出來的。",
    "about.siteHeading": "這個畫板",
    "about.siteBody":
      "這裡是 Doodlebook 線上畫板：打開就能畫，寫下暱稱和一句留言就能發佈。每一筆都會被記錄下來，之後誰都能重播它是怎麼畫出來的，也能按讚和分享。作品會出現在作品廣場，畫板還可以嵌入其他網站。",
    "about.siteNavHeading": "站點頁面",
    "about.siteNavBoard": "畫板",
    "about.siteNavGallery": "作品廣場",
    "about.siteNavDocs": "使用說明",
    "about.siteNavPrivacy": "隱私說明",
    "about.projectHeading": "這個專案",
    "about.projectBody":
      "Doodlebook 是一個線上塗鴉畫板加留言牆：不用註冊，打開就能畫；發佈時會保存完整繪畫過程，之後任何人都可以回放它被畫出來的每一步。畫板只有一套通用主題，可以嵌進任何網頁，明色暗色彩色背景都能用。整個站點可以直接部署在自己的 Cloudflare 帳號上。",
    "about.authorHeading": "關於作者",
    "about.authorBody":
      "我是 J.sky，一個喜歡折騰技術和部落格的獨立開發者。平時寫寫程式、讀讀書，偶爾打打遊戲、遛遛狗，把一些奇怪的想法和生活點滴記在碎言部落格上。這個畫板就是用碎言部落格的角落搭起來的小玩具。",
    "about.linkBlog": "碎言部落格",
    "about.sponsorHeading": "贊助支持",
    "about.sponsorBody":
      "如果這個小站點讓你覺得有趣，歡迎請我喝杯咖啡，或者給我家那位四腳吞金獸續點口糧。你的每一分贊助，都在阻止我轉行去送外賣。大恩不言謝，祝你程式碼永無錯誤，摸魚不被抓包！",
    "about.sponsorHint": "掃碼贊助，金額隨意",
    "about.sponsorAlt": "贊助碼",
    "about.versionHeading": "版本與更新紀錄",
    "about.versionLead":
      "目前執行的版本與主要更新內容。每次發佈新版本會在這裡補充紀錄。",
    "about.versionCurrent": "目前版本",
    "footer.changelog": "更新紀錄",
    "notice.updated": "網站已更新至",
    "notice.viewChangelog": "查看更新內容",
    "notice.dismiss": "知道了",
    "privacy.eyebrow": "隱私",
    "privacy.heading": "隱私說明",
    "privacy.lead":
      "發布後，暱稱、留言、作品圖片、繪畫回放和發布時間會對所有訪客可見。",
    "privacy.savedHeading": "我們儲存什麼",
    "privacy.savedBody":
      "提交的電子郵件會以應用層加密形式儲存在伺服器，不會公開。為免每次重複填寫，暱稱、電子郵件和網址會保留在目前瀏覽器的 IndexedDB 草稿中；清除網站資料後它們會被刪除。投稿與按讚限流只保存暫時的密鑰雜湊 IP；投稿、按讚和管理後台的審計日誌會記錄訪客 IP 位址與瀏覽器 User-Agent，僅在後台可見。",
    "privacy.anonymousHeading": "匿名創作",
    "privacy.anonymousBody":
      "Doodlebook 不要求註冊。繪畫過程中，座標與事件只儲存在目前瀏覽器；只有在提交作品時才上傳到伺服器。",
    "privacy.draftHeading": "本機草稿",
    "privacy.draftBody":
      "目前繪畫和留言會儲存在 IndexedDB 草稿中，重新整理頁面後可還原。發佈成功後只清除繪畫和留言，暱稱、電子郵件和網址會保留在瀏覽器中供下一次創作使用，直到清除網站資料。",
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
    "apiError.RATE_LIMITED": "請求過於頻繁，請稍後再試。",
    "apiError.BACKUP_MISSING_OBJECTS": "部分媒體檔案缺失，無法產生完整備份。",
    "apiError.TURNSTILE_UNCONFIGURED": "Turnstile 已啟用，但尚未設定金鑰。",
    "apiError.WORK_PURGED": "作品檔案已被清理，無法還原該作品。",
    "apiError.WORK_PARTIALLY_PURGED": "部分作品檔案已被清理，無法還原該作品。",
    "apiError.CROSS_ORIGIN_ADMIN_REQUEST": "管理請求必須來自本站。",
    "apiError.SERVICE_UNAVAILABLE": "服務暫時無法使用。",
    "apiError.METHOD_NOT_ALLOWED": "不支援該請求方法。",
    "apiError.INTERNAL_ERROR": "服務暫時無法完成請求。",
  },
} as const;

export type MessageKey = keyof (typeof messages)["en"];

const SUPPORTED_LOCALES: Locale[] = ["en", "zh-CN", "zh-TW"];

/** 后台「页面文案」与任一语言的内置默认完全相同时视为未定制：
    交给 i18n 按当前语言渲染，避免默认（zh-CN）文案把翻译覆盖回去。 */
export const isUnsetPageCopy = (field: string, value: string): boolean =>
  SUPPORTED_LOCALES.some(
    (locale) => (messages[locale] as Record<string, string>)[field] === value,
  );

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

const hasStoredLocalePreference = (): boolean => {
  try {
    if (
      typeof localStorage !== "undefined" &&
      normalizeLocale(localStorage.getItem(LOCALE_STORAGE_KEY))
    ) {
      return true;
    }
  } catch {
    // Storage may be unavailable.
  }
  if (typeof document !== "undefined" && typeof document.cookie === "string") {
    for (const part of document.cookie.split(";")) {
      const [name, ...value] = part.trim().split("=");
      if (
        name === "doodlebook_locale" &&
        normalizeLocale(decodeURIComponent(value.join("=")))
      ) {
        return true;
      }
    }
  }
  return false;
};

const syncLocaleSelects = (locale: Locale): void => {
  for (const node of Array.from(
    document.querySelectorAll("[data-locale-select]"),
  )) {
    (node as unknown as HTMLSelectElement).value = locale;
  }
};

/** 后台「默认语言」：访客没手动切换过语言时用它，不写入访客的本地偏好。 */
export const applyDefaultLocale = (value: string | null | undefined): void => {
  if (typeof document === "undefined") {
    return;
  }
  const locale = normalizeLocale(value);
  if (!locale || hasStoredLocalePreference()) {
    return;
  }
  if (document.documentElement.dataset.locale === locale) {
    return;
  }
  document.documentElement.dataset.locale = locale;
  document.documentElement.lang = locale;
  applyTranslations();
  syncLocaleSelects(locale);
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
