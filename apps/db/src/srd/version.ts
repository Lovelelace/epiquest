/**
 * Pinned SRD version that is imported (DATA-15). The files in `data/` are copied as is from this
 * commit of the 5e-bits/5e-database repository (MIT code, SRD 5.1 content under CC BY 4.0).
 * Changing version: copy the files from the new tag and update these values.
 */
export const SRD_SOURCE = {
  srdVersion: "5.1",
  sourceRepository: "https://github.com/5e-bits/5e-database",
  sourceRef: "v5.12.0",
  sourceCommit: "360f6771d1fd9bcd552b27dd7b119b4a6778e733",
} as const;
