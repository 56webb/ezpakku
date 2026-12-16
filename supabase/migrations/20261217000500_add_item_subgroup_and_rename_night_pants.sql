-- 1. 為 public.items 新增選填子分組欄位 subgroup（nullable，100% 向下相容既有資料）
alter table public.items
  add column if not exists subgroup text;

-- 2. 將「晚安褲」(itemId(145)) 更名為「安睡褲」並指定子分組為「生理用品」
update public.items
set
  name = '安睡褲',
  subgroup = '生理用品'
where id = '20000000-0000-4000-8000-000000000145';
