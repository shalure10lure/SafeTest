import { publicacionCodigoHabilitada } from './publicacion-codigo';
const env = {
  NODE_ENV: 'development', PROGRAMACION_PUBLICACION_LOCAL: 'true',
  PROGRAMACION_EXAMEN_PILOTO_ID: '17', PROGRAMACION_PRUEBAS_ESTUDIANTE: 'true',
  PROGRAMACION_CORRECCION_AUTOMATICA: 'true', ONLINECOMPILER_API_KEY: 'clave-simulada',
};
describe('Publicación local de programación', () => {
  it('habilita solo el examen piloto explícito', () => {
    expect(publicacionCodigoHabilitada(17, env)).toBe(true);
    expect(publicacionCodigoHabilitada(18, env)).toBe(false);
    expect(publicacionCodigoHabilitada(0, { ...env, PROGRAMACION_EXAMEN_PILOTO_ID: '0' })).toBe(false);
  });
  it.each(['NODE_ENV', 'PROGRAMACION_PUBLICACION_LOCAL', 'PROGRAMACION_EXAMEN_PILOTO_ID', 'PROGRAMACION_PRUEBAS_ESTUDIANTE', 'PROGRAMACION_CORRECCION_AUTOMATICA', 'ONLINECOMPILER_API_KEY'])('rechaza si falta %s', campo => {
    expect(publicacionCodigoHabilitada(17, { ...env, [campo]: undefined })).toBe(false);
  });
  it('rechaza producción aunque se configuren todas las banderas del piloto', () => {
    expect(publicacionCodigoHabilitada(17, { ...env, NODE_ENV: 'production' })).toBe(false);
  });
  it('acepta la clave anterior como alternativa, no acepta espacios', () => {
    expect(publicacionCodigoHabilitada(17, { ...env, ONLINECOMPILER_API_KEY: ' ', JUDGE0_API_KEY: 'clave-simulada' })).toBe(true);
    expect(publicacionCodigoHabilitada(17, { ...env, ONLINECOMPILER_API_KEY: ' ' })).toBe(false);
  });
});

describe('Publicación general de programación', () => {
  const general = { ...env, PROGRAMACION_PUBLICACION_GENERAL: 'true', PROGRAMACION_PUBLICACION_LOCAL: 'false', PROGRAMACION_EXAMEN_PILOTO_ID: undefined };
  it('permite cualquier ID válido en desarrollo con autorización general', () => {
    expect(publicacionCodigoHabilitada(18, general)).toBe(true);
    expect(publicacionCodigoHabilitada(-1, general)).toBe(false);
  });
  it('en producción exige autorización del proveedor y bandera general', () => {
    const produccion = { ...general, NODE_ENV: 'production' };
    expect(publicacionCodigoHabilitada(18, produccion)).toBe(false);
    expect(publicacionCodigoHabilitada(18, { ...produccion, PROGRAMACION_PROVEEDOR_AUTORIZADO: 'true' })).toBe(true);
    expect(publicacionCodigoHabilitada(18, { ...produccion, PROGRAMACION_PROVEEDOR_AUTORIZADO: 'true', PROGRAMACION_PUBLICACION_GENERAL: 'false' })).toBe(false);
  });
  it('rechaza un entorno desconocido y servicios deshabilitados', () => {
    expect(publicacionCodigoHabilitada(18, { ...general, NODE_ENV: 'test' })).toBe(false);
    expect(publicacionCodigoHabilitada(18, { ...general, PROGRAMACION_CORRECCION_AUTOMATICA: 'false' })).toBe(false);
  });
});
