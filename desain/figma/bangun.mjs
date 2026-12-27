import { readFileSync, writeFileSync } from 'node:fs'
const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8')
const assets = {
  logo: read('../../src/gambar/logo.svg'),
  ilustrasi: read('../../src/gambar/mahasiswa.svg'),
}
for (const name of ['user', 'users', 'mail', 'eye', 'lock']) {
  assets[name] = read('../ikon/' + name + '.svg').replaceAll('currentColor', '#665D6B')
}
writeFileSync(new URL('code.js', import.meta.url), 'const ASSETS = ' + JSON.stringify(assets) + ';\n' + read('plugin.txt'))
