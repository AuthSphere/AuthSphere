import mongoose from "mongoose";
import { getWorkerDbConnection } from "../utils/workerContext.js";

const modelSchemas = new Map();

/**
 * Registers all application schemas onto an isolated request connection with
 * autoIndex disabled so cross-model `.populate()` works without redundant index calls.
 */
export function ensureConnectionModels(conn) {
  for (const [name, schema] of modelSchemas.entries()) {
    if (!conn.models[name]) {
      conn.model(name, schema);
    }
  }
}

/**
 * Wraps a Mongoose model in a Proxy that resolves to the current request's
 * isolated Mongoose Connection on Cloudflare Workers while keeping Node/Docker
 * global Mongoose behavior and unit-test static property stubs intact.
 */
export function createScopedModel(name, schema) {
  modelSchemas.set(name, schema);
  const defaultModel = mongoose.models[name] || mongoose.model(name, schema);
  const originalValues = new Map();
  const overriddenProps = new Set();

  const rememberOriginal = (target, prop) => {
    if (!originalValues.has(prop)) {
      originalValues.set(prop, {
        hasOwn: Object.prototype.hasOwnProperty.call(target, prop),
        value: Reflect.get(target, prop, target),
      });
    }
  };

  const getScopedModel = () => {
    const conn = getWorkerDbConnection();
    if (!conn) return null;
    ensureConnectionModels(conn);
    return conn.models[name] || conn.model(name, schema);
  };

  return new Proxy(defaultModel, {
    get(target, prop, receiver) {
      const ownDesc = Object.getOwnPropertyDescriptor(target, prop);
      if (ownDesc && !ownDesc.configurable && !ownDesc.writable) {
        return ownDesc.value;
      }
      if (overriddenProps.has(prop)) {
        return Reflect.get(target, prop, target);
      }
      const scoped = getScopedModel();
      if (scoped) {
        const val = Reflect.get(scoped, prop, scoped);
        return typeof val === "function" && prop !== "constructor"
          ? val.bind(scoped)
          : val;
      }
      return Reflect.get(target, prop, receiver);
    },
    set(target, prop, value) {
      rememberOriginal(target, prop);
      const orig = originalValues.get(prop);
      if (orig && value === orig.value) {
        overriddenProps.delete(prop);
        if (!orig.hasOwn) {
          return Reflect.deleteProperty(target, prop);
        }
      } else {
        overriddenProps.add(prop);
      }
      return Reflect.set(target, prop, value, target);
    },
    defineProperty(target, prop, descriptor) {
      rememberOriginal(target, prop);
      const ok = Reflect.defineProperty(target, prop, descriptor);
      if (ok) {
        const orig = originalValues.get(prop);
        if (orig && "value" in descriptor && descriptor.value === orig.value) {
          overriddenProps.delete(prop);
        } else {
          overriddenProps.add(prop);
        }
      }
      return ok;
    },
    deleteProperty(target, prop) {
      rememberOriginal(target, prop);
      const ok = Reflect.deleteProperty(target, prop);
      if (ok) overriddenProps.add(prop);
      return ok;
    },
    construct(target, args, newTarget) {
      const scoped = getScopedModel();
      if (scoped) {
        return Reflect.construct(scoped, args);
      }
      return Reflect.construct(target, args, newTarget);
    },
  });
}
