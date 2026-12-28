import logger from "./logger.js";
import { conf } from "../configs/env.js";

export function logStartup(port) {
  logger.info("Server started successfully", {
    mode: conf.nodeEnv,
    port: port,
  });
}
