import { cache } from "react";
import { notFound } from "next/navigation";
import { HttpError } from "@/lib/http";
import { reportScope } from "./service";
/** One report lookup per server render: the report layout and page share it. */
export const mobileSession = cache(async (token: string) => {
  try {
    return await reportScope(token);
  } catch (error) {
    if (error instanceof HttpError && error.status === 401) notFound();
    throw error;
  }
});
