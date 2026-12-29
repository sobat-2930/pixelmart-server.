import type { Document, UpdateFilter } from "mongodb";

// The driver's strict update typings reject array operators on untyped collections.
export const updateDoc = (doc: Document): UpdateFilter<Document> => doc as UpdateFilter<Document>;