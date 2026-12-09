import { revalidateTag } from "next/cache";

export function revalidateOrg(orgId: string) {
  revalidateTag(`org:${orgId}`, { expire: 0 });
}
