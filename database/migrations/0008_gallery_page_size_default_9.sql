-- 作品广场默认显示个数默认值从 20 调整为 9；只改仍是旧默认 20 的设置行。
UPDATE system_settings SET gallery_page_size = 9 WHERE gallery_page_size = 20;
