-- 第二波：全庫物品 bag_prefs 與 safety tags 修正，並新增 Visit Japan Web QR Code 截圖
-- 可回滾（見檔尾 ROLLBACK 區段）

-- 1. 個人處方藥：移除 suitcase，不放 digital_docs，補 essential_docs
UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft']::text[],
    tags = array['essential_docs']::text[]
WHERE name = '個人處方藥';

-- 2. 暈車藥：移除 suitcase
UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft']::text[]
WHERE name = '暈車藥';

-- 3. 護照正本：補 essential_docs
UPDATE public.items
SET tags = array['essential_docs']::text[]
WHERE name = '護照正本';

-- 4. 相機組：移除 suitcase，補 device + lithium
UPDATE public.items
SET bag_prefs = array['tech_pouch','backpack','briefcase','anti_theft','sling']::text[],
    tags = array['device','lithium']::text[]
WHERE name = '相機組';

-- 5. 筆電：移除 suitcase，補 device + lithium
UPDATE public.items
SET bag_prefs = array['tech_pouch','backpack','briefcase','anti_theft','sling']::text[],
    tags = array['device','lithium']::text[]
WHERE name = '筆電';

-- 6. 藥品 12 件：移除 suitcase 並補入 sling；眼藥水另補 liquids
UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft','sling']::text[]
WHERE name IN (
  '感冒藥', '退燒藥', '止痛藥', '胃藥', '止瀉藥', '便秘藥',
  '過敏藥', '外傷藥膏', '嘴破藥膏', '酸痛貼布', '綜合維他命'
);

UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft','sling']::text[],
    tags = array['liquids']::text[]
WHERE name = '眼藥水';

-- 7. 耳機、Wi-Fi 分享器：移除 suitcase，補 device
UPDATE public.items
SET bag_prefs = array['tech_pouch','backpack','briefcase','anti_theft','sling']::text[],
    tags = array['device']::text[]
WHERE name IN ('耳機', 'Wi-Fi 分享器');

-- 8. 眼鏡組移除 suitcase；隱眼保養藥水補 liquids
UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft']::text[]
WHERE name IN ('眼鏡', '隱形眼鏡', '隱眼水盒', '隱眼小夾子');

UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft']::text[],
    tags = array['liquids']::text[]
WHERE name = '隱眼保養藥水';

-- 9. 駕照正本、國際駕照：實體優先，digital_docs 排最後，補 essential_docs
UPDATE public.items
SET bag_prefs = array['wallet','anti_theft','backpack','sling','digital_docs']::text[],
    tags = array['essential_docs']::text[]
WHERE name IN ('駕照正本', '國際駕照');

-- 10. 證件大頭照：實體優先，digital_docs 排最後
UPDATE public.items
SET bag_prefs = array['wallet','anti_theft','sling','backpack','digital_docs']::text[]
WHERE name = '證件大頭照';

-- 11. 機票、住宿確認單、簽證：補 essential_docs
UPDATE public.items
SET tags = array['essential_docs']::text[]
WHERE name IN ('機票', '住宿確認單', '簽證');

-- 12. 實體 SIM 卡：補入 wallet
UPDATE public.items
SET bag_prefs = array['wallet','tech_pouch','backpack','briefcase','anti_theft','sling']::text[]
WHERE name IN ('實體 SIM 卡', '實體SIM卡');

-- 13. 手錶：default_bag 改 personal，直接移除 suitcase，補 device
UPDATE public.items
SET default_bag = 'personal',
    bag_prefs = array['carryon_case','backpack','sling','duffel','large_backpack','custom_large','packing_cube']::text[],
    tags = array['device']::text[]
WHERE name = '手錶';

-- 14. 飾品：補入 anti_theft 並移除 suitcase
UPDATE public.items
SET bag_prefs = array['anti_theft','carryon_case','backpack','sling','packing_cube','duffel','large_backpack','custom_large']::text[]
WHERE name = '飾品';

-- 15. 維持器：移除 suitcase
UPDATE public.items
SET bag_prefs = array['pouch','makeup_bag','carryon_case','backpack','sling']::text[]
WHERE name = '維持器';

-- 16. 退稅單防水夾鏈袋：改 personal 隨身出示
UPDATE public.items
SET default_bag = 'personal',
    bag_prefs = array['wallet','anti_theft','backpack','sling']::text[]
WHERE name = '退稅單防水夾鏈袋';

-- 17. 原子筆：改 personal（機上填寫入境卡）
UPDATE public.items
SET default_bag = 'personal',
    bag_prefs = array['backpack','sling','anti_theft','pouch']::text[]
WHERE name = '原子筆';

-- 18. 新增 Visit Japan Web QR Code 截圖（與既有必帶項目同名對齊）
INSERT INTO public.items (
  id, category_id, name, default_bag, bag_prefs, tags, is_active, sort_order
)
SELECT
  '20000000-0000-4000-8000-000000000207',
  '10000000-0000-4000-8000-000000000004',
  'Visit Japan Web QR Code 截圖',
  'personal',
  array['digital_docs']::text[],
  array['essential_docs']::text[],
  true,
  COALESCE((SELECT MAX(sort_order) + 1 FROM public.items), 206)
WHERE NOT EXISTS (
  SELECT 1 FROM public.items WHERE name = 'Visit Japan Web QR Code 截圖'
);

-- ============================================================================
-- ROLLBACK（如需回滾本批變更，可依下列 SQL 還原）
-- DELETE FROM public.items WHERE name = 'Visit Japan Web QR Code 截圖';
-- UPDATE public.items SET bag_prefs = array['pouch','backpack','anti_theft','suitcase']::text[], tags = '{}'::text[] WHERE name IN ('個人處方藥','暈車藥','感冒藥','退燒藥','止痛藥','胃藥','止瀉藥','便秘藥','過敏藥','眼藥水','外傷藥膏','嘴破藥膏','酸痛貼布','綜合維他命','眼鏡','隱形眼鏡','隱眼水盒','隱眼保養藥水','隱眼小夾子');
-- UPDATE public.items SET tags = '{}'::text[] WHERE name IN ('護照正本','機票','住宿確認單','簽證');
-- UPDATE public.items SET bag_prefs = array['tech_pouch','backpack','briefcase','anti_theft','sling','suitcase']::text[], tags = '{}'::text[] WHERE name IN ('相機組','筆電','耳機','Wi-Fi 分享器');
-- UPDATE public.items SET bag_prefs = array['anti_theft','wallet','backpack','sling']::text[], tags = '{}'::text[] WHERE name IN ('駕照正本','國際駕照');
-- UPDATE public.items SET bag_prefs = array['wallet','anti_theft','sling','backpack']::text[] WHERE name = '證件大頭照';
-- UPDATE public.items SET bag_prefs = array['tech_pouch','backpack','briefcase','anti_theft','sling']::text[] WHERE name IN ('實體 SIM 卡','實體SIM卡');
-- UPDATE public.items SET default_bag = 'main', bag_prefs = array['suitcase','carryon_case','duffel','large_backpack','custom_large','packing_cube','backpack','sling']::text[], tags = '{}'::text[] WHERE name = '手錶';
-- UPDATE public.items SET bag_prefs = array['suitcase','carryon_case','duffel','large_backpack','custom_large','packing_cube','backpack','sling']::text[] WHERE name = '飾品';
-- UPDATE public.items SET bag_prefs = array['pouch','makeup_bag','suitcase','carryon_case','backpack','sling']::text[] WHERE name = '維持器';
-- UPDATE public.items SET default_bag = 'main', bag_prefs = array['suitcase','carryon_case','duffel','large_backpack','backpack','tote','sling']::text[] WHERE name IN ('退稅單防水夾鏈袋','原子筆');
-- ============================================================================
