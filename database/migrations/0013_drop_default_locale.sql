-- 移除多语言支持：system_settings 删除 default_locale 列。
ALTER TABLE system_settings DROP COLUMN default_locale;
