import { ParseUUIDPipe } from '@nestjs/common';

/** Route ids are v4 UUIDs; anything else is a 400 before it reaches the database. */
export const uuid = new ParseUUIDPipe({ version: '4' });
