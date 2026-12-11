"use client";

import { useRef, useState } from "react";
import { useLinkVault } from "@/lib/store";
import { downloadBackup, parseBackup, planImport, type ImportPlan } from "@/lib/backup";
import { Modal } from "./ui/Modal";
import { IconDownload, IconUpload } from "./ui/Icons";

type Pending = { fileName: string; total: number; plan: ImportPlan };

export function BackupModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { categories, links, activeVaultId, canEdit, applyImport } = useLinkVault();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function reset() {
    setPending(null);
    setError(null);
    setResult(null);
    if (fileRef.current) fileRef.current.value = "";
  }

  function close() {
    if (busy) return;
    reset();
    onClose();
  }

  async function onFile(file: File | undefined) {
    setError(null);
    setResult(null);
    setPending(null);
    if (!file || !activeVaultId) return;
    try {
      const parsed = parseBackup(await file.text());
      const plan = planImport(parsed, { vaultId: activeVaultId, categories, links });
      setPending({ fileName: file.name, total: parsed.links.length, plan });
    } catch (e) {
      setError(e instanceof Error ? e.message : "File tidak bisa dibaca.");
    }
  }

  async function confirmImport() {
    if (!pending) return;
    setBusy(true);
    const { added, failed } = await applyImport(pending.plan);
    setBusy(false);
    setPending(null);
    if (fileRef.current) fileRef.current.value = "";
    setResult(
      failed > 0
        ? `${added} link ditambahkan, ${failed} gagal.`
        : `${added} link berhasil ditambahkan.`,
    );
  }

  const plan = pending?.plan;
  const skipped = plan ? plan.skippedDuplicates + plan.skippedInvalid : 0;

  return (
    <Modal open={open} onClose={close} title="Ekspor & Impor">
      <section>
        <h3 className="text-sm font-semibold">Ekspor</h3>
        <p className="mt-1 text-sm text-muted">
          Unduh {links.length} link dan {categories.length} kategori sebagai file JSON. Simpan
          sebagai cadangan atau untuk dipindah ke browser lain.
        </p>
        <button
          onClick={() => downloadBackup(categories, links)}
          disabled={links.length === 0 && categories.length === 0}
          className="mt-3 flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-fg transition hover:bg-primary-hover disabled:opacity-60"
        >
          <IconDownload width={16} height={16} /> Unduh cadangan
        </button>
      </section>

      <section className="mt-5 border-t border-border pt-5">
        <h3 className="text-sm font-semibold">Impor</h3>
        {canEdit ? (
          <>
            <p className="mt-1 text-sm text-muted">
              Tambahkan link dari file cadangan LinkVault. Link yang sudah ada tidak diubah atau
              dihapus; URL yang sama dilewati.
            </p>

            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => onFile(e.target.files?.[0])}
            />
            {!pending && (
              <button
                onClick={() => fileRef.current?.click()}
                className="mt-3 flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-2 text-sm font-medium transition hover:bg-muted-bg"
              >
                <IconUpload width={16} height={16} /> Pilih file JSON…
              </button>
            )}

            {pending && plan && (
              <div className="mt-3 rounded-lg border border-border bg-muted-bg/50 p-3 text-sm">
                <p className="truncate font-medium">{pending.fileName}</p>
                <ul className="mt-2 space-y-0.5 text-muted">
                  <li>{pending.total} link di file</li>
                  <li>
                    <strong className="text-foreground">{plan.newLinks.length}</strong> link baru akan
                    ditambahkan
                  </li>
                  {plan.skippedDuplicates > 0 && (
                    <li>{plan.skippedDuplicates} sudah ada (dilewati)</li>
                  )}
                  {plan.skippedInvalid > 0 && <li>{plan.skippedInvalid} URL tidak valid (dilewati)</li>}
                  {plan.newCategories.length > 0 && (
                    <li>
                      {plan.newCategories.length} kategori baru:{" "}
                      {plan.newCategories.map((c) => c.name).join(", ")}
                    </li>
                  )}
                </ul>
                <div className="mt-3 flex gap-2">
                  <button
                    onClick={confirmImport}
                    disabled={busy || plan.newLinks.length === 0}
                    className="rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-fg transition hover:bg-primary-hover disabled:opacity-60"
                  >
                    {busy
                      ? "Mengimpor…"
                      : plan.newLinks.length === 0
                        ? "Tidak ada yang baru"
                        : `Impor ${plan.newLinks.length} link`}
                  </button>
                  <button
                    onClick={reset}
                    disabled={busy}
                    className="rounded-lg border border-border px-3 py-1.5 text-sm font-medium transition hover:bg-muted-bg disabled:opacity-60"
                  >
                    Batal
                  </button>
                </div>
                {skipped > 0 && plan.newLinks.length === 0 && (
                  <p className="mt-2 text-xs text-muted">Semua link di file ini sudah ada.</p>
                )}
              </div>
            )}

            {error && (
              <p className="mt-3 rounded-lg bg-danger/10 px-3 py-2 text-xs text-danger">{error}</p>
            )}
            {result && (
              <p className="mt-3 rounded-lg bg-primary/10 px-3 py-2 text-xs text-primary">{result}</p>
            )}
          </>
        ) : (
          <p className="mt-1 text-sm text-muted">Kamu hanya punya akses lihat di vault ini.</p>
        )}
      </section>
    </Modal>
  );
}
