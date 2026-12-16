-- 新增「電子檔」虛擬包型（手機截圖、QR Code、電子機票、住宿確認單與保單）
alter type public.bag_type add value if not exists 'digital_docs';
