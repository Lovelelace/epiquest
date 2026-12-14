import { Module } from "@nestjs/common";
import { SrdController } from "./srd.controller.js";
import { SrdService, srdDatabaseProvider } from "./srd.service.js";

/** Browsing of the SRD data imported into the database. */
@Module({
  controllers: [SrdController],
  providers: [SrdService, srdDatabaseProvider],
  exports: [SrdService],
})
export class SrdModule {}
