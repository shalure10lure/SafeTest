import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const raiz = new URL('../', import.meta.url);
const origen = fileURLToPath(new URL('node_modules/monaco-editor/min/vs/', raiz));
const destino = fileURLToPath(new URL('public/monaco/vs/', raiz));
if (!existsSync(fileURLToPath(new URL('node_modules/monaco-editor/min/vs/loader.js', raiz)))) {
    throw new Error('Instala monaco-editor@0.52.2 antes de preparar los archivos.');
}
mkdirSync(fileURLToPath(new URL('public/monaco/', raiz)), { recursive: true });
rmSync(destino, { recursive: true, force: true });
cpSync(origen, destino, { recursive: true });
console.log('Monaco preparado en public/monaco/vs.');
