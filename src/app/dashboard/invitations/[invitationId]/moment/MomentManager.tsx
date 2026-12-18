"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

type Event = { id: number; slug: string; title: string; subtitle: string; frame: string; active: number; uploads_open: number; bg_color: string; bg_type: string | null; delete_at: string; url: string; frame_url: string; gallery_url: string; photos: number; drive_email: string | null };
type Catalog = { styles: Record<string, string>; frames: { id: number; name: string; owned: boolean; editable: boolean }[]; drive: boolean; default_delete_at: string };
type Photo = { id: number; hidden: number; created_at: string };

export function MomentManager({ invitationId, hasDraft }: { invitationId: string; hasDraft: boolean }) {
  const base = `/dashboard/invitations/${invitationId}/moment`;
  const api = `${base}/api`;
  const [event, setEvent] = useState<Event | null>(null);
  const [savedEvent, setSavedEvent] = useState<Event | null>(null);
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [more, setMore] = useState(false);
  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [date, setDate] = useState("");
  const [frameName, setFrameName] = useState("");
  const [driveUrl, setDriveUrl] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const request = useCallback(async (path: string, method = "GET", body?: unknown) => {
    const response = await fetch(`${api}/${path}`, { method, headers: body === undefined ? undefined : { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!response.ok) { const data = await response.json().catch(() => ({})); throw new Error(data.error || "Moment tidak dapat dimuat."); }
    return response.status === 204 ? null : response.json();
  }, [api]);
  const load = useCallback(async () => {
    const [c, response] = await Promise.all([request("catalog"), fetch(`${api}/event`)]);
    setCatalog(c); setDate(c.default_delete_at);
    if (response.status === 404) { setEvent(null); setSavedEvent(null); setPhotos([]); return; }
    if (!response.ok) throw new Error("Gagal memuat acara Moment.");
    const current = await response.json(); setEvent(current); setSavedEvent(current);
    const list = await request("event/photos"); setPhotos(list); setMore(list.length === 500);
  }, [api, request]);
  useEffect(() => { load().catch(e => setError(e.message)).finally(() => setLoading(false)); }, [load]);
  const dirty = Boolean(event && savedEvent && JSON.stringify(event) !== JSON.stringify(savedEvent));
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  async function run(work: () => Promise<unknown>, message: string, savingSettings = false) {
    if (dirty && !savingSettings && !window.confirm("Pengaturan acara belum disimpan dan akan dibuang. Lanjutkan?")) return;
    setBusy(true); setError(""); setNotice("");
    try { await work(); await load(); setNotice(message); } catch (e) { setError(e instanceof Error ? e.message : "Terjadi kesalahan."); }
    finally { setBusy(false); }
  }
  async function uploadBackground(file: File) {
    if (file.size > 700 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) throw new Error("Pilih JPG, PNG, atau WebP maksimal 700 KB.");
    const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(new Error("Gambar tidak dapat dibaca.")); reader.readAsDataURL(file); });
    await request("event/background", "POST", { image: data });
  }
  async function uploadFrame(file: File) {
    if (!frameName.trim() || file.type !== "image/png" || file.size > 700 * 1024) throw new Error("Isi nama dan pilih PNG transparan maksimal 700 KB.");
    const png = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result).split(",")[1]); reader.onerror = () => reject(new Error("Gambar tidak dapat dibaca.")); reader.readAsDataURL(file); });
    const frame = await request("frames", "POST", { name: frameName, png });
    await request("event", "PUT", { frame: `custom:${frame.id}` });
    setFrameName("");
  }
  if (loading) return <p role="status">Memuat Moment…</p>;
  return <div className="space-y-5">
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
    {!event ? <form className="space-y-3 rounded-lg border bg-white p-4" onSubmit={e => { e.preventDefault(); void run(() => request("event", "POST", { title, slug, subtitle, delete_at: date }), "Moment dibuat dan ditautkan ke draf. Publikasikan ulang undangan agar tamu dapat membukanya."); }}>
      <h2 className="font-semibold">Buat acara Moment</h2>
      <p className="text-sm text-neutral-600">Membuat acara baru akan mengganti link Moment pada draf; acara lama tidak dihapus.</p>
      {!hasDraft && <p className="text-sm text-amber-800">Simpan draf undangan terlebih dahulu.</p>}
      <label className="block">Judul<input className="input" value={title} onChange={e => setTitle(e.target.value)} maxLength={80} required /></label>
      <label className="block">Alamat acara (opsional)<input className="input" value={slug} onChange={e => setSlug(e.target.value)} minLength={3} maxLength={60} pattern="[a-z0-9]+(-[a-z0-9]+)*" placeholder="nama-acara" /><span className="text-xs text-neutral-600">Kosongkan untuk membuat alamat otomatis.</span></label>
      <label className="block">Tanggal atau keterangan<input className="input" value={subtitle} onChange={e => setSubtitle(e.target.value)} maxLength={80} /></label>
      <label className="block">Foto dihapus pada<input className="input" type="date" value={date} onChange={e => setDate(e.target.value)} required /></label>
      <button className="btn-primary" disabled={busy || !hasDraft}>Buat Moment</button>
    </form> : <>
      <section className="space-y-3 rounded-lg border bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-semibold">{event.title}</h2><a href={event.url} target="_blank" rel="noreferrer" className="break-all text-sm underline">{event.url}</a></div><a href={event.gallery_url} target="_blank" rel="noreferrer" className="btn-secondary">Buka galeri</a></div>
        <p className="text-sm text-neutral-600">Perubahan link berlaku di undangan setelah draf dipublikasikan ulang.</p>
        <form className="space-y-3" onSubmit={e => { e.preventDefault(); if (event.delete_at === new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10) && !window.confirm("Tanggal hari ini akan menghapus foto sekarang. Lanjutkan?")) return; void run(() => request("event", "PUT", { title: event.title, subtitle: event.subtitle, frame: event.frame, active: Boolean(event.active), uploads_open: Boolean(event.uploads_open), bg_color: event.bg_color, delete_at: event.delete_at }), "Pengaturan disimpan.", true); }}>
          <label className="block">Judul<input className="input" value={event.title} onChange={e => setEvent({ ...event, title: e.target.value })} maxLength={80} required /></label>
          <label className="block">Tanggal atau keterangan<input className="input" value={event.subtitle} onChange={e => setEvent({ ...event, subtitle: e.target.value })} maxLength={80} /></label>
          <label className="block">Bingkai<select className="input" value={event.frame} onChange={e => setEvent({ ...event, frame: e.target.value })}>{Object.entries(catalog?.styles ?? {}).map(([id, name]) => <option key={id} value={id}>{name}</option>)}{catalog?.frames.map(f => <option key={f.id} value={`custom:${f.id}`}>{f.name}</option>)}</select></label>
          <div className="flex flex-wrap gap-2"><Link className="btn-secondary" href={`${base}/builder`} onClick={e => { if (dirty && !window.confirm("Pengaturan acara belum disimpan. Tinggalkan halaman?")) e.preventDefault(); }}>Buat bingkai</Link>{event.frame.startsWith("custom:") && catalog?.frames.find(f => `custom:${f.id}` === event.frame)?.owned && catalog?.frames.find(f => `custom:${f.id}` === event.frame)?.editable && <Link className="btn-secondary" href={`${base}/builder?frame=${event.frame.slice(7)}`} onClick={e => { if (dirty && !window.confirm("Pengaturan acara belum disimpan. Tinggalkan halaman?")) e.preventDefault(); }}>Edit bingkai</Link>}</div>
          <img src={event.frame_url} alt="Preview bingkai yang tersimpan" className="h-40 w-32 object-contain" />
          <label className="block">Warna latar<input className="input" value={event.bg_color} onChange={e => setEvent({ ...event, bg_color: e.target.value })} placeholder="#151217 atau kosong" /></label>
          <label className="block">Foto dihapus pada<input className="input" type="date" value={event.delete_at} onChange={e => setEvent({ ...event, delete_at: e.target.value })} required /></label>
          <label className="flex gap-2"><input type="checkbox" checked={Boolean(event.active)} onChange={e => setEvent({ ...event, active: Number(e.target.checked) })} /> Acara aktif</label>
          <label className="flex gap-2"><input type="checkbox" checked={Boolean(event.uploads_open)} onChange={e => setEvent({ ...event, uploads_open: Number(e.target.checked) })} /> Buka unggahan</label>
          <button className="btn-primary" disabled={busy}>Simpan pengaturan</button>
        </form>
        <div className="space-y-2"><label className="block">Nama bingkai PNG<input className="input" value={frameName} onChange={e => setFrameName(e.target.value)} maxLength={40} /></label><label className="btn-secondary cursor-pointer">Unggah dan pasang PNG<input className="sr-only" type="file" accept="image/png" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void run(() => uploadFrame(file), "Bingkai dipasang."); }} /></label><p className="text-xs text-neutral-600">PNG transparan maksimal 700 KB; sisi pendek minimal 600 px.</p></div>
        {catalog?.frames.some(f => f.owned) && <div className="space-y-2"><h3 className="font-semibold">Bingkai milik undangan ini</h3><ul className="space-y-2">{catalog.frames.filter(f => f.owned).map(f => <li key={f.id} className="flex flex-wrap items-center gap-2"><span>{f.name}</span>{f.editable && <Link className="btn-secondary" href={`${base}/builder?frame=${f.id}`} onClick={e => { if (dirty && !window.confirm("Pengaturan acara belum disimpan. Tinggalkan halaman?")) e.preventDefault(); }}>Edit</Link>}<button type="button" className="btn-danger" disabled={busy} onClick={() => { if (window.confirm(`Hapus bingkai ${f.name}?`)) void run(() => request(`frames/${f.id}`, "DELETE"), "Bingkai dihapus."); }}>Hapus</button></li>)}</ul></div>}
        <div className="flex flex-wrap gap-2"><label className="btn-secondary cursor-pointer">Unggah gambar latar<input className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void run(() => uploadBackground(file), "Gambar latar dipasang."); }} /></label>{event.bg_type && <button className="btn-secondary" type="button" disabled={busy} onClick={() => void run(() => request("event/background", "DELETE"), "Gambar latar dihapus.")}>Hapus latar</button>}</div>
        {catalog?.drive && <div className="flex flex-wrap gap-2"><button className="btn-secondary" type="button" disabled={busy} onClick={() => void run(async () => { const result = await request("event/connect", "POST"); if (typeof result.url !== "string" || !URL.canParse(result.url) || new URL(result.url).origin !== "https://moment.riburupa.com") throw new Error("Tautan Google Drive tidak valid."); setDriveUrl(result.url); }, "Lanjutkan sambungan Google Drive melalui tautan di bawah.")}>Sambungkan Google Drive</button>{driveUrl && <a className="btn-secondary" href={driveUrl} target="_blank" rel="noreferrer">Lanjutkan ke Google</a>}{event.drive_email && <button className="btn-secondary" type="button" disabled={busy} onClick={() => { if (window.confirm("Putuskan Google Drive?")) void run(() => request("event/disconnect", "POST"), "Google Drive diputus."); }}>Putuskan {event.drive_email}</button>}</div>}
        <button className="btn-danger" type="button" disabled={busy} onClick={() => { if (window.confirm("Hapus acara Moment dan semua fotonya? Tindakan ini permanen.")) void run(() => request("event", "DELETE"), "Acara dihapus. Publikasikan ulang undangan untuk memperbarui link."); }}>Hapus acara</button>
      </section>
      <section className="space-y-3 rounded-lg border bg-white p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Foto tamu ({event.photos})</h2>{event.photos > 0 && <a className="btn-secondary" href={`${api}/event/zip`} download>Unduh semua</a>}</div>
        {!photos.length && <p className="text-sm text-neutral-600">Belum ada foto.</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{photos.map(photo => <figure key={photo.id} className="space-y-2"><img src={`${api}/photos/${photo.id}/thumb`} alt="Foto tamu" className={`aspect-square w-full object-cover ${photo.hidden ? "opacity-40" : ""}`} /><figcaption className="flex flex-wrap gap-2"><button type="button" className="btn-secondary" disabled={busy} onClick={() => void run(() => request(`photos/${photo.id}`, "PATCH", { hidden: !photo.hidden }), photo.hidden ? "Foto ditampilkan." : "Foto disembunyikan.")}>{photo.hidden ? "Tampilkan" : "Sembunyikan"}</button><button type="button" className="btn-danger" disabled={busy} onClick={() => { if (window.confirm("Hapus foto ini permanen?")) void run(() => request(`photos/${photo.id}`, "DELETE"), "Foto dihapus."); }}>Hapus</button></figcaption></figure>)}</div>
        {more && <button type="button" className="btn-secondary" disabled={busy} onClick={() => { setBusy(true); request(`event/photos?before=${photos.at(-1)?.id}`).then(list => { setPhotos([...photos, ...list]); setMore(list.length === 500); }).catch(e => setError(e.message)).finally(() => setBusy(false)); }}>Muat foto lebih lama</button>}
      </section>
    </>}
  </div>;
}
