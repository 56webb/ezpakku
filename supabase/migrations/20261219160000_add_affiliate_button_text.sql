-- 為導購連結新增選填的前台按鈕文字（純新增欄位，留白時前台預設顯示「推薦」）
alter table public.affiliates
  add column if not exists button_text text not null default ''
    check (char_length(button_text) <= 24);
