/** Comando `npm run e2e:massa`: prepara a massa antes do E2E. */
import { prepararMassa } from './massa.ts';

try {
  for (const { email, situacao } of await prepararMassa()) {
    console.log(`Massa E2E: ${email} ${situacao}`);
  }
} catch (erro) {
  console.error(`Massa E2E não preparada. ${(erro as Error).message}`);
  process.exitCode = 1;
}
