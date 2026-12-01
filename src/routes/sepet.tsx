import { createFileRoute, Link } from "@tanstack/react-router";
import { cdnImage, cdnFallback } from "@/lib/image-cdn";
import { useEffect, useState } from "react";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CartSuggestions } from "@/components/CartSuggestions";
import { useCart } from "@/lib/cart";
import { formatTL } from "@/lib/products";
import { useTotals, useCoupon } from "@/lib/pricing";
import { Trash2, Minus, Plus } from "lucide-react";

export const Route = createFileRoute("/sepet")({
  head: () => ({
    meta: [
      { title: "Sepetim — Alpottica" },
      { name: "description", content: "Alışveriş sepetiniz." },
      { property: "og:title", content: "Sepetim — Alpottica" },
      { property: "og:description", content: "Alışveriş sepetiniz." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CartPage,
});

function CartPage() {
  const { items, setQty, remove } = useCart();
  const t = useTotals(items);
  const { code, apply, clear } = useCoupon();
  const [draft, setDraft] = useState(code);
  useEffect(() => setDraft(code), [code]);


  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <div className="h-20" />
      <div className="max-w-[1200px] mx-auto px-6 lg:px-10 py-12">
        <h1 className="font-display text-5xl text-brand-ink mb-8">Sepetim</h1>

        {items.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-muted-foreground mb-6">Sepetiniz boş.</p>
            <Link to="/urunler" className="inline-block px-8 py-3 rounded-full bg-brand-ink text-white">Alışverişe Başla</Link>
          </div>
        ) : (
          <div className="grid lg:grid-cols-[minmax(0,1fr)_360px] gap-8">
            <div className="min-w-0">
              <div className="bg-white rounded-2xl border border-border divide-y">
              {items.map((i) => (
                <div key={i.product_id} className="p-5 flex gap-4 items-center">
                  <div className="w-24 h-24 rounded-xl bg-brand-sand/30 flex items-center justify-center overflow-hidden">
                    {i.image && <img src={cdnImage(i.image, 200)} onError={cdnFallback(i.image)} alt="" className="w-full h-full object-contain p-2" />}
                  </div>
                  <div className="flex-1">
                    <Link to="/urun/$slug" params={{ slug: i.slug }} className="font-medium text-brand-ink hover:text-brand-cta">
                      {i.name}
                    </Link>
                    <p className="text-sm text-muted-foreground mt-1">{formatTL(i.price)}</p>
                    <div className="flex items-center gap-2 mt-3">
                      <button onClick={() => setQty(i.product_id, i.qty - 1)} className="w-8 h-8 rounded-full border flex items-center justify-center"><Minus className="w-3 h-3" /></button>
                      <span className="min-w-[2rem] text-center">{i.qty}</span>
                      <button onClick={() => setQty(i.product_id, i.qty + 1)} className="w-8 h-8 rounded-full border flex items-center justify-center"><Plus className="w-3 h-3" /></button>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-semibold text-brand-ink">{formatTL(i.price * i.qty)}</p>
                    <button onClick={() => remove(i.product_id)} className="text-muted-foreground hover:text-brand-cta mt-2"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>
              ))}
              </div>
              <CartSuggestions />
            </div>


            <aside className="bg-white rounded-2xl border border-border p-6 h-fit sticky top-24">
              <h2 className="font-display text-2xl text-brand-ink mb-4">Özet</h2>
              <div className="flex justify-between mb-2 text-sm"><span>Ara toplam</span><span>{formatTL(t.subtotal)}</span></div>
              {t.discount > 0 && (
                <div className="flex justify-between mb-2 text-sm text-brand-cta"><span>İndirim</span><span>-{formatTL(t.discount)}</span></div>
              )}
              <div className="flex justify-between mb-2 text-sm">
                <span>Kargo{t.shippingLabel ? ` (${t.shippingLabel})` : ""}</span>
                <span className={t.shippingCost === 0 ? "text-brand-cta" : ""}>{t.shippingCost === 0 ? "ÜCRETSİZ" : formatTL(t.shippingCost)}</span>
              </div>
              {t.appliedCampaigns.length > 0 && (
                <p className="text-xs text-brand-cta mb-3">Uygulanan kampanya: {t.appliedCampaigns.join(", ")}</p>
              )}
              <div className="mt-4 border-t pt-4">
                <span className="block text-xs uppercase tracking-widest mb-2">İndirim Kodu</span>
                <div className="flex gap-2">
                  <input
                    value={draft}
                    onChange={(e) => setDraft(e.target.value.toUpperCase())}
                    placeholder="KOD"
                    className="flex-1 border rounded-full px-4 py-2 text-sm font-mono uppercase"
                  />
                  {code ? (
                    <button onClick={() => { clear(); setDraft(""); }} className="px-4 py-2 rounded-full border text-sm">Kaldır</button>
                  ) : (
                    <button onClick={() => apply(draft.trim())} className="px-4 py-2 rounded-full bg-brand-ink text-white text-sm">Uygula</button>
                  )}
                </div>
                {code && t.couponError && <p className="text-xs text-red-600 mt-2">{t.couponError}</p>}
                {code && t.couponNeedsLogin && (
                  <Link to="/giris" className="inline-block mt-2 text-xs font-semibold underline text-brand-ink">
                    Giriş yap / hesap oluştur
                  </Link>
                )}
                {code && !t.couponError && <p className="text-xs text-brand-cta mt-2">Kod uygulandı.</p>}
              </div>

              <div className="flex justify-between font-semibold text-lg border-t pt-4 mt-4"><span>Toplam</span><span>{formatTL(t.total)}</span></div>
              <Link to="/odeme" className="mt-6 block w-full text-center bg-brand-cta text-white py-3.5 rounded-full font-semibold tracking-wider hover:opacity-90">
                ÖDEMEYE GEÇ
              </Link>
              <Link to="/urunler" className="mt-3 block text-center text-sm text-muted-foreground hover:text-brand-ink">Alışverişe devam et</Link>
            </aside>

          </div>
        )}
      </div>
      <Footer />
    </div>
  );
}
