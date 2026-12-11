// Ekspor & impor LinkVault sebagai file JSON.
//
// Impor bersifat MENAMBAH saja: link yang URL-nya sudah ada dilewati, kategori
// dicocokkan lewat nama, dan tidak ada data yang ditimpa atau dihapus.

import type { Category, LinkItem } from "./types";
import { uid } from "./storage";
import { faviconFor, isValidUrl, normalizeUrl } from "./utils";

export const BACKUP_APP = "linkvault";
export const BACKUP_VERSION = 1;

export interface BackupFile {
  app: typeof BACKUP_APP;
  version: number;
  exportedAt: string;
  categories: Category[];
  links: LinkItem[];
}

export function buildBackup(categories: Category[], links: LinkItem[]): BackupFile {
  return {
    app: BACKUP_APP,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    categories,
    links,
  };
}

export function downloadBackup(categories: Category[], links: LinkItem[]): void {
  const data = buildBackup(categories, links);
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `linkvault-backup-${data.exportedAt.slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ---- Parsing ---------------------------------------------------------------

/* eslint-disable @typescript-eslint/no-explicit-any */
const str = (v: any): string | undefined => (typeof v === "string" && v.trim() ? v : undefined);

export interface ParsedCategory {
  id?: string;
  name: string;
  color?: string;
  icon?: string;
}

export interface ParsedLink {
  url: string;
  title?: string;
  description?: string;
  categoryId?: string;
  categoryName?: string;
  tags: string[];
  isFavorite: boolean;
  isRead: boolean;
  clickCount: number;
  lastOpenedAt: string | null;
  createdAt?: string;
}

export interface ParsedBackup {
  categories: ParsedCategory[];
  links: ParsedLink[];
}

// Terima file ekspor LinkVault, atau array link polos. Melempar Error bila tidak valid.
export function parseBackup(text: string): ParsedBackup {
  let raw: any;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("File bukan JSON yang valid.");
  }

  const rawLinks: any[] | null = Array.isArray(raw) ? raw : Array.isArray(raw?.links) ? raw.links : null;
  if (!rawLinks) throw new Error("File tidak berisi daftar link LinkVault.");
  const rawCats: any[] = Array.isArray(raw?.categories) ? raw.categories : [];

  const categories: ParsedCategory[] = rawCats
    .filter((c) => str(c?.name))
    .map((c) => ({ id: str(c.id), name: String(c.name).trim(), color: str(c.color), icon: str(c.icon) }));

  const links: ParsedLink[] = rawLinks
    .filter((l) => str(l?.url))
    .map((l) => ({
      url: String(l.url).trim(),
      title: str(l.title),
      description: str(l.description),
      categoryId: str(l.categoryId),
      categoryName: str(l.categoryName) ?? str(l.category),
      tags: Array.isArray(l.tags) ? l.tags.filter((t: any) => typeof t === "string") : [],
      isFavorite: !!l.isFavorite,
      isRead: !!l.isRead,
      clickCount: Number.isFinite(l.clickCount) ? Math.max(0, Math.floor(l.clickCount)) : 0,
      lastOpenedAt: str(l.lastOpenedAt) ?? null,
      createdAt: str(l.createdAt),
    }));

  if (links.length === 0) throw new Error("Tidak ada link yang bisa diimpor di file ini.");
  return { categories, links };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

// ---- Rencana impor ----------------------------------------------------------

export interface ImportPlan {
  newCategories: Category[];
  newLinks: LinkItem[];
  skippedDuplicates: number;
  skippedInvalid: number;
}

// Sama dengan aturan duplikat di store (findDuplicate).
const urlKey = (url: string) => normalizeUrl(url).replace(/\/$/, "");

export function planImport(
  parsed: ParsedBackup,
  current: { vaultId: string; categories: Category[]; links: LinkItem[] },
): ImportPlan {
  const now = new Date().toISOString();
  const catByName = new Map(current.categories.map((c) => [c.name.trim().toLowerCase(), c]));
  const fallbackCatId =
    current.categories.find((c) => c.isDefault)?.id ?? current.categories[0]?.id ?? "";
  const parsedCatName = new Map(
    parsed.categories.filter((c) => c.id).map((c) => [c.id!, c.name]),
  );
  const parsedCatByName = new Map(parsed.categories.map((c) => [c.name.toLowerCase(), c]));

  const newCategories: Category[] = [];
  let nextOrder = current.categories.reduce((m, c) => Math.max(m, c.order + 1), 0);

  const resolveCategory = (name: string | undefined): string => {
    if (!name) return fallbackCatId;
    const key = name.trim().toLowerCase();
    const existing = catByName.get(key);
    if (existing) return existing.id;
    const src = parsedCatByName.get(key);
    const cat: Category = {
      id: uid(),
      vaultId: current.vaultId,
      name: name.trim(),
      color: src?.color ?? "#64748b",
      icon: src?.icon,
      order: nextOrder++,
      isDefault: false,
      createdAt: now,
    };
    newCategories.push(cat);
    catByName.set(key, cat);
    return cat.id;
  };

  const seen = new Set(current.links.map((l) => urlKey(l.url)));
  const newLinks: LinkItem[] = [];
  let skippedDuplicates = 0;
  let skippedInvalid = 0;

  for (const l of parsed.links) {
    if (!isValidUrl(normalizeUrl(l.url))) {
      skippedInvalid++;
      continue;
    }
    const key = urlKey(l.url);
    if (seen.has(key)) {
      skippedDuplicates++;
      continue;
    }
    seen.add(key);
    const url = normalizeUrl(l.url);
    const catName = (l.categoryId && parsedCatName.get(l.categoryId)) || l.categoryName;
    newLinks.push({
      id: uid(),
      vaultId: current.vaultId,
      url,
      title: l.title?.trim() || url,
      description: l.description?.trim() || undefined,
      categoryId: resolveCategory(catName),
      tags: l.tags,
      favicon: faviconFor(url),
      isFavorite: l.isFavorite,
      isRead: l.isRead,
      clickCount: l.clickCount,
      lastOpenedAt: l.lastOpenedAt,
      createdAt: l.createdAt ?? now,
      updatedAt: now,
    });
  }

  return { newCategories, newLinks, skippedDuplicates, skippedInvalid };
}
