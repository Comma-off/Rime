// npm run build: writes the .min files and puts the version number on the demo's file addresses
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { build } from 'esbuild';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
for (const page of ['index.html', ...readdirSync('examples').map((f) => 'examples/' + f)]) {
  const html = readFileSync(page, 'utf8');
  writeFileSync(page, html.replace(/(rime\.(?:css|js))\?v=[\d.]+/g, (_, file) => `${file}?v=${version}`));
}
for (const type of ['js', 'css']) {
  await build({ entryPoints: ['rime.' + type], outfile: `rime.min.${type}`, minify: true, legalComments: 'inline', logLevel: 'info' });
}
