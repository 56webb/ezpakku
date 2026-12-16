-- 修復 anon 讀取公開文章時因 RLS 參考 public.users 而報 42501 permission denied 的問題
-- 拆分為純公開政策（僅檢查 is_published = true，不碰 public.users）與管理員完整權限政策（僅限 authenticated）
drop policy if exists blog_posts_public_read on public.blog_posts;
create policy blog_posts_public_read on public.blog_posts
for select to anon, authenticated
using (is_published = true);
