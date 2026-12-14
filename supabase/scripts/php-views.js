// The standalone static preview and DOM tests use the same PHP views as the
// hosted website. Only public markup is emitted here, without a user or API.
import {execFileSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

export function phpViews() {
  const xampp = 'C:/xampp/php/php.exe';
  const php = process.env.PHP_BINARY || (process.platform === 'win32' && existsSync(xampp) ? xampp : 'php');
  const file = fileURLToPath(new URL('../../app/Views/cloud/modules.php', import.meta.url));
  return execFileSync(php, [file], {encoding:'utf8'});
}
