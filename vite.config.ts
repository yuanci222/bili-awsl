import { defineConfig } from 'vite';
import monkey from 'vite-plugin-monkey';

export default defineConfig({
  build: {
    minify: 'esbuild',
  },
  plugins: [
    monkey({
      entry: 'src/main.ts',
      userscript: {
        author: 'yuanci222',
        match: ['https://*.bilibili.com/*'],
        icon: undefined,
        // 显式声明脚本用到的所有 GM API：打包后 `GM.getValue` 会被改写成别名，
        // 插件的 autoGrant 扫描不到，必须在这里列出，否则线上脚本拿不到对应 API。
        grant: [
          'GM.getValue',
          'GM.setValue',
          'GM_registerMenuCommand',
          'GM_unregisterMenuCommand',
          'GM_addValueChangeListener',
        ],
      },
    }),
  ],
});
