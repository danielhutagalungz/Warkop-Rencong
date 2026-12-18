-- SESI 1: stok menu. Jalankan SEKALI di Supabase > SQL Editor.

-- stok NULL  = tanpa batas (perilaku lama, semua menu lama tetap bisa dipesan)
-- stok 0     = HABIS
-- stok > 0   = sisa porsi
alter table menu add column if not exists stok integer check (stok >= 0);

-- Kurangi stok secara atomik (aman kalau dua meja memesan bersamaan).
-- Mengembalikan true kalau berhasil, false kalau stok tidak cukup.
create or replace function kurangi_stok(p_id bigint, p_qty integer)
returns boolean language plpgsql as $$
begin
  update menu set stok = stok - p_qty
   where id = p_id and (stok is null or stok >= p_qty);
  return found;
end $$;

-- Kembalikan stok (dipakai kalau pesanan gagal disimpan)
create or replace function tambah_stok(p_id bigint, p_qty integer)
returns void language plpgsql as $$
begin
  update menu set stok = stok + p_qty where id = p_id and stok is not null;
end $$;
