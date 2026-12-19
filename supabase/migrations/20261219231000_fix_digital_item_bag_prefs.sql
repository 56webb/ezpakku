-- 修正 8 項電子檔／SIM 卡／退卡針物品的 bag_prefs 允許放置箱包範圍
update public.items set bag_prefs = array['digital_docs']::text[] where name = 'eSIM';
update public.items set bag_prefs = array['digital_docs']::text[] where name = '旅平險保單電子檔';
update public.items set bag_prefs = array['digital_docs', 'wallet']::text[] where name = '機票';
update public.items set bag_prefs = array['digital_docs', 'wallet', 'anti_theft']::text[] where name = '簽證';
update public.items set bag_prefs = array['digital_docs', 'wallet']::text[] where name = '住宿確認單';
update public.items set bag_prefs = array['digital_docs', 'wallet', 'anti_theft']::text[] where name = '護照影本';
update public.items set bag_prefs = array['tech_pouch', 'backpack', 'briefcase', 'anti_theft', 'sling']::text[] where name in ('實體 SIM 卡', '實體SIM卡');
update public.items set bag_prefs = array['tech_pouch', 'backpack', 'briefcase', 'anti_theft', 'sling']::text[] where name = '退卡針';
