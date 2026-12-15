"use client";
import { useObjectUrl } from "./useObjectUrl";
export function Img({ blob, className, alt = "" }: { blob?: Blob; className?: string; alt?: string }) {
  const u = useObjectUrl(blob);
  return u ? <img src={u} className={className} alt={alt} /> : <div className={className} />;
}
