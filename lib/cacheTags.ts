// Every cache tag the app's cached loaders use (unstable_cache), with what
// each holds. Client-safe: the Settings Audit log tab lists them beside its
// "Refresh cached data" button (serverActions/CacheRefreshAdmin.ts). Add a
// new cached loader's tag here.
export const CACHE_TAGS = [
  { tag: "GetBaseDepartments", label: "Departments and their flags" },
  { tag: "GetHodArray", label: "HOD approvers" },
  {
    tag: "GetCasualConfig",
    label: "Casual areas, sections/locations, categories and rates",
  },
  { tag: "GetTravelTiers", label: "Travel tier thresholds" },
  { tag: "GetItRequirementItems", label: "IT requirement items" },
  { tag: "GetJobGrades", label: "Job grades" },
] as const;
