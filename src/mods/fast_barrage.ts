import { BiliSelectors } from "../constants";
import { $, $$, $H, append, attrs, create, observe, on } from "../utils/dom";
import { isEnabled, isSettingsReady, onSettingsChanged, readWords, writeWords } from "../settings";

const ROW_CLASS = 'awsl-fast-barrage'

const ButtonStyle = {
  'height': '28px',
  'line-height': '28px',
  'border-radius': '9999px',
  'border': 'none',
  'font-size': '13px',
  'padding': '0 12px',
  'box-sizing': 'border-box',
  'transition': 'all .3s',
  'display': 'inline-flex',
  '-ms-flex-align': 'center',
  'align-items': 'center',
  'cursor': 'pointer',
  'color': '#ffffff',
}

// MutationObserver 的回调是异步的：await 读取词条期间页面可能继续变动，
// 没有这个标记的话同一块发送区会被并发注入多行按钮。
let injecting = false

const removeInjected = (): void => {
  $$(document, `.${ROW_CLASS}`).forEach((row) => row.remove())
  $$(document, `${BiliSelectors.barrageSendingArea}[awsl="yes"]`).forEach((composer) => {
    attrs(composer as HTMLElement, { awsl: null })
  })
}

const sync = async (): Promise<void> => {
  if(!isSettingsReady() || !isEnabled('fastBarrage')) return
  if(injecting) return

  const player = $(document, BiliSelectors.player)
  if(!player) return

  const composer = $(document, `${BiliSelectors.barrageSendingArea}:not([awsl="yes"])`) as HTMLElement | null
  if(!composer) return

  injecting = true
  try {
    const words = (await readWords()).split(';').filter(t => !!t)

    const success = injectButtons(composer, words)
    if(success) {
      attrs(composer, {'awsl': 'yes'})
    }
  } catch (error) {
    console.error('[bili-awsl] failed to inject barrage buttons', error)
  } finally {
    injecting = false
  }
}

// 开关或词条变化后整行重建，保证按钮和当前设置一致
const rebuild = async (): Promise<void> => {
  removeInjected()
  await sync()
}

observe(document.body, () => {
  void sync()
})

onSettingsChanged(() => {
  if(!isSettingsReady() || !isEnabled('fastBarrage')) {
    removeInjected()
    return
  }
  void rebuild()
})

interface IComposeBar {
  textarea: HTMLInputElement;
  submit: HTMLElement;
}

const injectButtons = (container: HTMLElement, words: string[]): boolean => {
  const ctx = $H<IComposeBar>(container, {
    textarea: BiliSelectors.barrageInput,
    submit: BiliSelectors.barrageSendButton,
  });
  if(!ctx) {
    return false
  }

  const FastBarrageWords = append(container, () => create('div', [ROW_CLASS], {
    style: {
      'display': 'flex',
      'flex-wrap': 'wrap',
      'align-items': 'center',
      'gap': '12px',
      'padding': '12px',
      'background': '#ffffff',
    }
  }))

  append(FastBarrageWords, () => createConfigButton())

  for(const word of words) {
    const button = append(FastBarrageWords, () => createButton(word))
    on(button, 'click', () => {
      ctx.textarea.value = word + ctx.textarea.value;
      ctx.textarea.dispatchEvent(new Event('input'));
      setTimeout(() => {
        ctx.submit.click();
      }, 200);
    })
  }

  return true
}

const createButton = (text: string): HTMLElement => {
  const button = create('button', [
    'bui-button-blue'
  ], {
    style: {
      ...ButtonStyle,
      'background': 'var(--bpx-fn-color,#00a1d6)',
    }
  });

  append(button, () => {
    const inner = create('span', ['woo-button-content'], { html: text })
    return inner;
  });

  return button;
}

const createConfigButton = () => {
  const button = create('button', [], {
    style: {
    ...ButtonStyle,
    'background': 'var(--brand_pink, #FF6699)',
  }})

  append(button, () => {
    const inner = create('span', ['woo-button-content'], { html: '自定义/Customize' })
    return inner;
  });

  on(button, 'click', async () => {
    const defaultValue = await readWords()
    const words = window.prompt('输入多个短语，以 ; 分隔\nEnter multiple phrases, separated by ";"', defaultValue)
    if(words && words.trim() !== '') {
      // 保存后由 settings 广播触发重建，不需要刷新页面
      await writeWords(words)
    }
  })

  return button
}
