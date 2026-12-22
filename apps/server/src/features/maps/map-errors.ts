import { HttpException, HttpStatus } from "@nestjs/common";
import type { MapErrorCode } from "@epiquest/schemas";

const ERRORS: Record<MapErrorCode, { status: HttpStatus; message: string }> = {
  MAP_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: "This map does not exist." },
  TOO_MANY_MAPS: {
    status: HttpStatus.CONFLICT,
    message: "This campaign already has as many maps as it can keep: delete one first.",
  },
  WALL_OUTSIDE_MAP: {
    status: HttpStatus.BAD_REQUEST,
    message: "A wall or a door is outside the map or on its outer edge.",
  },
  MAP_IMAGE_NOT_FOUND: { status: HttpStatus.NOT_FOUND, message: "This image does not exist." },
  MAP_IMAGE_IN_USE: {
    status: HttpStatus.CONFLICT,
    message: "A map, the game table or one of its save points still uses this picture.",
  },
  TOO_MANY_MAP_IMAGES: {
    status: HttpStatus.CONFLICT,
    message: "This campaign already has as many images as it can keep: delete one first.",
  },
  MAP_IMAGE_TOO_LARGE: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    message: "The file is larger than 10 MB.",
  },
  MAP_IMAGE_DIMENSIONS_TOO_LARGE: {
    status: HttpStatus.BAD_REQUEST,
    message: "The image is wider or taller than 8,192 pixels.",
  },
  UNSUPPORTED_MAP_IMAGE: {
    status: HttpStatus.UNSUPPORTED_MEDIA_TYPE,
    message: "The file is not a PNG, JPEG or WebP image.",
  },
};

/** An error of the map routes, in the uniform `{ code, message }` body (CODE-16, CODE-17). */
export class MapException extends HttpException {
  constructor(readonly code: MapErrorCode) {
    super({ code, message: ERRORS[code].message }, ERRORS[code].status);
  }
}
