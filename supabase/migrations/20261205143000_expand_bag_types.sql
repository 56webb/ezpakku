-- 擴充 public.bag_type enum，支援現代 16 款現代旅行包包（安全冪等）
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'carryon_case';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'duffel';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'gear_bag';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'tote';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'briefcase';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'camera_bag';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'tech_pouch';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'packing_cube';
ALTER TYPE public.bag_type ADD VALUE IF NOT EXISTS 'diaper_bag';
