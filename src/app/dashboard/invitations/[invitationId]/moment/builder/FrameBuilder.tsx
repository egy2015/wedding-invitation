"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { emptyFrame, frameDesignSchema, type FrameDesign } from "@/lib/frame-design";

const W = 1080, H = 1350;
type Layer = FrameDesign["layers"][number];
const clamp = (n: number) => Math.max(0, Math.min(1, n));
const readDataUrl = (file: Blob) => new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = () => reject(new Error("Gambar tidak dapat dibaca.")); reader.readAsDataURL(file); });
const decode = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => { const image = new Image(); image.onload = () => resolve(image); image.onerror = () => reject(new Error("Gambar tidak dapat dibuka.")); image.src = src; });

function draw(canvas: HTMLCanvasElement, design: FrameDesign, images: Map<string, HTMLImageElement>) {
  const ctx = canvas.getContext("2d"); if (!ctx) throw new Error("Canvas tidak tersedia di browser ini.");
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = design.background; ctx.fillRect(0, 0, W, H);
  for (const layer of design.layers) {
    if (layer.type === "image" && !layer.overPhoto) { const image = images.get(layer.src); if (image) ctx.drawImage(image, layer.x * W, layer.y * H, layer.width * W, layer.height * H); }
  }
  const hole = design.hole; ctx.globalCompositeOperation = "destination-out"; ctx.beginPath();
  if (hole.shape === "oval") ctx.ellipse((hole.x + hole.width / 2) * W, (hole.y + hole.height / 2) * H, hole.width * W / 2, hole.height * H / 2, 0, 0, Math.PI * 2);
  else ctx.rect(hole.x * W, hole.y * H, hole.width * W, hole.height * H);
  ctx.fill(); ctx.globalCompositeOperation = "source-over";
  for (const layer of design.layers) {
    if (layer.type === "text") { ctx.fillStyle = layer.color; ctx.font = `600 ${layer.size}px sans-serif`; ctx.textBaseline = "top"; ctx.fillText(layer.text, layer.x * W, layer.y * H); }
    else if (layer.overPhoto) { const image = images.get(layer.src); if (image) ctx.drawImage(image, layer.x * W, layer.y * H, layer.width * W, layer.height * H); }
  }
}

export function FrameBuilder({ invitationId, frameId }: { invitationId: string; frameId?: string }) {
  const base = `/dashboard/invitations/${invitationId}/moment`, api = `${base}/api`;
  const canvas = useRef<HTMLCanvasElement>(null), images = useRef(new Map<string, HTMLImageElement>());
  const drag = useRef<{ id: string; dx: number; dy: number } | null>(null);
  const [design, setDesign] = useState<FrameDesign>(emptyFrame);
  const [currentId, setCurrentId] = useState(frameId);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("hole");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(Boolean(frameId));
  const [saved, setSaved] = useState(false);
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty) { e.preventDefault(); e.returnValue = ""; } };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  useEffect(() => {
    if (!frameId) return;
    let cancelled = false;
    (async () => {
      const response = await fetch(`${api}/frames/${frameId}/design`);
      const result = await response.json();
      if (!response.ok || !result.owned) throw new Error(result.error || "Bingkai tidak dapat diedit.");
      const parsed = frameDesignSchema.safeParse(result.design);
      if (!parsed.success) throw new Error("Bingkai ini tidak dibuat dengan builder dan tidak dapat diedit di sini.");
      for (const layer of parsed.data.layers) if (layer.type === "image") images.current.set(layer.src, await decode(layer.src));
      if (!cancelled) { setName(result.name); setDesign(parsed.data); }
    })().catch(e => { if (!cancelled) setError(e.message); }).finally(() => { if (!cancelled) setBusy(false); });
    return () => { cancelled = true; };
  }, [api, frameId]);
  useEffect(() => { if (canvas.current) { try { draw(canvas.current, design, images.current); } catch (e) { setError(e instanceof Error ? e.message : "Preview gagal."); } } }, [design]);
  const layer = design.layers.find(item => item.id === selected);
  const updateLayer = (patch: Partial<Layer>) => setDesign(current => ({ ...current, layers: current.layers.map(item => item.id === selected ? { ...item, ...patch } as Layer : item) }));
  const updateHole = (patch: Partial<FrameDesign["hole"]>) => setDesign(current => ({ ...current, hole: { ...current.hole, ...patch } }));
  const points = (event: React.PointerEvent<HTMLCanvasElement>) => { const box = event.currentTarget.getBoundingClientRect(); return { x: clamp((event.clientX - box.left) / box.width), y: clamp((event.clientY - box.top) / box.height) }; };
  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    const point = points(event), ctx = canvas.current?.getContext("2d");
    const hit = [...design.layers].reverse().find(item => {
      if (item.type === "text" && ctx) ctx.font = `600 ${item.size}px sans-serif`;
      const width = item.type === "image" ? item.width : Math.min(1, (ctx?.measureText(item.text).width ?? 180) / W + 0.04);
      const height = item.type === "image" ? item.height : item.size / H + 0.04;
      return point.x >= item.x && point.x <= item.x + width && point.y >= item.y && point.y <= item.y + height;
    });
    const item = hit ?? design.hole; const id = hit?.id ?? "hole";
    setSelected(id); drag.current = { id, dx: point.x - item.x, dy: point.y - item.y }; event.currentTarget.setPointerCapture(event.pointerId);
  }
  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!drag.current) return;
    const { id, dx, dy } = drag.current, point = points(event), x = clamp(point.x - dx), y = clamp(point.y - dy);
    setDirty(true); setSaved(false);
    setDesign(current => id === "hole" ? { ...current, hole: { ...current.hole, x, y } } : { ...current, layers: current.layers.map(item => item.id === id ? { ...item, x, y } : item) });
  }
  async function addImage(file: File) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type) || file.size > 6 * 1024 * 1024) throw new Error("Pilih JPG, PNG, atau WebP maksimal 6 MB.");
    const src = await readDataUrl(file), image = await decode(src); images.current.set(src, image);
    setDirty(true); setSaved(false);
    const id = crypto.randomUUID(); setDesign(current => ({ ...current, layers: [...current.layers, { type: "image", id, x: 0.1, y: 0.8, src, width: 0.2, height: Math.min(0.18, 0.2 * W / H * image.height / image.width), overPhoto: false }] })); setSelected(id);
  }
  async function save() {
    setBusy(true); setError(""); setSaved(false);
    try {
      const parsed = frameDesignSchema.safeParse(design);
      if (!parsed.success || !name.trim()) throw new Error("Periksa nama dan isi bingkai.");
      if (new Blob([JSON.stringify(design)]).size > 8 * 1024 * 1024) throw new Error("Desain terlalu besar. Kurangi gambar hingga totalnya di bawah 8 MB.");
      if (!canvas.current) throw new Error("Preview tidak tersedia.");
      draw(canvas.current, design, images.current);
      const blob = await new Promise<Blob | null>(resolve => canvas.current!.toBlob(resolve, "image/png"));
      if (!blob || blob.size > 8 * 1024 * 1024) throw new Error("Hasil bingkai lebih dari 8 MB. Kurangi gambar atau detail.");
      const png = (await readDataUrl(blob)).split(",")[1];
      const response = await fetch(`${api}/frames${currentId ? `/${currentId}` : ""}`, { method: currentId ? "PUT" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, png, design }) });
      const result = await response.json(); if (!response.ok) throw new Error(result.error || "Bingkai gagal disimpan.");
      setCurrentId(String(result.id));
      const apply = await fetch(`${api}/event`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ frame: `custom:${result.id}` }) });
      if (!apply.ok) throw new Error("Bingkai tersimpan, tetapi gagal dipasang. Pilih dari pengaturan Moment.");
      setSaved(true); setDirty(false);
    } catch (e) { setError(e instanceof Error ? e.message : "Bingkai gagal disimpan."); }
    finally { setBusy(false); }
  }
  return <div className="space-y-4" onChangeCapture={e => { if ((e.target as HTMLElement).id !== "frame-part") { setDirty(true); setSaved(false); } }}>
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {saved && <p role="status" className="text-sm text-green-800">Bingkai tersimpan dan dipasang. <Link href={base} className="underline">Kembali ke Moment</Link></p>}
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(280px,400px)_minmax(0,1fr)]">
      <section className="order-2 space-y-4 rounded-md border-2 border-neutral-900 bg-white p-4 lg:order-1">
        <label className="block">Nama bingkai<input className="input" maxLength={40} value={name} onChange={e => setName(e.target.value)} /></label>
        <label className="block">Warna bingkai <input type="color" value={design.background} onChange={e => setDesign({ ...design, background: e.target.value })} /></label>
        <div className="flex flex-wrap gap-2"><button type="button" className="btn-secondary" onClick={() => { const id = crypto.randomUUID(); setDesign({ ...design, layers: [...design.layers, { id, type: "text", x: 0.1, y: 0.82, text: "Teks atau tanggal", color: "#222222", size: 48 }] }); setSelected(id); setDirty(true); setSaved(false); }} disabled={design.layers.length >= 20}>Tambah teks / tanggal</button><label className="btn-secondary cursor-pointer">Tambah gambar<input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) void addImage(file).catch(err => setError(err.message)); }} disabled={design.layers.length >= 20} /></label></div>
        <p className="text-xs text-neutral-600">Gambar JPG, PNG, atau WebP maksimal 6 MB per file; total desain maksimal 8 MB.</p>
        <div><label htmlFor="frame-part" className="label">Bagian yang diatur</label><select id="frame-part" className="input" value={selected} onChange={e => setSelected(e.target.value)}><option value="hole">Area foto</option>{design.layers.map((item, i) => <option value={item.id} key={item.id}>{item.type === "text" ? item.text || "Teks" : `Gambar ${i + 1}`}</option>)}</select></div>
        {selected === "hole" ? <div className="space-y-2"><label className="block">Bentuk area foto<select className="input" value={design.hole.shape} onChange={e => updateHole({ shape: e.target.value as "rectangle" | "oval" })}><option value="rectangle">Persegi panjang</option><option value="oval">Oval</option></select></label>{(["x", "y", "width", "height"] as const).map(key => <label className="block" key={key}>{{ x: "Posisi kiri", y: "Posisi atas", width: "Lebar", height: "Tinggi" }[key]} (%)<input className="input" type="number" min="0" max="100" value={Math.round(design.hole[key] * 100)} onChange={e => updateHole({ [key]: clamp(Number(e.target.value) / 100) })} /></label>)}</div> : layer && <div className="space-y-2">
          {layer.type === "text" ? <><label className="block">Teks<input className="input" value={layer.text} maxLength={120} onChange={e => updateLayer({ text: e.target.value })} /></label><label className="block">Warna teks <input type="color" value={layer.color} onChange={e => updateLayer({ color: e.target.value })} /></label><label className="block">Ukuran teks<input className="input" type="number" min="16" max="180" value={layer.size} onChange={e => updateLayer({ size: Number(e.target.value) })} /></label></> : <>{(["width", "height"] as const).map(key => <label className="block" key={key}>{key === "width" ? "Lebar" : "Tinggi"} (%)<input className="input" type="number" min="0" max="100" value={Math.round(layer[key] * 100)} onChange={e => updateLayer({ [key]: clamp(Number(e.target.value) / 100) })} /></label>)}<label className="flex gap-2"><input type="checkbox" checked={layer.overPhoto} onChange={e => updateLayer({ overPhoto: e.target.checked })} /> Tampilkan gambar di atas foto</label></>}
          {(["x", "y"] as const).map(key => <label className="block" key={key}>{key === "x" ? "Posisi kiri" : "Posisi atas"} (%)<input className="input" type="number" min="0" max="100" value={Math.round(layer[key] * 100)} onChange={e => updateLayer({ [key]: clamp(Number(e.target.value) / 100) })} /></label>)}
          <button type="button" className="btn-danger" onClick={() => { setDesign({ ...design, layers: design.layers.filter(item => item.id !== selected) }); setSelected("hole"); setDirty(true); setSaved(false); }}>Hapus bagian</button>
        </div>}
        <button type="button" className="min-h-11 rounded-md border-2 border-neutral-900 bg-lime-300 px-4 py-2 text-sm font-semibold text-neutral-950 disabled:opacity-50" onClick={() => void save()} disabled={busy}>{busy ? "Menyimpan…" : "Simpan dan pasang bingkai"}</button>
      </section>
      <section className="order-1 space-y-2 lg:sticky lg:top-4 lg:order-2"><h2 className="font-semibold">Preview bingkai</h2><p className="text-sm text-neutral-600">Geser area foto, teks, atau gambar. Area kotak-kotak akan transparan.</p><canvas ref={canvas} width={W} height={H} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }} className="mx-auto block w-full max-w-md touch-none border-2 border-neutral-900" style={{ backgroundColor: "#eee", backgroundImage: "conic-gradient(#ddd 25%, transparent 0 50%, #ddd 0 75%, transparent 0)", backgroundSize: "24px 24px" }} aria-label="Preview bingkai. Pilih bagian dan gunakan isian posisi untuk mengaturnya." /></section>
    </div>
  </div>;
}
