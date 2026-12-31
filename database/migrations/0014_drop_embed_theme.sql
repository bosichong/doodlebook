-- 嵌入页改为单一通用主题：不再需要亮/暗适配，system_settings 删除 embed_theme 列。
ALTER TABLE system_settings DROP COLUMN embed_theme;
