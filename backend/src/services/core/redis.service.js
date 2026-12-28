import logger from "../../utils/logger.js";
import { getWorkerEnv } from "../../utils/workerContext.js";

class InMemoryRedis {
  constructor() {
    this.store = new Map();
    this.status = "ready";
  }

  async get(key) {
    const item = this.store.get(key);
    if (!item) return null;
    if (item.expiry && Date.now() > item.expiry) {
      this.store.delete(key);
      return null;
    }
    return item.value;
  }

  async set(key, value, ...args) {
    let expiry = null;
    let nx = false;

    for (let i = 0; i < args.length; i++) {
      if (args[i] === "EX") {
        expiry = Date.now() + args[i + 1] * 1000;
        i++;
      } else if (args[i] === "NX") {
        nx = true;
      }
    }

    if (nx && this.store.has(key)) {
      const item = this.store.get(key);
      if (!item.expiry || Date.now() < item.expiry) {
        return null;
      }
    }

    this.store.set(key, { value, expiry });
    return "OK";
  }

  async del(key) {
    if (Array.isArray(key)) {
      key.forEach((k) => this.store.delete(k));
    } else {
      this.store.delete(key);
    }
    return 1;
  }

  async keys(pattern) {
    if (!pattern) return [];
    const regex = new RegExp("^" + pattern.replace(/\*/g, ".*") + "$");
    const keys = [];
    for (const key of this.store.keys()) {
      if (regex.test(key)) keys.push(key);
    }
    return keys;
  }
}

class RedisService {
  constructor() {
    this.client = new InMemoryRedis();
  }

  getKvNamespace() {
    const env = getWorkerEnv();
    return env?.CACHE_KV || env?.KV || null;
  }

  /**
   * Get cached data or fetch fresh data and cache it
   * Uses Cloudflare KV when bound, with in-memory fallback.
   */
  async getOrSetCache(key, fetchCallback, ttl = 60) {
    try {
      const kv = this.getKvNamespace();
      if (kv && typeof kv.get === "function") {
        const cachedData = await kv.get(key);
        if (cachedData) {
          return JSON.parse(cachedData);
        }
        const freshData = await fetchCallback();
        if (freshData !== undefined && freshData !== null) {
          await kv.put(key, JSON.stringify(freshData), {
            expirationTtl: Math.max(60, ttl),
          });
        }
        return freshData;
      }

      const cachedData = await this.client.get(key);
      if (cachedData) {
        return JSON.parse(cachedData);
      }

      const freshData = await fetchCallback();
      if (freshData !== undefined && freshData !== null) {
        await this.client.set(key, JSON.stringify(freshData), "EX", ttl);
      }
      return freshData;
    } catch (error) {
      logger.error(`Cache Error for key ${key}:`, { error: error.message });
      return await fetchCallback();
    }
  }

  async clearCache(key) {
    const kv = this.getKvNamespace();
    if (kv && typeof kv.delete === "function") {
      await kv.delete(key);
    }
    if (this.client) {
      await this.client.del(key);
    }
  }

  async clearPattern(pattern) {
    if (this.client) {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) {
        await this.client.del(keys);
      }
    }
  }
}

export default new RedisService();
