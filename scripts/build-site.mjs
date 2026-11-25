import { copyFileSync, mkdirSync } from 'node:fs';

const output = new URL('../dist/', import.meta.url);
mkdirSync(output, { recursive: true });

for (const name of ['index.html', 'style.css', 'model.js', 'app.js']) {
  const source = new URL(`../simulator/${name}`, import.meta.url);
  copyFileSync(source, new URL(name, output));
}
