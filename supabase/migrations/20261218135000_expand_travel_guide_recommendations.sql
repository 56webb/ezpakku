-- 擴充 esim_recommendations 成為「全主題各國攻略推薦」資料表（純新增欄位，完全向下相容）
alter table public.esim_recommendations
  add column if not exists topic text not null default 'esim'
    check (topic in (
      'esim', 'adapter', 'security', 'insurance', 'transport',
      'powerbank', 'packing', 'flight', 'seasonal', 'kids', 'general'
    )),
  add column if not exists match_keywords text not null default ''
    check (char_length(match_keywords) <= 300),
  add column if not exists trigger_condition text not null default 'always'
    check (trigger_condition in (
      'always', 'high_voltage', 'long_haul', 'winter', 'beach', 'with_kids'
    ));

create index if not exists idx_esim_recommendations_topic
  on public.esim_recommendations (is_active, topic, scope_type, scope_value, sort_order);
