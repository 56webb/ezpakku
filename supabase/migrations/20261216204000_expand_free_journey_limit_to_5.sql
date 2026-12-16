-- 將免費旅程欄位上限由 2 格放寬至 5 格，並同步升級既有用戶的欄位上限
alter table public.users alter column slot_capacity set default 5;
update public.users set slot_capacity = 5 where slot_capacity < 5;
