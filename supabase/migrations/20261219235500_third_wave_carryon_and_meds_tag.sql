-- 補充修正：處方藥改用 essential_meds 標籤，並為處方藥、暈車藥、SIM 卡、退卡針允許放入 carryon_case 登機箱

UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft','carryon_case']::text[],
    tags = array['essential_meds']::text[]
WHERE name = '個人處方藥';

UPDATE public.items
SET bag_prefs = array['pouch','backpack','anti_theft','carryon_case']::text[]
WHERE name = '暈車藥';

UPDATE public.items
SET bag_prefs = array['wallet','tech_pouch','backpack','briefcase','anti_theft','sling','carryon_case']::text[]
WHERE name IN ('實體 SIM 卡', '實體SIM卡');

UPDATE public.items
SET bag_prefs = array['tech_pouch','backpack','briefcase','anti_theft','sling','carryon_case']::text[]
WHERE name = '退卡針';
