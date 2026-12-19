-- 新增 stroller（嬰兒推車）包款 enum 值並更新目錄圖示類型（純新增，不影響既有用戶資料）
alter type public.bag_type add value if not exists 'stroller';

update public.bag_type_catalog
set bag_type = 'stroller', updated_at = now()
where label = '嬰兒推車';
