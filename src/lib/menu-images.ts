import { getMenuPhotoUrlsFn } from "@/lib/canteen.functions";
import { isMenuPhotoPath } from "@/lib/canteen-security";
import type { MenuItem } from "@/lib/canteen";

export async function resolveMenuItemImages(items: MenuItem[]): Promise<MenuItem[]> {
  const paths = [
    ...new Set(
      items
        .map((item) => item.image_url)
        .filter((value): value is string => typeof value === "string" && isMenuPhotoPath(value)),
    ),
  ];

  if (paths.length === 0) return items;

  const data = (await Promise.all(Array.from({ length: Math.ceil(paths.length / 100) }, (_, index) =>
    getMenuPhotoUrlsFn({ data: { paths: paths.slice(index * 100, (index + 1) * 100) } })
      .catch(() => [])))).flat();

  const signedUrls = new Map<string, string>();
  for (const entry of data) {
    if (entry.path && entry.signedUrl) signedUrls.set(entry.path, entry.signedUrl);
  }

  return items.map((item) => {
    if (!item.image_url || /^https?:\/\//i.test(item.image_url)) return item;
    return { ...item, image_url: signedUrls.get(item.image_url) ?? null };
  });
}
