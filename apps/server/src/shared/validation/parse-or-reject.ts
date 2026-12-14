import { BadRequestException } from "@nestjs/common";
import { z } from "zod";

/**
 * Validates external input against its contract; invalid data is rejected with the details
 * in the uniform `{ code, message, details }` format (DATA-05, DATA-06, CODE-17).
 */
export function parseOrReject<T extends z.ZodType>(
  schema: T,
  value: unknown,
  message = "Invalid data.",
): z.infer<T> {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw new BadRequestException({
      code: "INVALID_INPUT",
      message,
      details: z.flattenError(result.error).fieldErrors,
    });
  }
  return result.data;
}
