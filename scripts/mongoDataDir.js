import { fileURLToPath } from "node:url";

/**
 * Filesystem path of the repository's .mongo-data/ directory, given a module URL inside scripts/.
 * MONGO_DATA_DIR overrides it, for running a second copy beside the usual one.
 */
export function mongoDataDir(moduleUrl) {
  if (process.env.MONGO_DATA_DIR) return process.env.MONGO_DATA_DIR;
  return fileURLToPath(new URL("../.mongo-data/", moduleUrl));
}
