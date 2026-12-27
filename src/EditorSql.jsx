import CodeMirror, { EditorView } from '@uiw/react-codemirror'
import { PostgreSQL, sql } from '@codemirror/lang-sql'
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const gaya = EditorView.theme({
  '&': { backgroundColor: 'transparent', color: 'var(--ink)', fontSize: '14px', height: '100%' },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--font-mono)', lineHeight: '24px' },
  '.cm-content': { padding: '18px 0' },
  '.cm-gutters': { color: 'var(--muted)', border: 'none', fontSize: '13px', minWidth: '48px', justifyContent: 'flex-end' },
})
const warna = syntaxHighlighting(HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.standard(t.name), t.bool, t.null], color: 'var(--primary)', fontWeight: '700' },
  { tag: t.string, color: 'var(--benar)' },
  { tag: t.comment, color: 'var(--muted)' },
]))
const dasar = [gaya, warna, sql({ dialect: PostgreSQL }), EditorView.lineWrapping]
const SETELAN = { foldGutter: false, highlightActiveLine: false, highlightActiveLineGutter: false, autocompletion: false, syntaxHighlighting: false }

export default function EditorSql({ value, onChange, label = 'Query SQL', tinggi }) {
  return (
    <CodeMirror className="sql" value={value} onChange={onChange} readOnly={!onChange} editable={Boolean(onChange)} basicSetup={SETELAN} theme="none" height={tinggi}
      extensions={[...dasar, EditorView.contentAttributes.of({ 'aria-label': label, ...(onChange ? {} : { tabindex: '0' }) })]} />
  )
}
