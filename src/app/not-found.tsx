"use client";

import { useEffect } from "react";

import { Notice } from "@/components/notice";
import { basePath } from "@/lib/base-path";

/** Bookmarks of the former pages, such as /calendar, lead to the app. */
export default function NotFound() {
  useEffect(() => { window.location.replace(`${basePath}/`); }, []);
  return <Notice title="Meine Abos" busy />;
}
