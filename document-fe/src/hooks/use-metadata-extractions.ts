import { useQuery } from "@tanstack/react-query";

import { http } from "@/lib/api/http";
import type { MetadataExtractionList } from "@/lib/api/schemas/requests";

export type MetadataExtractionFilter = "all" | "low_confidence" | "failed";

export type MetadataExtractionsQuery = {
  page: number;
  per_page: number;
  filter: MetadataExtractionFilter;
  max_confidence?: number;
};

export const metadataExtractionsKeys = {
  all: ["metadata-extractions"] as const,
  list: (q: MetadataExtractionsQuery) =>
    [...metadataExtractionsKeys.all, q] as const,
};

export function useMetadataExtractions(query: MetadataExtractionsQuery) {
  return useQuery({
    queryKey: metadataExtractionsKeys.list(query),
    queryFn: async () => {
      const params = new URLSearchParams();
      params.set("page", String(query.page));
      params.set("per_page", String(query.per_page));
      params.set("filter", query.filter);
      if (query.max_confidence !== undefined) {
        params.set("max_confidence", String(query.max_confidence));
      }
      return http<MetadataExtractionList>(
        `/api/document-metadata/extractions?${params.toString()}`,
      );
    },
  });
}
