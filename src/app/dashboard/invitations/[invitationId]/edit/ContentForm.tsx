"use client";

import { useActionState, useState, useTransition } from "react";
import { FormErrors } from "@/components/FormErrors";
import type { FormState } from "@/features/invitations/actions";
import type { InvitationContent } from "@/features/invitations/content";
import { musicFileError } from "@/lib/music-upload";
import { imageFileError } from "@/lib/asset-upload";

type Props = {
  invitationId: string;
  initial: InvitationContent | null;
  timezones: readonly string[];
  canEditMoment: boolean;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
};

function Field({ name, label, defaultValue, type = "text", required, hint }: {
  name: string;
  label: string;
  defaultValue?: string;
  type?: string;
  required?: boolean;
  hint?: string;
}) {
  return (
    <div>
      <label htmlFor={name} className="label">
        {label}
      </label>
      <input id={name} name={name} type={type} defaultValue={defaultValue} required={required} className="input" />
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
    </div>
  );
}

/** Uploads to this server (data/assets) and returns the public /berubah/<slug>/... path. */
async function uploadAsset(invitationId: string, kind: "image" | "music", file: File) {
  const body = new FormData();
  body.set("kind", kind);
  body.set("file", file);
  const response = await fetch(`/dashboard/invitations/${invitationId}/upload`, { method: "POST", body });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || typeof result.url !== "string") throw new Error(result.error || "Unggahan gagal. Coba lagi.");
  return result.url as string;
}

function ImageField({ invitationId, name, label, defaultValue, required, hint }: {
  invitationId: string;
  name: string;
  label: string;
  defaultValue?: string;
  required?: boolean;
  hint?: string;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div>
      <label htmlFor={name} className="label">{label}</label>
      <div className="flex gap-2">
        <input id={name} name={name} value={value} onChange={(e) => setValue(e.target.value)} required={required} className="input" />
        <label className="btn-secondary shrink-0 cursor-pointer">
          {busy ? "Mengunggah…" : "Unggah"}
          <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            const invalid = imageFileError(file);
            if (invalid) { setError(invalid); return; }
            setBusy(true); setError("");
            try { setValue(await uploadAsset(invitationId, "image", file)); }
            catch (err) { setError((err as Error).message); }
            finally { setBusy(false); }
          }} />
        </label>
      </div>
      {hint && <p className="mt-1 text-xs text-neutral-500">{hint}</p>}
      {error && <p role="alert" className="mt-1 text-sm text-red-700">{error}</p>}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-3 rounded-lg border bg-white p-4">
      <legend className="px-1 text-sm font-semibold">{title}</legend>
      {children}
    </fieldset>
  );
}

export function ContentForm({ invitationId, initial, timezones, canEditMoment, action }: Props) {
  const [state, formAction] = useActionState(action, { ok: false, errors: [] });
  const [pending, startTransition] = useTransition();
  const [uploading, startUpload] = useTransition();
  const [musicUrl, setMusicUrl] = useState(initial?.musicUrl ?? "");
  const [musicMessage, setMusicMessage] = useState("");
  const [musicError, setMusicError] = useState("");
  const [gallery, setGallery] = useState(initial?.galleryUrls.join("\n") ?? "");
  const [galleryBusy, setGalleryBusy] = useState(false);
  const [galleryError, setGalleryError] = useState("");

  function uploadMusic(file: File) {
    setMusicError("");
    setMusicMessage("");
    const error = musicFileError(file);
    if (error) { setMusicError(error); return; }
    startUpload(async () => {
      try {
        setMusicUrl(await uploadAsset(invitationId, "music", file));
        setMusicMessage("Lagu berhasil diunggah. Simpan Draft dan Publikasikan untuk memasang lagu pertama kali. Lagu pengganti langsung menimpa lagu sebelumnya.");
      } catch (err) {
        setMusicError((err as Error).message || "Lagu gagal diunggah. Periksa koneksi lalu pilih file kembali.");
      }
    });
  }

  const person = (key: "groom" | "bride", label: string) => (
    <Section title={label}>
      <Field name={`${key}.fullName`} label="Nama lengkap" defaultValue={initial?.[key].fullName} required />
      <Field name={`${key}.nickname`} label="Nama panggilan" defaultValue={initial?.[key].nickname} required />
      <Field name={`${key}.parents`} label="Putra/Putri dari" defaultValue={initial?.[key].parents} required />
      <Field name={`${key}.birthOrder`} label="Urutan anak (opsional)" defaultValue={initial?.[key].birthOrder} hint="Contoh: pertama, kedua, bungsu." />
      <Field name={`${key}.instagram`} label="Instagram (tanpa @)" defaultValue={initial?.[key].instagram} />
      <ImageField invitationId={invitationId} name={`${key}.photoUrl`} label="Foto" defaultValue={initial?.[key].photoUrl} />
    </Section>
  );

  const event = (key: "akad" | "resepsi", label: string) => (
    <Section title={label}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field name={`${key}.startsAt`} label="Mulai" type="datetime-local" defaultValue={initial?.[key].startsAt} required />
        <Field name={`${key}.endsAt`} label="Selesai (opsional)" type="datetime-local" defaultValue={initial?.[key].endsAt} />
      </div>
      <Field name={`${key}.venue`} label="Tempat" defaultValue={initial?.[key].venue} required />
      <Field name={`${key}.address`} label="Alamat" defaultValue={initial?.[key].address} required />
      <Field name={`${key}.mapsUrl`} label="Link Google Maps" type="url" defaultValue={initial?.[key].mapsUrl} />
      <ImageField invitationId={invitationId} name={`${key}.mapImageUrl`} label="Gambar peta (opsional)" defaultValue={initial?.[key].mapImageUrl} />
    </Section>
  );

  return (
    <form
      // Submit via transition instead of `action=` so React does not reset the fields when validation fails.
      onSubmit={(e) => {
        e.preventDefault();
        if (uploading || galleryBusy) return;
        const formData = new FormData(e.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="space-y-4"
    >
      <Section title="Umum">
        <div>
          <label htmlFor="timezone" className="label">
            Zona waktu acara
          </label>
          <select id="timezone" name="timezone" defaultValue={initial?.timezone ?? "Asia/Jakarta"} className="input">
            {timezones.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
        </div>
        <ImageField invitationId={invitationId} name="coverImageUrl" label="Foto cover" defaultValue={initial?.coverImageUrl} required hint="Unggah foto, atau isi path /berubah/<slug>/<file>." />
        <ImageField
          invitationId={invitationId}
          name="coverPortraitUrl"
          label="Foto bingkai cover (opsional)"
          defaultValue={initial?.coverPortraitUrl}
          hint="Foto di dalam bingkai heksagon. Jika kosong, memakai foto cover."
        />
        <Field
          name="coverTitle"
          label="Judul cover (opsional)"
          defaultValue={initial?.coverTitle}
          hint='Jika kosong, memakai "Maimbau Baralek".'
        />
        <Field
          name="recipientName"
          label="Nama penerima di cover"
          defaultValue={initial?.recipientName}
          hint='Tampil sebagai "Kepada Yth. [nama]". Kosongkan untuk "Tamu Undangan". Link personal tamu tetap menimpa nama ini.'
        />
        <div>
          <label htmlFor="music-file" className="label">Lagu undangan (opsional)</label>
          <input id="music-file" type="file" accept=".mp3,audio/mpeg" disabled={pending || uploading}
            className="input" aria-describedby="music-hint" onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) uploadMusic(file);
            }} />
          <input type="hidden" name="musicUrl" value={musicUrl} />
          <p id="music-hint" className="mt-1 text-xs text-neutral-500">MP3, maksimal 10 MB. Pilih file untuk mengunggah. Lagu baru menimpa lagu lama, termasuk di undangan yang sudah terbit.</p>
          {musicUrl && <p className="mt-2 text-sm">Lagu tersedia untuk undangan ini.</p>}
          <p role="status" className="mt-2 text-sm text-green-700">{uploading ? "Mengunggah lagu…" : musicMessage}</p>
          {musicError && <p role="alert" className="mt-2 text-sm text-red-700">{musicError}</p>}
        </div>
      </Section>

      {person("groom", "Mempelai Pria")}
      {person("bride", "Mempelai Wanita")}

      <Section title="Kutipan / Ayat">
        <div>
          <label htmlFor="quote.text" className="label">
            Teks
          </label>
          <textarea id="quote.text" name="quote.text" rows={3} defaultValue={initial?.quote.text} className="input" />
        </div>
        <Field name="quote.source" label="Sumber" defaultValue={initial?.quote.source} />
        <ImageField invitationId={invitationId} name="quote.imageUrl" label="Foto kutipan (opsional)" defaultValue={initial?.quote.imageUrl} />
      </Section>

      {event("akad", "Akad")}
      {event("resepsi", "Resepsi")}

      <Section title="Galeri">
        <label htmlFor="galleryUrls" className="label">
          {"Foto galeri: unggah, atau isi path /berubah/<slug>/<file>, satu per baris (maks. 30)"}
        </label>
        <textarea
          id="galleryUrls"
          name="galleryUrls"
          rows={5}
          value={gallery}
          onChange={(e) => setGallery(e.target.value)}
          className="input font-mono"
        />
        <label className="btn-secondary inline-flex cursor-pointer">
          {galleryBusy ? "Mengunggah…" : "Tambah foto ke galeri"}
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={galleryBusy} onChange={async (e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = "";
            setGalleryError("");
            setGalleryBusy(true);
            try {
              for (const file of files) {
                const invalid = imageFileError(file);
                if (invalid) throw new Error(`${file.name}: ${invalid}`);
                const url = await uploadAsset(invitationId, "image", file);
                setGallery((current) => [current.trim(), url].filter(Boolean).join("\n"));
              }
            } catch (err) { setGalleryError((err as Error).message); }
            finally { setGalleryBusy(false); }
          }} />
        </label>
        {galleryError && <p role="alert" className="text-sm text-red-700">{galleryError}</p>}
      </Section>

      {canEditMoment && <Section title="Moment (opsional)">
        <Field name="momenUrl" label="Link Moment" type="url" defaultValue={initial?.momenUrl} hint="Contoh: https://moment.riburupa.com/gaby-afdhal. Buat acaranya di CMS RibuRupa → Moment. Kosongkan bila tidak dipakai." />
      </Section>}

      <Section title="Tanda Kasih">
        <label htmlFor="gifts" className="label">
          Satu rekening per baris: Bank | Nomor Rekening | Atas Nama
        </label>
        <textarea
          id="gifts"
          name="gifts"
          rows={3}
          aria-describedby="gifts-hint"
          placeholder="BCA | 1234567890 | Gaby"
          defaultValue={initial?.gifts.map((g) => `${g.bank} | ${g.accountNumber} | ${g.accountName}`).join("\n")}
          className="input font-mono"
        />
        <p id="gifts-hint" className="mt-2 text-sm text-neutral-500">Maksimal 5 rekening. Semua rekening tampil dalam satu kartu Tanda Kasih, masing-masing dengan tombol salin.</p>
      </Section>

      <FormErrors errors={state.errors} />
      {state.ok && !pending && <p className="text-sm text-green-700">Draft tersimpan.</p>}
      <button type="submit" disabled={pending || uploading} className="btn-primary">
        {pending ? "Menyimpan..." : "Simpan Draft"}
      </button>
    </form>
  );
}
