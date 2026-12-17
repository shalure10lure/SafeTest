import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Judge0Service } from './judge0.service';
import { OnlineCompilerService } from './onlinecompiler.service';
import { CuotaCodigoService } from './cuota-codigo.service';
import { EjercicioCodigo } from './entity/ejercicio-codigo.entity';
import { CasoPruebaCodigo } from './entity/caso-prueba-codigo.entity';
import { EntregaCodigo } from './entity/entrega-codigo.entity';

@Module({
  imports: [ConfigModule, TypeOrmModule.forFeature([EjercicioCodigo, CasoPruebaCodigo, EntregaCodigo])],
  providers: [Judge0Service, OnlineCompilerService, CuotaCodigoService],
  exports: [Judge0Service, OnlineCompilerService],
})
export class ProgramacionModule {}
