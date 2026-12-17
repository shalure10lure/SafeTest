import { Body, Controller, HttpCode, Param, ParseIntPipe, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { EstudianteGuard } from '../auth/guards/estudiante.guard';
import { RendicionService } from '../rendicion/rendicion.service';
import { OnlineCompilerService } from '../programacion/onlinecompiler.service';

@Controller('examenes')
@UseGuards(JwtAuthGuard, EstudianteGuard)
export class CodigoEstudianteController {
  constructor(private readonly rendicion: RendicionService, private readonly motor: OnlineCompilerService) {}

  @Post(':id/estudiante/rendicion/codigo/:preguntaId/:letra/ejecutar')
  @HttpCode(200)
  async ejecutar(
    @Param('id', ParseIntPipe) id: number,
    @Param('preguntaId', ParseIntPipe) preguntaId: number,
    @Param('letra') letra: string,
    @Body() valor: unknown,
    @Req() request: { user: { id: number } },
  ) {
    const estudiante = request.user.id;
    // El método existente verifica asignación, tipo, tiempo y bloqueo bajo transacción.
    const ejercicio = await this.rendicion.obtenerBorradorCodigo(id, estudiante, preguntaId, letra);
    // La transacción ya terminó: no mantener locks mientras esperamos al proveedor.
    const resultado = await this.motor.probarEstudiante(estudiante, ejercicio.lenguajes_permitidos, valor);
    // No devolver la consola si terminó el examen o fue bloqueado durante la ejecución.
    await this.rendicion.obtenerBorradorCodigo(id, estudiante, preguntaId, letra);
    return resultado;
  }
}
