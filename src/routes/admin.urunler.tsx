import { cdnImage } from "@/lib/image-cdn";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { formatTL } from "@/lib/products";
import { toast } from "sonner";
import { Pencil, Trash2, Eye, EyeOff, Plus, X, Save, Copy, Printer, ExternalLink, PackagePlus } from "lucide-react";
import { ImageUploader } from "@/components/ImageUploader";
import { useCategories, useBrands, useAttributes } from "@/lib/queries";

export const Route = createFileRoute("/admin/urunler")({ component: AdminProducts });

type P = {
  id: string; stok_kodu: string; urun_adi: string; satis_fiyati: number; liste_fiyati: number;
  stok_adedi: number; aktif: boolean; slug: string; resimler: string[] | null;
  ozellikler: Record<string, string> | null; etiketler: string[] | null;
  aciklama: string | null; model_kodu: string | null; barkod: string | null;
  kategori_id: string | null; marka_id: string | null; alis_fiyati: number;
  variant_group_id?: string | null;
};

function AdminProducts() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState<string>("");
  const [brandFilter, setBrandFilter] = useState<string>("");
  const [stockFilter, setStockFilter] = useState<"all" | "in" | "out">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "passive">("all");
  const [minStock, setMinStock] = useState<string>("");
  const [maxStock, setMaxStock] = useState<string>("");
  const [minPrice, setMinPrice] = useState<string>("");
  const [maxPrice, setMaxPrice] = useState<string>("");
  const [minAlis, setMinAlis] = useState<string>("");
  const [maxAlis, setMaxAlis] = useState<string>("");
  const [editing, setEditing] = useState<P | null>(null);
  const [creating, setCreating] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkOpen, setBulkOpen] = useState(false);
  const [showAdv, setShowAdv] = useState(false);

  const { data: cats = [] } = useCategories();
  const { data: brands = [] } = useBrands();

  const { data: products = [] } = useQuery({
    queryKey: ["admin-products"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("products")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(2000);
      if (error) throw error;
      return data as unknown as P[];
    },
  });

  const filtered = useMemo(() => {
    const qq = q.toLowerCase().trim();
    return products.filter((p) => {
      if (qq && !(p.urun_adi.toLowerCase().includes(qq) || p.stok_kodu.toLowerCase().includes(qq) || (p.barkod ?? "").toLowerCase().includes(qq) || (p.model_kodu ?? "").toLowerCase().includes(qq))) return false;
      if (catFilter && p.kategori_id !== catFilter) return false;
      if (brandFilter && p.marka_id !== brandFilter) return false;
      if (stockFilter === "in" && p.stok_adedi <= 0) return false;
      if (stockFilter === "out" && p.stok_adedi > 0) return false;
      if (statusFilter === "active" && !p.aktif) return false;
      if (statusFilter === "passive" && p.aktif) return false;
      const n = (s: string) => s === "" ? null : Number(s);
      const nMinStock = n(minStock), nMaxStock = n(maxStock);
      if (nMinStock != null && p.stok_adedi < nMinStock) return false;
      if (nMaxStock != null && p.stok_adedi > nMaxStock) return false;
      const nMinPrice = n(minPrice), nMaxPrice = n(maxPrice);
      if (nMinPrice != null && Number(p.satis_fiyati) < nMinPrice) return false;
      if (nMaxPrice != null && Number(p.satis_fiyati) > nMaxPrice) return false;
      const nMinAlis = n(minAlis), nMaxAlis = n(maxAlis);
      if (nMinAlis != null && Number(p.alis_fiyati) < nMinAlis) return false;
      if (nMaxAlis != null && Number(p.alis_fiyati) > nMaxAlis) return false;
      return true;
    });
  }, [products, q, catFilter, brandFilter, stockFilter, statusFilter, minStock, maxStock, minPrice, maxPrice, minAlis, maxAlis]);

  const clearFilters = () => {
    setQ(""); setCatFilter(""); setBrandFilter(""); setStockFilter("all"); setStatusFilter("all");
    setMinStock(""); setMaxStock(""); setMinPrice(""); setMaxPrice(""); setMinAlis(""); setMaxAlis("");
  };

  const toggle = async (id: string, aktif: boolean) => {
    await supabase.from("products").update({ aktif: !aktif }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["admin-products"] });
  };

  const del = async (id: string) => {
    if (!confirm("Silinsin mi?")) return;
    const { error } = await supabase.from("products").delete().eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Silindi");
    qc.invalidateQueries({ queryKey: ["admin-products"] });
  };

  const toggleSel = (id: string) => {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id); else next.add(id);
    setSelected(next);
  };

  const selectAll = () => {
    if (selected.size === filtered.slice(0, 500).length) setSelected(new Set());
    else setSelected(new Set(filtered.slice(0, 500).map((p) => p.id)));
  };

  const bulkDelete = async () => {
    if (!confirm(`${selected.size} ürün silinecek. Emin misiniz?`)) return;
    const { error } = await supabase.from("products").delete().in("id", Array.from(selected));
    if (error) return toast.error(error.message);
    toast.success(`${selected.size} ürün silindi`);
    setSelected(new Set());
    qc.invalidateQueries({ queryKey: ["admin-products"] });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4 gap-3 flex-wrap">
        <h1 className="font-display text-4xl text-brand-ink">Ürünler ({filtered.length})</h1>
        <div className="flex gap-2 flex-wrap">
          <button onClick={() => setShowAdv((v) => !v)} className="border rounded-full px-4 py-2 text-sm">
            {showAdv ? "Basit Filtre" : "Gelişmiş Filtre"}
          </button>
          <button onClick={() => setCreating(true)} className="flex items-center gap-2 bg-brand-ink text-white px-4 py-2 rounded-full text-sm"><Plus className="w-4 h-4" /> Yeni Ürün</button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border p-4 mb-4 space-y-3">
        <div className="grid gap-3 md:grid-cols-4">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Arama (ad, SKU, barkod, model)..." className="border rounded-full px-4 py-2 text-sm" />
          <select value={catFilter} onChange={(e) => setCatFilter(e.target.value)} className="border rounded-full px-4 py-2 text-sm bg-white">
            <option value="">Tüm Kategoriler</option>
            {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select value={brandFilter} onChange={(e) => setBrandFilter(e.target.value)} className="border rounded-full px-4 py-2 text-sm bg-white">
            <option value="">Tüm Markalar</option>
            {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select value={stockFilter} onChange={(e) => setStockFilter(e.target.value as typeof stockFilter)} className="border rounded-full px-4 py-2 text-sm bg-white">
            <option value="all">Tüm Stok</option>
            <option value="in">Stokta Var</option>
            <option value="out">Stok Yok</option>
          </select>
        </div>
        {showAdv && (
          <div className="grid gap-3 md:grid-cols-4 pt-2 border-t">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)} className="border rounded-full px-4 py-2 text-sm bg-white">
              <option value="all">Tüm Durumlar</option>
              <option value="active">Aktif</option>
              <option value="passive">Pasif</option>
            </select>
            <div className="flex gap-2">
              <input type="number" placeholder="Min Stok" value={minStock} onChange={(e) => setMinStock(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-full" />
              <input type="number" placeholder="Max Stok" value={maxStock} onChange={(e) => setMaxStock(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-full" />
            </div>
            <div className="flex gap-2">
              <input type="number" placeholder="Min Satış ₺" value={minPrice} onChange={(e) => setMinPrice(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-full" />
              <input type="number" placeholder="Max Satış ₺" value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-full" />
            </div>
            <div className="flex gap-2">
              <input type="number" placeholder="Min Alış ₺" value={minAlis} onChange={(e) => setMinAlis(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-full" />
              <input type="number" placeholder="Max Alış ₺" value={maxAlis} onChange={(e) => setMaxAlis(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-full" />
            </div>
            <button onClick={clearFilters} className="text-brand-cta text-sm text-left md:col-span-4 underline">Filtreleri temizle</button>
          </div>
        )}
      </div>

      {selected.size > 0 && (
        <div className="mb-3 bg-brand-ink text-white rounded-2xl p-3 flex items-center justify-between flex-wrap gap-3">
          <span className="text-sm"><strong>{selected.size}</strong> ürün seçildi</span>
          <div className="flex gap-2">
            <button onClick={() => setBulkOpen(true)} className="px-4 py-1.5 rounded-full bg-white text-brand-ink text-xs">Toplu Güncelle</button>
            <button onClick={bulkDelete} className="px-4 py-1.5 rounded-full bg-red-600 text-white text-xs">Toplu Sil</button>
            <button onClick={() => setSelected(new Set())} className="px-4 py-1.5 rounded-full border border-white/30 text-xs">Temizle</button>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh] overflow-y-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase tracking-widest text-muted-foreground border-b bg-brand-ink text-white sticky top-0 z-10">
              <tr className="[&_th]:p-3 [&_th]:font-semibold [&_th]:text-white/90">
                <th className="p-3 w-8">
                  <input type="checkbox" checked={selected.size > 0 && selected.size === filtered.slice(0, 500).length} onChange={selectAll} />
                </th>
                <th>Görsel</th><th>SKU</th><th>Ürün</th><th>Fiyat</th><th>Stok</th><th>Durum</th><th></th>
              </tr>
            </thead>
            <tbody>
              {filtered.slice(0, 500).map((p) => (
                <tr key={p.id} className="border-b last:border-0 hover:bg-brand-sand/10">
                  <td className="p-3"><input type="checkbox" checked={selected.has(p.id)} onChange={() => toggleSel(p.id)} /></td>
                  <td className="p-3"><div className="w-12 h-12 rounded bg-brand-sand/30 flex items-center justify-center overflow-hidden">
                    {p.resimler?.[0] && <img src={cdnImage(p.resimler[0], 120)} loading="lazy" alt="" className="w-full h-full object-contain" />}
                  </div></td>
                  <td className="font-mono text-xs">{p.stok_kodu}</td>
                  <td>{p.urun_adi}</td>
                  <td>{formatTL(Number(p.satis_fiyati))}</td>
                  <td className={p.stok_adedi <= 0 ? "text-red-600 font-semibold" : ""}>{p.stok_adedi}</td>
                  <td>
                    <button onClick={() => toggle(p.id, p.aktif)} className={`px-2 py-1 rounded-full text-xs ${p.aktif ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-600"}`}>
                      {p.aktif ? "Aktif" : "Pasif"}
                    </button>
                  </td>
                  <td className="flex gap-1 p-3">
                    <button onClick={() => setEditing(p)} className="p-2 hover:bg-brand-sand rounded"><Pencil className="w-4 h-4" /></button>
                    <button onClick={() => toggle(p.id, p.aktif)} className="p-2 hover:bg-brand-sand rounded">{p.aktif ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}</button>
                    <button onClick={() => del(p.id)} className="p-2 hover:bg-red-50 text-red-600 rounded"><Trash2 className="w-4 h-4" /></button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {filtered.length > 500 && <p className="p-3 text-xs text-center text-muted-foreground">İlk 500 gösteriliyor — daha spesifik arama yapın</p>}
      </div>

      {(editing || creating) && (
        <ProductForm product={editing} onClose={() => { setEditing(null); setCreating(false); qc.invalidateQueries({ queryKey: ["admin-products"] }); }} />
      )}

      {bulkOpen && (
        <BulkUpdate ids={Array.from(selected)} onClose={() => { setBulkOpen(false); setSelected(new Set()); qc.invalidateQueries({ queryKey: ["admin-products"] }); }} />
      )}
    </div>
  );
}

function BulkUpdate({ ids, onClose }: { ids: string[]; onClose: () => void }) {
  const [mode, setMode] = useState<"price" | "stock" | "discount" | "category" | "variant" | "seo">("price");
  const [val, setVal] = useState<string>("");
  const [busy, setBusy] = useState(false);
  const { data: cats = [] } = useCategories();
  const [catIds, setCatIds] = useState<Set<string>>(new Set());
  const [setPrimary, setSetPrimary] = useState(true);
  const [seo, setSeo] = useState({ title: "", desc: "", keywords: "" });


  const toggleCat = (id: string) => {
    const next = new Set(catIds);
    next.has(id) ? next.delete(id) : next.add(id);
    setCatIds(next);
  };

  const applyCategories = async () => {
    if (catIds.size === 0) return toast.error("En az bir kategori seçin");
    const rows = ids.flatMap((pid) => Array.from(catIds).map((cid) => ({ product_id: pid, category_id: cid })));
    const { error } = await supabase.from("product_categories").upsert(rows, { onConflict: "product_id,category_id", ignoreDuplicates: true });
    if (error) throw error;
    if (setPrimary) {
      const primary = Array.from(catIds)[0];
      const { error: e2 } = await supabase.from("products").update({ kategori_id: primary }).in("id", ids);
      if (e2) throw e2;
    }
    toast.success(`${ids.length} ürün ${catIds.size} kategoriye eklendi`);
  };

  const applyVariantGroup = async () => {
    if (ids.length < 2) return toast.error("En az 2 ürün seçin");
    const { data } = await supabase.from("products").select("id, variant_group_id").in("id", ids);
    const existing = (data ?? []).find((r) => r.variant_group_id)?.variant_group_id as string | undefined;
    const gid = existing ?? (globalThis.crypto?.randomUUID?.() ?? `vg-${Date.now()}`);
    const { error } = await supabase.from("products").update({ variant_group_id: gid }).in("id", ids);
    if (error) throw error;
    toast.success(`${ids.length} ürün varyasyon olarak bağlandı`);
  };

  const applySeo = async () => {
    if (!seo.title.trim() && !seo.desc.trim() && !seo.keywords.trim()) return toast.error("En az bir SEO alanı doldurun");
    const { data } = await supabase.from("products").select("id, urun_adi").in("id", ids);
    for (const row of data ?? []) {
      const fill = (t: string) => t.replace(/\{ad\}/g, row.urun_adi as string).trim();
      const payload: { seo_title?: string; seo_description?: string; seo_keywords?: string } = {};
      if (seo.title.trim()) payload.seo_title = fill(seo.title).slice(0, 70);
      if (seo.desc.trim()) payload.seo_description = fill(seo.desc).slice(0, 300);
      if (seo.keywords.trim()) payload.seo_keywords = fill(seo.keywords);
      await supabase.from("products").update(payload).eq("id", row.id);

    }
    toast.success(`${ids.length} ürünün meta etiketleri güncellendi`);
  };

  const apply = async () => {
    setBusy(true);
    try {
      if (mode === "category") {
        await applyCategories();
      } else if (mode === "variant") {
        await applyVariantGroup();
      } else if (mode === "seo") {
        await applySeo();
      } else {

        const num = Number(val);
        if (Number.isNaN(num) || val === "") return toast.error("Geçerli sayı girin");
        if (mode === "stock") {
          await supabase.from("products").update({ stok_adedi: num }).in("id", ids);
        } else if (mode === "price") {
          await supabase.from("products").update({ satis_fiyati: num }).in("id", ids);
        } else {
          const { data } = await supabase.from("products").select("id, liste_fiyati").in("id", ids);
          for (const row of data ?? []) {
            const yeni = Math.round(Number(row.liste_fiyati) * (1 - num / 100));
            await supabase.from("products").update({ satis_fiyati: yeni }).eq("id", row.id);
          }
        }
        toast.success(`${ids.length} ürün güncellendi`);
      }
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Hata");
    } finally { setBusy(false); }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b">
          <h2 className="font-display text-2xl">Toplu Güncelle ({ids.length})</h2>
          <button onClick={onClose}><X className="w-5 h-5" /></button>
        </div>
        <div className="p-5 space-y-4 overflow-y-auto">
          <div className="flex gap-2 flex-wrap">
            {([
              ["price", "Fiyat"], ["stock", "Stok"], ["discount", "İndirim %"],
              ["category", "Kategoriye Ekle"], ["variant", "Varyasyon Bağla"], ["seo", "SEO / Meta"],
            ] as const).map(([k, label]) => (
              <button key={k} onClick={() => setMode(k)} className={`px-3 py-2 rounded-full text-sm border ${mode === k ? "bg-brand-ink text-white border-brand-ink" : ""}`}>{label}</button>
            ))}
          </div>

          {mode === "category" ? (
            <div className="space-y-3">
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Kategoriler</p>
              <div className="border rounded-xl divide-y max-h-60 overflow-y-auto">
                {cats.map((c) => (
                  <label key={c.id} className="flex items-center gap-3 px-3 py-2 text-sm cursor-pointer hover:bg-brand-sand/20">
                    <input type="checkbox" checked={catIds.has(c.id)} onChange={() => toggleCat(c.id)} />
                    {c.name}
                  </label>
                ))}
              </div>
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                <input type="checkbox" checked={setPrimary} onChange={(e) => setSetPrimary(e.target.checked)} />
                Seçilen ilk kategoriyi ana kategori yap
              </label>
            </div>
          ) : mode === "variant" ? (
            <p className="text-sm text-muted-foreground">
              Seçili {ids.length} ürün aynı varyasyon grubuna bağlanır (farklı renk / model). Ürün sayfasında birbirlerine geçiş seçenekleri olarak görünürler.
            </p>
          ) : mode === "seo" ? (
            <div className="space-y-3">
              <p className="text-xs text-muted-foreground">
                <strong>{"{ad}"}</strong> yazdığınız yere ürün adı otomatik yerleşir. Boş bıraktığınız alanlar değiştirilmez.
              </p>
              <label className="block">
                <span className="text-xs uppercase tracking-widest text-muted-foreground">Meta Başlık</span>
                <input value={seo.title} onChange={(e) => setSeo({ ...seo, title: e.target.value })} placeholder="{ad} Klipsli Güneş Gözlüğü | Alpottica Istanbul" className="w-full border rounded-xl px-3 py-2 mt-1 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-widest text-muted-foreground">Meta Açıklama</span>
                <textarea rows={3} value={seo.desc} onChange={(e) => setSeo({ ...seo, desc: e.target.value })} placeholder="{ad} modelini Alpottica Istanbul güvencesiyle kapıda ödeme ile sipariş verin." className="w-full border rounded-xl px-3 py-2 mt-1 text-sm" />
              </label>
              <label className="block">
                <span className="text-xs uppercase tracking-widest text-muted-foreground">Anahtar Kelimeler</span>
                <input value={seo.keywords} onChange={(e) => setSeo({ ...seo, keywords: e.target.value })} placeholder="klipsli güneş gözlüğü, alpottica, {ad}" className="w-full border rounded-xl px-3 py-2 mt-1 text-sm" />
              </label>
            </div>
          ) : (

            <label className="block">
              <span className="text-xs uppercase tracking-widest text-muted-foreground">
                {mode === "price" ? "Yeni Satış Fiyatı (TL)" : mode === "stock" ? "Yeni Stok Adedi" : "İndirim Oranı (%)"}
              </span>
              <input type="number" value={val} onChange={(e) => setVal(e.target.value)} className="w-full border rounded-xl px-3 py-2 mt-1" />
            </label>
          )}
        </div>
        <div className="p-5 border-t flex justify-end gap-3">
          <button onClick={onClose} className="px-5 py-2 rounded-full border">İptal</button>
          <button disabled={busy} onClick={apply} className="px-5 py-2 rounded-full bg-brand-ink text-white disabled:opacity-60">
            {busy ? "..." : "Uygula"}
          </button>
        </div>
      </div>
    </div>
  );
}


type TabKey =
  | "info" | "stock" | "price" | "discount" | "showcase" | "seo" | "images"
  | "category" | "links" | "variants" | "attrs" | "notify" | "orders" | "moves" | "shelves" | "reviews";

const TABS: { key: TabKey; label: string }[] = [
  { key: "info", label: "Ürün Bilgileri" },
  { key: "stock", label: "Stok Bilgileri" },
  { key: "price", label: "Fiyat Bilgileri" },
  { key: "discount", label: "İndirimler" },
  { key: "showcase", label: "Vitrin Bilgileri" },
  { key: "seo", label: "Seo Bilgileri" },
  { key: "images", label: "Ürün Resimleri" },
  { key: "category", label: "Kategori / Marka" },
  { key: "links", label: "Ürün Bağlantıları" },
  { key: "variants", label: "Ürün Varyasyonları" },
  { key: "attrs", label: "Ürün Özellikleri" },
  { key: "notify", label: "Gelince Haber Ver" },
  { key: "orders", label: "Bulunduğu Siparişler" },
  { key: "moves", label: "Stok Hareketleri" },
  { key: "shelves", label: "Bulunduğu Raflar" },
  { key: "reviews", label: "Ürün Yorumları" },
];

function ProductForm({ product, onClose }: { product: P | null; onClose: () => void }) {
  const isNew = !product;
  const { data: cats = [] } = useCategories();
  const { data: brands = [] } = useBrands();
  const { data: attrs = [] } = useAttributes();
  const qc = useQueryClient();

  const [tab, setTab] = useState<TabKey>(TABS[0].key);
  const [form, setForm] = useState({
    stok_kodu: product?.stok_kodu ?? "",
    urun_adi: product?.urun_adi ?? "",
    aciklama: product?.aciklama ?? "",
    stok_adedi: product?.stok_adedi ?? 0,
    alis_fiyati: Number(product?.alis_fiyati ?? 0),
    liste_fiyati: Number(product?.liste_fiyati ?? 0),
    satis_fiyati: Number(product?.satis_fiyati ?? 0),
    resimler: product?.resimler ?? [],
    etiketler: (product?.etiketler ?? []).join(", "),
    slug: product?.slug ?? "",
    aktif: product?.aktif ?? true,
    kategori_id: product?.kategori_id ?? "",
    marka_id: product?.marka_id ?? "",
    model_kodu: product?.model_kodu ?? "",
    barkod: product?.barkod ?? "",
    variant_group_id: product?.variant_group_id ?? "",
    ozellikler: (product?.ozellikler ?? {}) as Record<string, string>,
    seo_title: (product as unknown as { seo_title?: string | null })?.seo_title ?? "",
    seo_description: (product as unknown as { seo_description?: string | null })?.seo_description ?? "",
    seo_keywords: (product as unknown as { seo_keywords?: string | null })?.seo_keywords ?? "",
  });
  const [categoryIds, setCategoryIds] = useState<string[]>([]);
  const [catsLoaded, setCatsLoaded] = useState(false);

  useEffect(() => {
    if (!product) { setCatsLoaded(true); return; }
    let cancel = false;
    (async () => {
      const { data } = await supabase.from("product_categories").select("category_id").eq("product_id", product.id);
      if (cancel) return;
      const ids = (data ?? []).map((r) => r.category_id as string);
      const merged = Array.from(new Set([product.kategori_id, ...ids].filter(Boolean) as string[]));
      setCategoryIds(merged);
      setCatsLoaded(true);
    })();
    return () => { cancel = true; };
  }, [product]);
  const [busy, setBusy] = useState(false);

  const buildPayload = () => ({
    stok_kodu: form.stok_kodu,
    urun_adi: form.urun_adi,
    aciklama: form.aciklama || null,
    stok_adedi: Number(form.stok_adedi),
    alis_fiyati: Number(form.alis_fiyati),
    liste_fiyati: Number(form.liste_fiyati),
    satis_fiyati: Number(form.satis_fiyati),
    resimler: form.resimler,
    etiketler: form.etiketler.split(",").map((s) => s.trim()).filter(Boolean),
    slug: form.slug || form.stok_kodu.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    aktif: form.aktif,
    kategori_id: categoryIds[0] ?? (form.kategori_id || null),
    marka_id: form.marka_id || null,
    ozellikler: form.ozellikler,
    model_kodu: form.model_kodu || null,
    barkod: form.barkod || null,
    variant_group_id: form.variant_group_id || null,
    seo_title: form.seo_title || null,
    seo_description: form.seo_description || null,
    seo_keywords: form.seo_keywords || null,
  });

  const syncCategories = async (productId: string) => {
    await supabase.from("product_categories").delete().eq("product_id", productId);
    if (categoryIds.length) {
      await supabase.from("product_categories").insert(
        categoryIds.map((cid) => ({ product_id: productId, category_id: cid }))
      );
    }
  };

  const save = async (keepOpen = false) => {
    setBusy(true);
    const payload = buildPayload();
    let productId = product?.id;
    if (isNew) {
      const { data, error } = await supabase.from("products").insert(payload).select("id").single();
      if (error) { setBusy(false); return toast.error(error.message); }
      productId = data?.id;
    } else {
      const { error } = await supabase.from("products").update(payload).eq("id", product!.id);
      if (error) { setBusy(false); return toast.error(error.message); }
    }
    if (productId) await syncCategories(productId);
    setBusy(false);
    toast.success(isNew ? "Eklendi" : "Güncellendi");
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    if (!keepOpen) onClose();
  };

  const duplicate = async () => {
    if (!product) return;
    const payload = { ...buildPayload(), stok_kodu: `${form.stok_kodu}-KOPYA`, slug: `${form.slug}-kopya` };
    const { error } = await supabase.from("products").insert(payload);
    if (error) return toast.error(error.message);
    toast.success("Kopyalandı");
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    onClose();
  };

  const remove = async () => {
    if (!product || !confirm("Ürün silinsin mi?")) return;
    const { error } = await supabase.from("products").delete().eq("id", product.id);
    if (error) return toast.error(error.message);
    toast.success("Silindi");
    qc.invalidateQueries({ queryKey: ["admin-products"] });
    onClose();
  };

  const stockAdjust = async () => {
    const raw = prompt("Stok değişimi (örn: +5 veya -3):", "+1");
    if (!raw) return;
    const delta = Number(raw);
    if (Number.isNaN(delta)) return toast.error("Geçerli sayı girin");
    setForm({ ...form, stok_adedi: Math.max(0, Number(form.stok_adedi) + delta) });
  };

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-2 sm:p-4">
      <div className="bg-brand-sand/30 rounded-2xl w-full max-w-6xl h-[95vh] max-h-[95vh] flex flex-col overflow-hidden">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-3 sm:p-4 border-b bg-white">
          <div>
            <p className="text-[11px] tracking-widest text-muted-foreground uppercase">Katalog · Ürünler</p>
            <h2 className="font-display text-2xl text-brand-ink">{isNew ? "Yeni Ürün" : form.urun_adi || "Ürün Düzenle"}</h2>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            {product && (
              <a href={`/urun/${product.slug}`} target="_blank" rel="noreferrer" className="admin-btn-outline"><ExternalLink className="w-3.5 h-3.5" /> Ön İzleme</a>
            )}
            <button onClick={stockAdjust} className="admin-btn-outline"><PackagePlus className="w-3.5 h-3.5" /> Stok Ekle / Çıkar</button>
            {product && <button onClick={duplicate} className="admin-btn-outline"><Copy className="w-3.5 h-3.5" /> Ürünü Kopyala</button>}
            <button disabled={busy} onClick={() => save(false)} className="admin-btn-primary"><Save className="w-3.5 h-3.5" /> Kaydet</button>
            <button disabled={busy} onClick={() => save(true)} className="admin-btn-primary">Kaydet ve Devam Et</button>
            {product && <button onClick={remove} className="admin-btn-danger"><Trash2 className="w-3.5 h-3.5" /> Sil</button>}
            <button onClick={() => window.print()} className="admin-btn-outline"><Printer className="w-3.5 h-3.5" /> Yazdır</button>
            <button onClick={onClose} className="p-2 hover:bg-brand-sand rounded"><X className="w-5 h-5" /></button>
          </div>
        </div>

        <div className="flex flex-col lg:flex-row flex-1 min-h-0 overflow-hidden">
          <aside className="w-full lg:w-60 shrink-0 bg-white border-b lg:border-b-0 lg:border-r overflow-x-auto lg:overflow-y-auto no-scrollbar">
            <nav className="flex lg:block py-1 lg:py-2">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`w-full whitespace-nowrap text-left px-4 py-2.5 text-sm border-b-4 lg:border-b-0 lg:border-l-4 transition ${
                    tab === t.key
                      ? "border-brand-cta bg-brand-sand/40 text-brand-ink font-semibold"
                      : "border-transparent text-muted-foreground hover:bg-brand-sand/20"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </nav>
          </aside>

          <div className="flex-1 min-w-0 overflow-y-auto p-4 sm:p-6 bg-white">
            {tab === "info" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <F label="Stok Kodu"><input value={form.stok_kodu} onChange={(e) => setForm({ ...form, stok_kodu: e.target.value })} className="input" /></F>
                <F label="Model Kodu"><input value={form.model_kodu} onChange={(e) => setForm({ ...form, model_kodu: e.target.value })} className="input" /></F>
                <F label="Barkod"><input value={form.barkod} onChange={(e) => setForm({ ...form, barkod: e.target.value })} className="input" /></F>
                <F label="Slug"><input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} className="input" /></F>
                <F label="Ürün Adı" className="sm:col-span-2"><input value={form.urun_adi} onChange={(e) => setForm({ ...form, urun_adi: e.target.value })} className="input" /></F>
                <F label="Açıklama" className="sm:col-span-2"><textarea rows={5} value={form.aciklama} onChange={(e) => setForm({ ...form, aciklama: e.target.value })} className="input" /></F>
                <F label="Etiketler (virgülle)" className="sm:col-span-2"><input value={form.etiketler} onChange={(e) => setForm({ ...form, etiketler: e.target.value })} className="input" /></F>
                <F label="Durum" className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2"><input type="checkbox" checked={form.aktif} onChange={(e) => setForm({ ...form, aktif: e.target.checked })} /> Aktif</label>
                </F>
              </div>
            )}

            {tab === "stock" && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md">
                <F label="Stok Adedi"><input type="number" value={form.stok_adedi} onChange={(e) => setForm({ ...form, stok_adedi: Number(e.target.value) })} className="input" /></F>
              </div>
            )}

            {tab === "price" && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <F label="Alış Fiyatı"><input type="number" step="0.01" value={form.alis_fiyati} onChange={(e) => setForm({ ...form, alis_fiyati: Number(e.target.value) })} className="input" /></F>
                <F label="Liste Fiyatı"><input type="number" step="0.01" value={form.liste_fiyati} onChange={(e) => setForm({ ...form, liste_fiyati: Number(e.target.value) })} className="input" /></F>
                <F label="Satış Fiyatı"><input type="number" step="0.01" value={form.satis_fiyati} onChange={(e) => setForm({ ...form, satis_fiyati: Number(e.target.value) })} className="input" /></F>
              </div>
            )}

            {tab === "images" && (
              <ImageUploader bucket="product-images" value={form.resimler} onChange={(urls) => setForm({ ...form, resimler: urls })} />
            )}

            {tab === "category" && (
              <div className="space-y-5">
                <F label="Kategoriler (birden fazla seçilebilir)">
                  {!catsLoaded ? (
                    <p className="text-sm text-muted-foreground">Yükleniyor…</p>
                  ) : (
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-72 overflow-y-auto border rounded-xl p-3 bg-white">
                      {cats.map((c) => {
                        const checked = categoryIds.includes(c.id);
                        return (
                          <label key={c.id} className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer text-sm ${checked ? "bg-brand-sand/50" : "hover:bg-brand-sand/20"}`}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) => {
                                setCategoryIds((prev) =>
                                  e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id)
                                );
                              }}
                            />
                            <span>{c.name}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <p className="text-xs text-muted-foreground mt-2">İlk seçilen kategori ana kategori olarak kaydedilir.</p>
                </F>
                <F label="Marka" className="max-w-sm">
                  <select value={form.marka_id} onChange={(e) => setForm({ ...form, marka_id: e.target.value })} className="input">
                    <option value="">—</option>
                    {brands.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                  </select>
                </F>
              </div>
            )}

            {tab === "attrs" && (
              <AttrsTab
                attrs={attrs}
                value={form.ozellikler}
                onChange={(oz) => setForm({ ...form, ozellikler: oz })}
              />
            )}

            {tab === "variants" && (
              <VariantsTab
                productId={product?.id ?? null}
                groupId={form.variant_group_id}
                onGroupIdChange={(id: string) => setForm({ ...form, variant_group_id: id })}
              />
            )}

            {tab === "seo" && (
              <div className="space-y-4 max-w-2xl">
                <p className="text-sm text-muted-foreground">
                  Boş bırakılırsa ürün adı ve fiyatından otomatik SEO metni üretilir.
                </p>
                <F label="SEO Başlığı (60 karakter önerilir)">
                  <input value={form.seo_title} onChange={(e) => setForm({ ...form, seo_title: e.target.value })} className="input" placeholder={`${form.urun_adi} | Alpottica Istanbul`} />
                  <span className="text-xs text-muted-foreground">{form.seo_title.length} karakter</span>
                </F>
                <F label="Meta Açıklama (160 karakter önerilir)">
                  <textarea rows={3} value={form.seo_description} onChange={(e) => setForm({ ...form, seo_description: e.target.value })} className="input" />
                  <span className="text-xs text-muted-foreground">{form.seo_description.length} karakter</span>
                </F>
                <F label="Anahtar Kelimeler (virgülle)">
                  <input value={form.seo_keywords} onChange={(e) => setForm({ ...form, seo_keywords: e.target.value })} className="input" placeholder="alpottica, klipsli gözlük, güneş gözlüğü" />
                </F>
              </div>
            )}

            {tab === "moves" && <StockMovesTab productId={product?.id ?? null} />}

            {tab === "orders" && <ProductOrdersTab productId={product?.id ?? null} />}

            {["discount","showcase","links","notify","shelves","reviews"].includes(tab) && (
              <div className="text-sm text-muted-foreground italic border rounded-xl p-8 text-center">
                Bu sekme yakında aktif olacak.
              </div>
            )}

          </div>
        </div>
      </div>
      <style>{`
        .input { width: 100%; border: 1px solid #e5e5e5; border-radius: 10px; padding: 8px 12px; font-size: 14px; background: white; }
        .admin-btn-outline { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; border: 1px solid #d4d4d4; font-size: 12px; background: white; }
        .admin-btn-primary { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: #0a0a0a; color: white; font-size: 12px; }
        .admin-btn-primary:disabled { opacity: 0.6; }
        .admin-btn-danger { display: inline-flex; align-items: center; gap: 6px; padding: 6px 12px; border-radius: 999px; background: #dc2626; color: white; font-size: 12px; }
      `}</style>
    </div>
  );
}

function AttrsTab({
  attrs, value, onChange,
}: {
  attrs: { id: string; ad: string; slug: string; degerler: string[]; filterable: boolean; show_in_detail: boolean; sira: number }[];
  value: Record<string, string>;
  onChange: (v: Record<string, string>) => void;
}) {
  const [newSlug, setNewSlug] = useState("");
  const [newVal, setNewVal] = useState("");
  const norm = (s: string) =>
    s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const attrByKey = new Map<string, typeof attrs[number]>();
  for (const a of attrs) {
    attrByKey.set(norm(a.slug), a);
    attrByKey.set(norm(a.ad), a);
  }
  const rows = Object.entries(value)
    .filter(([, v]) => v != null && String(v).trim() !== "")
    .map(([k, v]) => ({ key: k, attr: attrByKey.get(norm(k)) ?? null, val: String(v) }));

  const del = (key: string) => {
    const next = { ...value };
    delete next[key];
    onChange(next);
  };


  const add = () => {
    if (!newSlug || !newVal) return toast.error("Özellik ve değer seçin");
    onChange({ ...value, [newSlug]: newVal });
    setNewSlug(""); setNewVal("");
  };

  const chosenAttr = attrs.find((a) => a.slug === newSlug);

  return (
    <div>
      <div className="border rounded-xl overflow-hidden mb-6">
        <table className="w-full text-sm">
          <thead className="bg-brand-sand/40 text-xs uppercase tracking-widest text-muted-foreground text-left">
            <tr>
              <th className="p-3">Özellik</th><th>Değer</th>
              <th className="text-center">Filtre</th>
              <th className="text-center">Detayda Göster</th>
              <th className="text-center">Sıra</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={6} className="p-6 text-center text-muted-foreground italic">Henüz özellik eklenmedi.</td></tr>
            )}
            {rows.map(({ key, attr, val }) => (
              <tr key={key} className="border-t">
                <td className="p-3 font-medium">
                  {attr?.ad ?? key}
                  {!attr && <span className="ml-2 text-[10px] text-amber-600 uppercase tracking-widest">Eşleşmedi</span>}
                </td>
                <td>{val}</td>
                <td className="text-center">{attr?.filterable ? "✓" : "—"}</td>
                <td className="text-center">{attr?.show_in_detail ? "✓" : "—"}</td>
                <td className="text-center">{attr?.sira ?? "—"}</td>
                <td className="p-3 text-right">
                  <button onClick={() => del(key)} className="p-1.5 rounded hover:bg-red-50 text-red-600"><Trash2 className="w-4 h-4" /></button>
                </td>
              </tr>
            ))}

          </tbody>
        </table>
      </div>

      <div className="border rounded-xl p-4 bg-brand-sand/20">
        <p className="text-sm font-semibold mb-3 text-brand-ink">Ürün Özelliği Ekleyin</p>
        <div className="grid grid-cols-1 md:grid-cols-[1fr_1fr_auto_auto_auto_auto] gap-3 items-end">
          <F label="Özellik">
            <select value={newSlug} onChange={(e) => { setNewSlug(e.target.value); setNewVal(""); }} className="input">
              <option value="">— Seçin —</option>
              {attrs.map((a) => <option key={a.slug} value={a.slug}>{a.ad}</option>)}
            </select>
          </F>
          <F label="Değer">
            {chosenAttr && chosenAttr.degerler.length > 0 ? (
              <select value={newVal} onChange={(e) => setNewVal(e.target.value)} className="input">
                <option value="">— Seçin —</option>
                {chosenAttr.degerler.map((v) => <option key={v} value={v}>{v}</option>)}
              </select>
            ) : (
              <input value={newVal} onChange={(e) => setNewVal(e.target.value)} className="input" placeholder="Değer" />
            )}
          </F>
          <div className="text-xs text-center text-muted-foreground pb-2">
            <div>Filtre</div>
            <div className="text-brand-ink font-semibold">{chosenAttr?.filterable ? "Evet" : "—"}</div>
          </div>
          <div className="text-xs text-center text-muted-foreground pb-2">
            <div>Detay</div>
            <div className="text-brand-ink font-semibold">{chosenAttr?.show_in_detail ? "Evet" : "—"}</div>
          </div>
          <div className="text-xs text-center text-muted-foreground pb-2">
            <div>Sıra</div>
            <div className="text-brand-ink font-semibold">{chosenAttr?.sira ?? "—"}</div>
          </div>
          <button onClick={add} className="admin-btn-primary h-10"><Plus className="w-4 h-4" /> Ekle</button>
        </div>
        <p className="text-[11px] text-muted-foreground mt-3">Filtre / Detay / Sıra ayarları, "Ürün Özellikleri" sekmesinden yönetilir.</p>
      </div>
    </div>
  );
}

function F({ label, children, className = "" }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label className="block text-[11px] uppercase tracking-widest text-muted-foreground mb-1">{label}</label>
      {children}
    </div>
  );
}

function VariantsTab({ productId, groupId, onGroupIdChange }: { productId: string | null; groupId: string; onGroupIdChange: (id: string) => void }) {
  const [siblings, setSiblings] = useState<{ id: string; urun_adi: string; stok_kodu: string; resimler: string[] | null; slug: string }[]>([]);
  const [search, setSearch] = useState("");
  const [results, setResults] = useState<{ id: string; urun_adi: string; stok_kodu: string; resimler: string[] | null; variant_group_id: string | null }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      if (!groupId) { setSiblings([]); return; }
      const { data } = await supabase
        .from("products")
        .select("id, urun_adi, stok_kodu, resimler, slug")
        .eq("variant_group_id", groupId);
      setSiblings((data ?? []) as typeof siblings);
    })();
  }, [groupId, productId]);

  const runSearch = async () => {
    if (!search.trim()) return;
    const { data } = await supabase
      .from("products")
      .select("id, urun_adi, stok_kodu, resimler, variant_group_id")
      .or(`urun_adi.ilike.%${search}%,stok_kodu.ilike.%${search}%`)
      .neq("id", productId ?? "00000000-0000-0000-0000-000000000000")
      .limit(20);
    setResults((data ?? []) as typeof results);
  };

  const linkTo = async (otherId: string, otherGroupId: string | null) => {
    if (!productId) return toast.error("Önce ürünü kaydedin");
    setBusy(true);
    try {
      // Determine the target group id: use current one, or the other's, or generate a new one.
      let target = groupId || otherGroupId;
      if (!target) {
        target = crypto.randomUUID();
      }
      await supabase.from("products").update({ variant_group_id: target }).eq("id", productId);
      await supabase.from("products").update({ variant_group_id: target }).eq("id", otherId);
      // If other belonged to a different group, migrate its whole group into ours
      if (otherGroupId && otherGroupId !== target) {
        await supabase.from("products").update({ variant_group_id: target }).eq("variant_group_id", otherGroupId);
      }
      onGroupIdChange(target);
      toast.success("Bağlandı");
      setSearch(""); setResults([]);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Hata");
    } finally { setBusy(false); }
  };

  const unlink = async (otherId: string) => {
    if (!confirm("Bu ürünün varyasyon bağı kaldırılsın mı?")) return;
    await supabase.from("products").update({ variant_group_id: null }).eq("id", otherId);
    if (otherId === productId) onGroupIdChange("");
    setSiblings((s) => s.filter((x) => x.id !== otherId));
  };

  return (
    <div className="space-y-6">
      <div className="border rounded-2xl p-5 bg-white">
        <div className="flex items-center justify-between mb-4">
          <div>
            <p className="font-semibold text-brand-ink">Bağlı Varyasyonlar</p>
            <p className="text-xs text-muted-foreground">Aynı gruba dâhil ürünler, ürün detay sayfasında renk/model seçenekleri olarak görüntülenir.</p>
          </div>
          {groupId && <code className="text-[10px] text-muted-foreground">grup: {groupId.slice(0, 8)}</code>}
        </div>
        {siblings.length === 0 ? (
          <p className="text-sm text-muted-foreground italic">Henüz bağlı ürün yok.</p>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {siblings.map((s) => (
              <div key={s.id} className={`border rounded-xl p-3 flex gap-3 items-center ${s.id === productId ? "border-brand-ink bg-brand-sand/30" : ""}`}>
                <div className="w-14 h-14 bg-brand-sand/40 rounded shrink-0 overflow-hidden">
                  {s.resimler?.[0] && <img src={cdnImage(s.resimler[0], 120)} loading="lazy" className="w-full h-full object-contain" alt="" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{s.urun_adi}</p>
                  <p className="text-[11px] font-mono text-muted-foreground">{s.stok_kodu}</p>
                </div>
                <button onClick={() => unlink(s.id)} className="text-red-600 p-1.5 rounded hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="border rounded-2xl p-5 bg-white">
        <p className="font-semibold text-brand-ink mb-3">Ürün Bağla</p>
        <div className="flex gap-2 mb-4">
          <input value={search} onChange={(e) => setSearch(e.target.value)} onKeyDown={(e) => e.key === "Enter" && runSearch()} placeholder="Ürün adı veya stok kodu ara..." className="flex-1 border rounded-full px-4 py-2 text-sm" />
          <button onClick={runSearch} className="admin-btn-primary">Ara</button>
        </div>
        {results.length > 0 && (
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
            {results.map((r) => (
              <button key={r.id} disabled={busy} onClick={() => linkTo(r.id, r.variant_group_id)} className="border rounded-xl p-3 flex gap-3 items-center text-left hover:border-brand-ink transition disabled:opacity-50">
                <div className="w-12 h-12 bg-brand-sand/40 rounded shrink-0 overflow-hidden">
                  {r.resimler?.[0] && <img src={cdnImage(r.resimler[0], 120)} loading="lazy" className="w-full h-full object-contain" alt="" />}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm truncate">{r.urun_adi}</p>
                  <p className="text-[11px] font-mono text-muted-foreground">{r.stok_kodu}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

type Move = { id: string; tip: string; miktar: number; onceki: number; sonraki: number; aciklama: string | null; created_at: string };

const MOVE_LABEL: Record<string, string> = { giris: "Giriş", cikis: "Çıkış", guncelleme: "Güncelleme" };

function StockMovesTab({ productId }: { productId: string | null }) {
  const [tip, setTip] = useState<"all" | "giris" | "cikis">("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [minQty, setMinQty] = useState("");

  const { data: moves = [], isLoading } = useQuery({
    queryKey: ["stock-moves", productId],
    enabled: !!productId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("stock_movements")
        .select("id,tip,miktar,onceki,sonraki,aciklama,created_at")
        .eq("product_id", productId!)
        .order("created_at", { ascending: false })
        .limit(500);
      if (error) throw error;
      return (data ?? []) as Move[];
    },
  });

  const rows = useMemo(() => {
    const min = minQty === "" ? null : Number(minQty);
    return moves.filter((m) => {
      if (tip !== "all" && m.tip !== tip) return false;
      if (from && new Date(m.created_at) < new Date(`${from}T00:00:00`)) return false;
      if (to) { const end = new Date(`${to}T00:00:00`); end.setDate(end.getDate() + 1); if (new Date(m.created_at) >= end) return false; }
      if (min != null && Math.abs(m.miktar) < min) return false;
      return true;
    });
  }, [moves, tip, from, to, minQty]);

  if (!productId) return <p className="text-sm text-muted-foreground italic">Stok hareketleri ürün kaydedildikten sonra görünür.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <select value={tip} onChange={(e) => setTip(e.target.value as typeof tip)} className="border rounded-full px-3 py-2 text-sm bg-white">
          <option value="all">Tüm İşlemler</option>
          <option value="giris">Stok Girişi</option>
          <option value="cikis">Stok Çıkışı</option>
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="border rounded-full px-3 py-2 text-sm" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="border rounded-full px-3 py-2 text-sm" />
        <input type="number" min={0} placeholder="Min. miktar" value={minQty} onChange={(e) => setMinQty(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-32" />
        <button onClick={() => { setTip("all"); setFrom(""); setTo(""); setMinQty(""); }} className="text-xs underline text-brand-cta">Temizle</button>
      </div>

      <div className="border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-brand-sand/40 text-xs uppercase tracking-widest text-muted-foreground text-left">
            <tr><th className="p-3">Tarih</th><th>İşlem</th><th className="text-right">Değişim</th><th className="text-right">Önceki</th><th className="text-right">Sonraki</th><th>Açıklama</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Yükleniyor…</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground italic">Kayıt bulunamadı.</td></tr>}
            {rows.map((m) => (
              <tr key={m.id} className="border-t">
                <td className="p-3 whitespace-nowrap">{new Date(m.created_at).toLocaleString("tr-TR")}</td>
                <td>
                  <span className={`px-2 py-1 rounded-full text-xs ${m.miktar >= 0 ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                    {MOVE_LABEL[m.tip] ?? m.tip}
                  </span>
                </td>
                <td className={`text-right font-semibold ${m.miktar >= 0 ? "text-green-700" : "text-red-600"}`}>{m.miktar > 0 ? `+${m.miktar}` : m.miktar}</td>
                <td className="text-right">{m.onceki}</td>
                <td className="text-right">{m.sonraki}</td>
                <td className="text-muted-foreground">{m.aciklama ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{rows.length} kayıt gösteriliyor.</p>
    </div>
  );
}

type OrderRow = { id: string; adet: number; birim_fiyat: number; order: { id: string; durum: string; created_at: string; ad_soyad: string; toplam: number } | null };

function ProductOrdersTab({ productId }: { productId: string | null }) {
  const [durum, setDurum] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [no, setNo] = useState("");

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["product-orders", productId],
    enabled: !!productId,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("order_items")
        .select("id,adet,birim_fiyat,order:orders(id,durum,created_at,ad_soyad,toplam)")
        .eq("product_id", productId!)
        .limit(500);
      if (error) throw error;
      return (data ?? []) as unknown as OrderRow[];
    },
  });

  const statuses = useMemo(() => Array.from(new Set(items.map((i) => i.order?.durum).filter(Boolean) as string[])), [items]);

  const rows = useMemo(() => {
    const q = no.trim().toLowerCase();
    return items
      .filter((i) => {
        const o = i.order;
        if (!o) return false;
        if (durum !== "all" && o.durum !== durum) return false;
        if (q && !o.id.toLowerCase().includes(q)) return false;
        if (from && new Date(o.created_at) < new Date(`${from}T00:00:00`)) return false;
        if (to) { const end = new Date(`${to}T00:00:00`); end.setDate(end.getDate() + 1); if (new Date(o.created_at) >= end) return false; }
        return true;
      })
      .sort((a, b) => new Date(b.order!.created_at).getTime() - new Date(a.order!.created_at).getTime());
  }, [items, durum, from, to, no]);

  const totalQty = rows.reduce((s, r) => s + r.adet, 0);

  if (!productId) return <p className="text-sm text-muted-foreground italic">Siparişler ürün kaydedildikten sonra görünür.</p>;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 items-center">
        <select value={durum} onChange={(e) => setDurum(e.target.value)} className="border rounded-full px-3 py-2 text-sm bg-white">
          <option value="all">Tüm Durumlar</option>
          {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="border rounded-full px-3 py-2 text-sm" />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="border rounded-full px-3 py-2 text-sm" />
        <input placeholder="Sipariş no" value={no} onChange={(e) => setNo(e.target.value)} className="border rounded-full px-3 py-2 text-sm w-40" />
        <button onClick={() => { setDurum("all"); setFrom(""); setTo(""); setNo(""); }} className="text-xs underline text-brand-cta">Temizle</button>
      </div>

      <div className="border rounded-xl overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-brand-sand/40 text-xs uppercase tracking-widest text-muted-foreground text-left">
            <tr><th className="p-3">Sipariş No</th><th>Tarih</th><th>Müşteri</th><th>Durum</th><th className="text-right">Adet</th><th className="text-right">Birim Fiyat</th></tr>
          </thead>
          <tbody>
            {isLoading && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground">Yükleniyor…</td></tr>}
            {!isLoading && rows.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted-foreground italic">Bu ürün henüz siparişe girmemiş.</td></tr>}
            {rows.map((r) => (
              <tr key={r.id} className="border-t">
                <td className="p-3 font-mono text-xs">#{r.order!.id.slice(0, 8)}</td>
                <td className="whitespace-nowrap">{new Date(r.order!.created_at).toLocaleDateString("tr-TR")}</td>
                <td>{r.order!.ad_soyad}</td>
                <td><span className="px-2 py-1 bg-brand-sand rounded-full text-xs">{r.order!.durum}</span></td>
                <td className="text-right">{r.adet}</td>
                <td className="text-right">{formatTL(Number(r.birim_fiyat))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{rows.length} sipariş · toplam {totalQty} adet satıldı.</p>
    </div>
  );
}
