-- SESI 2: kartu per meja. Jalankan SEKALI di Supabase > SQL Editor.

-- Satu "kartu meja" = semua pesanan meja itu yang belum dibayar (dibayar = false).
-- Setelah admin menekan "Tutup meja", pesanan ditandai dibayar; pesanan berikutnya
-- dari meja yang sama akan membuka kartu baru.
alter table pesanan add column if not exists dibayar boolean not null default false;
alter table pesanan add column if not exists waktu_bayar timestamptz;

-- Pesanan lama dianggap sudah beres, supaya tidak muncul sebagai kartu meja.
update pesanan set dibayar = true, waktu_bayar = coalesce(waktu_bayar, now()) where dibayar = false;
