// Hanya role yang dikenal boleh membuka halaman aplikasi.
export function jenisAkses(role) {
  if (role === 'superadmin') return 'superadmin'
  if (role === 'admin') return 'dosen'
  if (role === 'student') return 'mahasiswa'
  if (role === 'pending') return 'menunggu'
  if (role === 'dicabut') return 'dicabut'
  return 'ditolak'
}

// Supabase dapat mengembalikan user dengan identities kosong untuk email yang sudah terdaftar.
export function pendaftaranTersamarkan(user) {
  return Array.isArray(user?.identities) && user.identities.length === 0
}
