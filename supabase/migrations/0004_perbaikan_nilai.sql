-- Perbaikan app.nilai: kolom dengan nama sama (mis. id, id) dicocokkan per kemunculan.
-- Sebelumnya kolom duplikat dihitung sekali sehingga kunci (a, a) bisa cocok penuh
-- dengan hasil satu kolom (a).
begin;

create or replace function app.nilai(p_kunci jsonb, p_hasil jsonb, c jsonb) returns jsonb language plpgsql immutable as $$
declare
  kk text[]; km text[]; ik int[] := '{}'; im int[] := '{}'; irisan int := 0; gabungan int; i int; sk record;
  nk int := jsonb_array_length(p_kunci->'rows'); nm int := jsonb_array_length(p_hasil->'rows');
  tol numeric := (c->>'numeric_tolerance')::numeric; cocok_k int[] := '{}'; cocok_m int[] := '{}';
  s_kolom numeric; s_baris numeric; s_isi numeric; skor numeric; status text; umpan jsonb := '[]'; hilang text[] := '{}'; lebih text[] := '{}';
begin
  select array_agg(lower(trim(v)) order by o) into kk from jsonb_array_elements_text(p_kunci->'columns') with ordinality x(v, o);
  select array_agg(lower(trim(v)) order by o) into km from jsonb_array_elements_text(p_hasil->'columns') with ordinality x(v, o);
  if c->>'match_columns_by' = 'position' then
    irisan := least(cardinality(kk), cardinality(km)); gabungan := greatest(cardinality(kk), cardinality(km));
    ik := array(select generate_series(0, irisan - 1)); im := ik;
  elsif (c->>'ignore_column_order')::boolean then
    -- Cocokkan kemunculan ke-n setiap nama kolom, lalu hitung irisan/gabungan per kemunculan.
    for sk in
      select k.nama, k.o as ko, m.o as mo
      from (
        select x.nama, x.o, row_number() over (partition by x.nama order by x.o) as ke
        from unnest(kk) with ordinality x(nama, o)
      ) k
      join (
        select x.nama, x.o, row_number() over (partition by x.nama order by x.o) as ke
        from unnest(km) with ordinality x(nama, o)
      ) m on m.nama = k.nama and m.ke = k.ke
      order by k.o
    loop
      ik := ik || (sk.ko - 1); im := im || (sk.mo - 1);
    end loop;
    irisan := cardinality(ik);
    select coalesce(sum(greatest(coalesce(k.jumlah, 0), coalesce(m.jumlah, 0))), 0)::int into gabungan
    from (select nama, count(*)::int as jumlah from unnest(kk) x(nama) group by nama) k
    full join (select nama, count(*)::int as jumlah from unnest(km) x(nama) group by nama) m using (nama);
  else
    -- Urutan kolom wajib cocok posisi per posisi.
    for i in 1 .. least(cardinality(kk), cardinality(km)) loop
      if kk[i] = km[i] then
        ik := ik || (i - 1); im := im || (i - 1); irisan := irisan + 1;
      end if;
    end loop;
    gabungan := cardinality(kk) + cardinality(km) - irisan;
  end if;
  if c->>'match_columns_by' = 'name' then
    hilang := array(select distinct n from unnest(kk) n where n <> all (km));
    lebih := array(select distinct n from unnest(km) n where n <> all (kk));
  end if;

  if irisan > 0 and (c->>'ordered')::boolean then
    select coalesce(array_agg(no), '{}') into cocok_k from app.bentuk(p_kunci->'rows', ik, c) k join app.bentuk(p_hasil->'rows', im, c) m using (no)
      where k.pola = m.pola and app.dekat(k.angka, m.angka, tol);
    cocok_m := cocok_k;
  elsif irisan > 0 then
    -- Tahap 1: baris yang persis sama. Tahap 2: sisanya dibandingkan dengan toleransi angka.
    select coalesce(array_agg(k.no), '{}'), coalesce(array_agg(m.no), '{}') into cocok_k, cocok_m
      from (select no, tanda, row_number() over (partition by tanda order by no) u from app.bentuk(p_kunci->'rows', ik, c)) k
      join (select no, tanda, row_number() over (partition by tanda order by no) u from app.bentuk(p_hasil->'rows', im, c)) m using (tanda, u);
    for sk in select k.no as kn, m.no as mn from app.bentuk(p_kunci->'rows', ik, c) k
        join app.bentuk(p_hasil->'rows', im, c) m on k.pola = m.pola and abs(k.angka[1] - m.angka[1]) <= tol
        where tol > 0 and k.no <> all (cocok_k) and m.no <> all (cocok_m) and app.dekat(k.angka, m.angka, tol) order by 1, 2 loop
      if sk.kn <> all (cocok_k) and sk.mn <> all (cocok_m) then cocok_k := cocok_k || sk.kn; cocok_m := cocok_m || sk.mn; end if;
    end loop;
  end if;

  s_kolom := irisan::numeric / gabungan;
  s_baris := case when greatest(nk, nm) = 0 then 1 else 1 - abs(nm - nk)::numeric / greatest(nk, nm) end;
  s_isi := case when irisan = 0 then 0 when greatest(nk, nm) = 0 then 1 else cardinality(cocok_k)::numeric / greatest(nk, nm) end;
  skor := round(100 * (0.2 * s_kolom + 0.1 * s_baris + 0.7 * s_isi), 1);
  status := case when s_kolom = 1 and s_baris = 1 and s_isi = 1 then 'benar' when skor >= (c->>'partial_threshold')::numeric then 'mendekati' else 'salah' end;

  -- Umpan balik disusun lengkap; yang tampil disaring menurut tingkat tugas (app.saring).
  if s_kolom < 1 then
    umpan := umpan || jsonb_build_object('type', 'columns', 'min', 1, 'max', 1, 'message', 'Kolom tidak sesuai.')
      || coalesce((select jsonb_agg(jsonb_build_object('type', 'columns', 'min', 2, 'max', 3, 'message', format('Kolom "%s" tidak ditemukan.', n))) from unnest(hilang) n), '[]')
      || coalesce((select jsonb_agg(jsonb_build_object('type', 'columns', 'min', 2, 'max', 3, 'message', format('Kolom "%s" tidak diminta.', n))) from unnest(lebih) n), '[]');
    if cardinality(hilang) + cardinality(lebih) = 0 then
      umpan := umpan || jsonb_build_object('type', 'columns', 'min', 2, 'max', 3, 'message',
        case when cardinality(kk) = cardinality(km) then 'Urutan kolom tidak sesuai.' else format('Hasil Anda %s kolom, diharapkan %s kolom.', cardinality(km), cardinality(kk)) end);
    end if;
  end if;
  if nk <> nm then
    umpan := umpan || jsonb_build_object('type', 'row_count', 'min', 1, 'max', 1, 'message', 'Jumlah baris tidak sesuai.')
      || jsonb_build_object('type', 'row_count', 'min', 2, 'max', 3, 'message', format('Hasil Anda %s baris, diharapkan %s baris.', nm, nk));
  end if;
  if s_isi < 1 and irisan > 0 then
    umpan := umpan || jsonb_build_object('type', 'rows', 'min', 1, 'max', 2, 'message', 'Ada isi baris yang tidak cocok.')
      || jsonb_build_object('type', 'rows', 'min', 3, 'max', 3, 'message', 'Contoh baris yang tidak cocok.',
        'expected_columns', p_kunci->'columns', 'actual_columns', p_hasil->'columns',
        'expected', (select coalesce(jsonb_agg(v order by o), '[]') from (select v, o from jsonb_array_elements(p_kunci->'rows') with ordinality x(v, o) where o <> all (cocok_k) order by o limit 5) z),
        'actual', (select coalesce(jsonb_agg(v order by o), '[]') from (select v, o from jsonb_array_elements(p_hasil->'rows') with ordinality x(v, o) where o <> all (cocok_m) order by o limit 5) z));
  end if;
  return jsonb_build_object('score', skor, 'status', status, 'feedback', umpan, 'components', jsonb_build_object('kolom', s_kolom, 'baris', s_baris, 'isi', s_isi));
end $$;

commit;
