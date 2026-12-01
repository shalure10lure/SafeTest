'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

import { paralelosService } from '../services/paralelos.service';
import { materiasService } from '@/features/materias/services/materias.service';
import { periodosService } from '@/features/periodos/services/periodos.service';

import type { Paralelo } from '../types';
import type { Materia } from '@/features/materias/types';
import type { Periodo } from '@/features/periodos/types';

interface Props {
  id?: number;
}

export default function ParaleloForm({ id }: Props) {
  const router = useRouter();

  const [nombre, setNombre] = useState('');
  const [materiaId, setMateriaId] = useState('');
  const [semestreId, setSemestreId] = useState('');

  const [materias, setMaterias] = useState<Materia[]>([]);
  const [periodos, setPeriodos] = useState<Periodo[]>([]);

  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function cargarDatos() {
      try {
        setCargando(true);
        setError('');

        const [listaMaterias, listaPeriodos] = await Promise.all([
          materiasService.getAll(),
          periodosService.getAll(),
        ]);

        setMaterias(listaMaterias);
        setPeriodos(listaPeriodos);

        if (id !== undefined) {
          const paralelo: Paralelo =
            await paralelosService.getById(id);

          setNombre(paralelo.nombre_paralelo);
          setMateriaId(String(paralelo.materia_id));
          setSemestreId(String(paralelo.semestre_id));
        }
      } catch {
        setError(
          'No se pudieron cargar los datos. Verifica tu sesión y la conexión con el servidor.',
        );
      } finally {
        setCargando(false);
      }
    }

    void cargarDatos();
  }, [id]);

  async function manejarEnvio(
    evento: React.FormEvent<HTMLFormElement>,
  ) {
    evento.preventDefault();
    setError('');

    if (!nombre.trim() || !materiaId || !semestreId) {
      setError('Completa todos los campos.');
      return;
    }

    try {
      setGuardando(true);

      const datos = {
        nombre_paralelo: nombre.trim(),
        materia_id: Number(materiaId),
        semestre_id: Number(semestreId),
      };

      if (id !== undefined) {
        await paralelosService.update(id, datos);
      } else {
        await paralelosService.create(datos);
      }

      router.push('/docente/paralelos');
      router.refresh();
    } catch {
      setError(
        'No se pudo guardar el paralelo. Revisa los datos e inténtalo nuevamente.',
      );
    } finally {
      setGuardando(false);
    }
  }

  if (cargando) {
    return (
      <p className="p-6 text-sm text-muted-foreground">
        Cargando formulario...
      </p>
    );
  }

  return (
    <form
      onSubmit={manejarEnvio}
      className="w-full min-w-0 max-w-2xl space-y-5 rounded-xl border border-border bg-card p-4 shadow-sm sm:p-6"
    >
      <div>
        <label
          htmlFor="nombre"
          className="mb-2 block text-sm font-medium text-foreground"
        >
          Nombre del paralelo
        </label>

        <input
          id="nombre"
          type="text"
          maxLength={100}
          required
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          placeholder="Ej. Paralelo A"
          className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-card px-4 py-3 text-foreground outline-none focus:border-ring focus:ring-2 focus:ring-ring/20"
        />
      </div>

      <div>
        <label
          htmlFor="materia"
          className="mb-2 block text-sm font-medium text-foreground"
        >
          Materia
        </label>

        <select
          id="materia"
          required
          value={materiaId}
          onChange={(e) => setMateriaId(e.target.value)}
          className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-card px-4 py-3 text-foreground outline-none focus:border-ring"
        >
          <option value="">Selecciona una materia</option>

          {materias.map((materia) => (
            <option
              key={materia.materia_id}
              value={materia.materia_id}
            >
              {materia.nombre}
            </option>
          ))}
        </select>

        {materias.length === 0 && (
          <p className="mt-2 text-xs text-warning">
            Primero debes registrar una materia.
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="periodo"
          className="mb-2 block text-sm font-medium text-foreground"
        >
          Periodo académico
        </label>

        <select
          id="periodo"
          required
          value={semestreId}
          onChange={(e) => setSemestreId(e.target.value)}
          className="min-h-11 w-full min-w-0 rounded-lg border border-input bg-card px-4 py-3 text-foreground outline-none focus:border-ring"
        >
          <option value="">Selecciona un periodo</option>

          {periodos.map((periodo) => (
            <option
              key={periodo.semestre_id}
              value={periodo.semestre_id}
            >
              {periodo.gestion}
            </option>
          ))}
        </select>

        {periodos.length === 0 && (
          <p className="mt-2 text-xs text-warning">
            Primero debes registrar un periodo académico.
          </p>
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg bg-red-50 dark:bg-red-950/40 p-3 text-sm text-red-700 dark:text-red-300"
        >
          {error}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end border-t border-border pt-5">
        <button
          type="button"
          onClick={() => router.push('/docente/paralelos')}
          className="min-h-11 rounded-lg border border-input px-5 py-2.5 text-sm font-medium text-foreground hover:bg-muted"
        >
          Cancelar
        </button>

        <button
          type="submit"
          disabled={
            guardando ||
            materias.length === 0 ||
            periodos.length === 0
          }
          className="rounded-lg min-h-11 bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {guardando
            ? 'Guardando...'
            : id !== undefined
              ? 'Guardar cambios'
              : 'Crear paralelo'}
        </button>
      </div>
    </form>
  );
}

