import { create } from '../utils/dom'

const STYLE_ID = 'awsl-word-editor-style'

const ensureStyles = (): void => {
  if (document.getElementById(STYLE_ID)) return
  const style = create('style', [], { attrs: { id: STYLE_ID } })
  style.textContent = `
.awsl-word-editor-backdrop{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.38);box-sizing:border-box}
.awsl-word-editor{width:min(480px,100%);padding:20px;border-radius:12px;background:#fff;color:#222;box-shadow:0 8px 32px rgba(0,0,0,.24);font:14px/1.5 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;box-sizing:border-box}
.awsl-word-editor-title{margin:0 0 8px;font-size:16px;font-weight:600}
.awsl-word-editor-hint{margin:0 0 10px;color:#555;white-space:pre-line}
.awsl-word-editor-input{display:block;width:100%;min-height:120px;max-height:50vh;resize:vertical;padding:10px;border:1px solid #888;border-radius:8px;font:14px/1.5 inherit;box-sizing:border-box;color:#222;background:#fff}
.awsl-word-editor-input:focus{outline:2px solid #6659a8;outline-offset:1px}
.awsl-word-editor-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.awsl-word-editor-button{border:0;border-radius:999px;padding:8px 18px;font:inherit;cursor:pointer}
.awsl-word-editor-cancel{background:#eee;color:#333}.awsl-word-editor-confirm{background:#6659a8;color:#fff}
`
  document.head.append(style)
}

export const editWordsDialog = (value: string): Promise<string | null> => new Promise((resolve) => {
  ensureStyles()

  const backdrop = create('div', ['awsl-word-editor-backdrop'], {
    attrs: { role: 'presentation' },
  })
  const dialog = create('section', ['awsl-word-editor'], {
    attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'awsl-word-editor-title' },
  })
  const title = create('h2', ['awsl-word-editor-title'], {
    attrs: { id: 'awsl-word-editor-title' },
    html: '自定义弹幕短语',
  })
  const hint = create('p', ['awsl-word-editor-hint'], {
    html: '输入多个短语，以 ; 分隔\nEnter multiple phrases, separated by ";"',
  })
  const textarea = create('textarea', ['awsl-word-editor-input'], {
    attrs: { 'aria-label': '自定义弹幕短语', rows: '5', spellcheck: 'false' },
  }) as HTMLTextAreaElement
  textarea.value = value

  const actions = create('div', ['awsl-word-editor-actions'])
  const cancel = create('button', ['awsl-word-editor-button', 'awsl-word-editor-cancel'], {
    attrs: { type: 'button' },
    html: '取消',
  })
  const confirm = create('button', ['awsl-word-editor-button', 'awsl-word-editor-confirm'], {
    attrs: { type: 'button' },
    html: '确定',
  })
  actions.append(cancel, confirm)
  dialog.append(title, hint, textarea, actions)
  backdrop.append(dialog)
  document.body.append(backdrop)

  let finished = false
  const finish = (result: string | null): void => {
    if (finished) return
    finished = true
    document.removeEventListener('keydown', onKeyDown, true)
    backdrop.remove()
    resolve(result)
  }
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      event.preventDefault()
      finish(null)
    } else if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
      event.preventDefault()
      finish(textarea.value)
    }
  }

  cancel.addEventListener('click', () => finish(null))
  confirm.addEventListener('click', () => finish(textarea.value))
  backdrop.addEventListener('click', (event) => {
    if (event.target === backdrop) finish(null)
  })
  document.addEventListener('keydown', onKeyDown, true)
  textarea.focus()
  textarea.select()
})
