"use server";
import { updateTag } from "next/cache";
import { CACHE_TAGS } from "@/lib/cacheTags";
import {
  recordConfigChange,
  runConfigChange,
  type ConfigActionResult,
} from "@/lib/configAdminAccess";

// The Audit log tab's "Refresh cached data": expires every cached loader's
// tag at once, for after the tables were edited outside Settings (a
// migration or a manual fix) - a save on Settings already refreshes its own
// tag. Harmless to repeat: the next read just reloads from the database.
// Recorded in config_changes like any other Settings action.
export async function refreshCachedData(): Promise<ConfigActionResult> {
  const result = await runConfigChange(null, async (client, actor) => {
    await recordConfigChange(client, actor, {
      table: "cache_tags",
      key: "all",
      action: "update",
      summary: "Refreshed the cached settings data",
      after: { tags: CACHE_TAGS.map(({ tag }) => tag) },
    });
    return "Cached data refreshed - the forms load the latest settings now";
  });
  if (result.ok) {
    for (const { tag } of CACHE_TAGS) updateTag(tag);
  }
  return result;
}
