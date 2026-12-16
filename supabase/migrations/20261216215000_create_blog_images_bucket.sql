-- 建立部落格專用公開圖片空間（完全獨立，僅管理員後台 API 可上傳，單檔上限 5MB）
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'blog-images',
  'blog-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do nothing;

create policy blog_images_public_read on storage.objects
for select to public
using (bucket_id = 'blog-images');
