import winston from "winston";
import chalk from "chalk";
import fs from "fs";
import path from "path";
import { conf } from "../configs/env.js";
import { isCloudflareWorkerRuntime } from "./workerContext.js";

const isCloudflareWorker = isCloudflareWorkerRuntime();

let logger;

if (isCloudflareWorker) {
  const writeLog = (level, msg, meta) => {
    const entry = JSON.stringify({
      level,
      message: msg,
      timestamp: new Date().toISOString(),
      ...(meta && typeof meta === "object" ? meta : {}),
    });
    if (level === "error") console.error(entry);
    else if (level === "warn") console.warn(entry);
    else console.log(entry);
  };
  logger = {
    info: (msg, meta) => writeLog("info", msg, meta),
    warn: (msg, meta) => writeLog("warn", msg, meta),
    error: (msg, meta) => writeLog("error", msg, meta),
    debug: (msg, meta) => writeLog("debug", msg, meta),
  };
} else {
  const isProduction = conf.isProduction;

  const baseFormat = winston.format.combine(
    winston.format.timestamp({ format: "YYYY-MM-DD HH:mm:ss" }),
    winston.format.json(),
  );

  const transports = [
    new winston.transports.Console({
      format: isProduction
        ? baseFormat
        : winston.format.combine(
            winston.format.timestamp({ format: "HH:mm:ss" }),
            winston.format.colorize(),
            winston.format.printf(({ level, message, timestamp, ...meta }) => {
              let metaStr = "";
              if (Object.keys(meta).length > 0) {
                metaStr = JSON.stringify(meta, null, 2);
              }
              if (typeof message === "string" && message.includes("HTTP/")) {
                return `${chalk.gray(timestamp)} ${message}`;
              }
              return `${chalk.gray(timestamp)} ${level}: ${message} ${
                metaStr ? "\n" + chalk.gray(metaStr) : ""
              }`;
            }),
          ),
    }),
  ];

  if (!isProduction) {
    const logDir = "logs";
    if (!fs.existsSync(logDir)) {
      try {
        fs.mkdirSync(logDir);
      } catch (err) {
        console.error("Failed to create logs directory:", err);
      }
    }

    transports.push(
      new winston.transports.File({
        filename: path.join(logDir, "error.log"),
        level: "error",
        handleExceptions: true,
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
      new winston.transports.File({
        filename: path.join(logDir, "combined.log"),
        maxsize: 5242880, // 5MB
        maxFiles: 5,
      }),
    );
  }

  logger = winston.createLogger({
    level: conf.logLevel,
    format: baseFormat,
    transports,
  });
}

export const stream = {
  write: (message) => {
    logger.info(message.trim());
  },
};

export default logger;
