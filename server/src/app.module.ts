import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseOptions } from './database.js';

@Module({
  imports: [TypeOrmModule.forRoot(databaseOptions)],
})
export class AppModule {}
