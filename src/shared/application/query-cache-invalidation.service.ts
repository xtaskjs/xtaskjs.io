import { CacheService, getCacheServiceToken } from "@xtaskjs/cache";
import { Service, getCurrentContainer } from "@xtaskjs/core";
import { AdminUsersQueryCacheModel, NewsQueryCacheModel } from "../infrastructure/cache/site-query-cache.models";

@Service()
export class QueryCacheInvalidationService {
  private resolveCache(): CacheService | null {
    const container = getCurrentContainer();

    if (!container) {
      return null;
    }

    try {
      return container.getByName<CacheService>(getCacheServiceToken());
    } catch {
      return null;
    }
  }

  async clearNewsQueries(): Promise<void> {
    const cache = this.resolveCache();
    if (!cache) {
      return;
    }

    // Delete each key through CacheService: the installed Redis adapter's batch
    // clear can leave entries behind when several news queries are cached.
    const keys = await cache.keys(NewsQueryCacheModel);
    await Promise.all(keys.map((key) => cache.delete(NewsQueryCacheModel, key)));
  }

  async clearUserQueries(): Promise<void> {
    const cache = this.resolveCache();
    if (!cache) {
      return;
    }

    await cache.clear(AdminUsersQueryCacheModel);
  }
}