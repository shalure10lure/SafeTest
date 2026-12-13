import { Module } from '@nestjs/common';

import { AuthModule } from '../auth/auth.module';
import { MonitoreoGateway } from './monitoreo.gateway';

@Module({
  imports: [AuthModule],
  providers: [MonitoreoGateway],
  exports: [MonitoreoGateway],
})
export class MonitoreoModule {}