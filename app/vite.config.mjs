import { dirname, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { files, loadMarketData } from './build-tools/market-data.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const watched = Object.values(files).map((file) => resolve(root, file));
const moduleId = 'virtual:peakplan-data';
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    {
      name: 'peakplan-market-exports',
      resolveId(id) {
        if (id === moduleId) return '\0' + id;
      },
      load(id) {
        if (id !== '\0' + moduleId) return;
        const data = loadMarketData(root);
        if (
          mode === 'release' &&
          (!data.final ||
            !data.accuracy ||
            !data.backtests ||
            Object.values(data.history).some((months) => months.length === 0))
        ) {
          throw new Error(
            'A Pages release requires monthly history, final forecasts, accuracy and backtest predictions.',
          );
        }
        return 'export default ' + JSON.stringify(data);
      },
      configureServer(server) {
        // A notebook run can create or replace several CSVs in these directories.
        server.watcher.add([...new Set(watched.map((file) => dirname(file)))]);
        server.watcher.on('all', (event, file) => {
          if (['add', 'change', 'unlink'].includes(event) && watched.includes(resolve(file))) {
            server.moduleGraph.invalidateAll();
            server.ws.send({ type: 'full-reload' });
          }
        });
      },
      transformIndexHtml() {
        const packages = [
          'react',
          'react-dom',
          'scheduler',
          'lucide-react',
          '@fontsource-variable/dm-sans',
          '@fontsource/instrument-serif',
        ];
        const notices = Object.fromEntries(
          packages.map((name) => {
            const license = new URL('./node_modules/' + name + '/LICENSE', import.meta.url);
            return [name, readFileSync(license, 'utf8')];
          }),
        );
        notices['Header photograph'] =
          'Carol M. Highsmith, Night aerial view, Las Vegas, Nevada (2009), Library of Congress. https://www.loc.gov/item/2010630632/';
        return [
          {
            tag: 'script',
            attrs: { type: 'application/json', id: 'third-party-notices' },
            children: JSON.stringify(notices).replaceAll('<', '\\u003c'),
            injectTo: 'head',
          },
        ];
      },
    },
    viteSingleFile(),
  ],
}));
