// Ejecutar desde backend/safetest-api después de npm run build.
// No inicia el servidor HTTP ni se conecta a PostgreSQL.
import { existsSync } from 'node:fs';
import { ConfigService } from '@nestjs/config';

try {
  const candidatos = [
    new URL('../dist/src/programacion/judge0.service.js', import.meta.url),
    new URL('../dist/programacion/judge0.service.js', import.meta.url),
  ];
  const archivo = candidatos.find((ruta) => existsSync(ruta));
  if (!archivo) throw new Error('No se encontró el servicio compilado. Ejecuta npm run build.');
  const modulo = await import(archivo.href);
  const Judge0Service = modulo.Judge0Service ?? modulo.default?.Judge0Service;
  const judge0 = new Judge0Service(new ConfigService());
  const lenguajes = await judge0.listarLenguajes();
  console.table(lenguajes);

  const argumento = process.argv[2];
  if (!argumento) {
    console.log('Catálogo consultado. Ejecuta otra vez con el ID de Python 3 o C++ para probar el motor.');
  } else {
    const lenguaje = lenguajes.find((l) => l.id === Number(argumento));
    if (!lenguaje) throw new Error('ID no disponible en el catálogo permitido.');
    const codigo = /^Python/i.test(lenguaje.name)
      ? 'a = int(input())\nb = int(input())\nprint(a + b)\n'
      : '#include <iostream>\nint main() { int a, b; std::cin >> a >> b; std::cout << a + b << "\\n"; }\n';
    const token = await judge0.crearEjecucion(lenguaje.id, codigo, '5\n3\n');
    const resultado = await judge0.esperarResultado(token);
    console.log('Resultado:', resultado);
    if (resultado.estado_id !== 3 || resultado.salida.trim() !== '8') {
      throw new Error('La prueba no devolvió la salida esperada: 8.');
    }
    console.log('OK: ejecución real verificada.');
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Error desconocido.');
  process.exitCode = 1;
}
