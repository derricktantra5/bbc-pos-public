"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { Plus, Minus, Trash2, ShoppingCart, UserPlus, UserCheck, Gift, ShoppingBag } from "lucide-react";
import LoyaltyModal, { Member, MemberReward } from "@/components/pos/LoyaltyModal";
import PaymentModal from "@/components/pos/PaymentModal";
import ModifierModal, { Modifiers, DBModifier, PromoItem } from "@/components/pos/ModifierModal";
import { usePosLocation } from "@/components/pos/PosLocationContext";
import { useAlert } from "@/components/ui/AlertContext";
import { fetchApi } from "@/lib/apiConfig";
import { enqueueRequest, processSyncQueue } from '@/lib/syncQueue';
import { printReceipt, printChecker, type ReceiptData, type CheckerData } from "@/lib/bluetoothPrinter";
import { printStickers, type StickerData } from "@/lib/networkPrinter";

// Types
type Product = {
    id: string;
    name: string;
    category?: { name: string, id: string } | string | null;
    basePrice: number;
    gojekPrice?: number | null; grabPrice?: number | null;
    imageUrl: string | null;
    hasModifiers?: boolean;
    modifierIds?: string | null;
    variants?: Array<{ id: string; productId: string; name: string; price: number; grabPrice?: number | null; gojekPrice?: number | null }>;
};

type CartItem = {
    cartItemId: string;
    product: Product;
    quantity: number;
    modifiers?: Modifiers;
    discount?: number;
};

export default function PosTerminal() {
    const [products, setProducts] = useState<Product[]>([]);
    const [modifiers, setModifiers] = useState<DBModifier[]>([]);
    const [promos, setPromos] = useState<any[]>([]);
    const [taxes, setTaxes] = useState<any[]>([]);
    const [storeSettings, setStoreSettings] = useState<{ taxRate: number; baristaDiscountRate: number; ppnEnabled?: boolean; ppnRate?: number; serviceChargeEnabled?: boolean; serviceChargeRate?: number } | null>(null);
    const [appliedPromo, setAppliedPromo] = useState<any | null>(null);
    const [activeCategory, setActiveCategory] = useState<string>("All Items");
    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoyaltyModalOpen, setIsLoyaltyModalOpen] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [isModifierModalOpen, setIsModifierModalOpen] = useState(false);
    const [selectedProductForModifier, setSelectedProductForModifier] = useState<Product | null>(null);
    const [isCheckingOut, setIsCheckingOut] = useState(false);
    const [activeMember, setActiveMember] = useState<Member | null>(null);
    const [selectedReward, setSelectedReward] = useState<MemberReward | null>(null);
    const [isRewardModalOpen, setIsRewardModalOpen] = useState(false);
    const [takeAway, setTakeAway] = useState(false);
    const { location, isLoaded } = usePosLocation();
    const { showAlert, showConfirm } = useAlert();

    // Fetch Products & Modifiers
    useEffect(() => {
        const fetchInitialData = async () => {
            try {
                const [prodRes, modRes, promoRes, taxRes, settingsRes] = await Promise.all([
                    fetchApi("/api/products"),
                    fetchApi("/api/modifiers"),
                    fetchApi("/api/promos"),
                    fetchApi("/api/taxes"),
                    fetchApi("/api/settings")
                ]);
                if (prodRes.ok) setProducts(await prodRes.json());
                if (modRes.ok) setModifiers(await modRes.json());
                if (promoRes.ok) setPromos(await promoRes.json());
                if (taxRes.ok) setTaxes(await taxRes.json());
                if (settingsRes.ok) {
                    const s = await settingsRes.json();
                    if (s) setStoreSettings({
                        taxRate: s.taxRate ?? 10,
                        baristaDiscountRate: s.baristaDiscountRate ?? 50
                    });
                }
            } catch (error) {
                console.error("Failed to fetch POS setup data:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchInitialData();
    }, []);

    // Derived State — sort categories by sortOrder from DB
    const categories = useMemo(() => {
        const catMap = new Map<string, number>();
        products.forEach(p => {
            const cat = typeof p.category === "string" ? p.category : (p.category?.name || "Uncategorized");
            const sortOrder = typeof p.category === "object" && p.category ? ((p.category as any).sortOrder ?? 999) : 999;
            if (!catMap.has(cat) || sortOrder < catMap.get(cat)!) {
                catMap.set(cat, sortOrder);
            }
        });
        const sorted = Array.from(catMap.entries()).sort((a, b) => a[1] - b[1]).map(e => e[0]);
        return ["All Items", ...sorted];
    }, [products]);
    const filteredProducts = activeCategory === "All Items"
        ? products
        : products.filter(p => (typeof p.category === "string" ? p.category : (p.category?.name || "Uncategorized")) === activeCategory);

    const applicablePromos = useMemo((): PromoItem[] => {
        if (!selectedProductForModifier) return [];
        const catName = typeof selectedProductForModifier.category === 'string'
            ? selectedProductForModifier.category
            : selectedProductForModifier.category?.name;
        const catId = typeof selectedProductForModifier.category === 'object'
            ? selectedProductForModifier.category?.id
            : undefined;
        return promos.filter(p => {
            if (!p.isActive) return false;
            const tids: string[] = p.targetIds ? (typeof p.targetIds === 'string' ? JSON.parse(p.targetIds) : p.targetIds) : [];
            if (p.scope === 'ITEM') return tids.includes(selectedProductForModifier.id);
            if (p.scope === 'CATEGORY') return (catId && tids.includes(catId)) || (catName && tids.includes(catName));
            return false;
        });
    }, [selectedProductForModifier, promos]);

    const subtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            let modPrice = 0;
            if (item.modifiers && item.modifiers.options) {
                modPrice = item.modifiers.options.reduce((sum, opt) => sum + (opt.priceDelta || 0), 0);
            }
            const unitPrice = item.product.basePrice + modPrice;
            const discountPerUnit = item.discount || 0;
            return total + (Math.max(0, unitPrice - discountPerUnit) * item.quantity);
        }, 0);
    }, [cartItems]);

    const loyaltyDiscount = useMemo(() => {
        if (!activeMember) return 0;
        let currentCups = activeMember.cupCount;
        let discount = 0;

        cartItems.forEach(item => {
            if (item.product.category === "Coffee" || item.product.category === "Non-Coffee") {
                for (let i = 0; i < item.quantity; i++) {
                    currentCups += 1;
                    const cycleCup = currentCups % 10;

                    if (cycleCup === 3) discount += item.product.basePrice * 0.25;
                    else if (cycleCup === 7) discount += item.product.basePrice * 0.50;
                    else if (cycleCup === 0) discount += item.product.basePrice * 1.00;
                }
            }
        });

        return discount;
    }, [cartItems, activeMember]);

    const promoDiscount = useMemo(() => {
        if (!appliedPromo || appliedPromo.scope !== "GLOBAL") return 0;
        return appliedPromo.type === "PERCENTAGE"
            ? subtotal * (appliedPromo.value / 100)
            : appliedPromo.value;
    }, [appliedPromo, subtotal]);

    const rewardDiscount = useMemo(() => {
        if (!selectedReward) return 0;
        // 25% off, 50% off, or free (100% off) based on reward type/label
        if (selectedReward.type === "free" || selectedReward.stamp === 10) return subtotal;
        if (selectedReward.type === "50%" || selectedReward.stamp === 7) return subtotal * 0.50;
        if (selectedReward.type === "25%" || selectedReward.stamp === 3) return subtotal * 0.25;
        return 0;
    }, [selectedReward, subtotal]);

    const finalSubtotal = Math.max(0, subtotal - loyaltyDiscount - promoDiscount - rewardDiscount);
    
    // PPN: only when ppnEnabled in tax-settings AND rate > 0
    const taxRate = useMemo(() => {
        const r = storeSettings?.ppnRate ?? 0;
        if (storeSettings?.ppnEnabled && r > 0) return r / 100;
        return 0;
    }, [storeSettings]);

    // Service charge: only when serviceChargeEnabled AND rate > 0
    const serviceRate = useMemo(() => {
        const r = storeSettings?.serviceChargeRate ?? 0;
        if (storeSettings?.serviceChargeEnabled && r > 0) return r / 100;
        return 0;
    }, [storeSettings]);

    const tax = finalSubtotal * taxRate;
    const serviceCharge = finalSubtotal * serviceRate;
    const total = finalSubtotal + tax + serviceCharge;

    const grabSubtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            const basePrice = item.product.grabPrice || (item.product.basePrice * 1.2);
            let modPrice = 0;
            if (item.modifiers && item.modifiers.options) {
                modPrice = item.modifiers.options.reduce((sum, opt) => sum + ((opt as any).grabPriceDelta ?? ((opt.priceDelta || 0) > 0 ? (opt.priceDelta || 0) * 1.2 : 0)), 0);
            }
            return total + ((basePrice + modPrice) * item.quantity);
        }, 0);
    }, [cartItems]);

    const gojekSubtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            const basePrice = item.product.gojekPrice || (item.product.basePrice * 1.2);
            let modPrice = 0;
            if (item.modifiers && item.modifiers.options) {
                modPrice = item.modifiers.options.reduce((sum, opt) => sum + ((opt as any).gojekPriceDelta ?? ((opt.priceDelta || 0) > 0 ? (opt.priceDelta || 0) * 1.2 : 0)), 0);
            }
            return total + ((basePrice + modPrice) * item.quantity);
        }, 0);
    }, [cartItems]);

    // Barista special pricing: per-product baristaPrice (replaces global discount rate)
    const allBarista = useMemo(() =>
        cartItems.length > 0 && cartItems.every(item => (item.product as any).baristaEnabled),
    [cartItems]);

    const baristaSubtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            const basePrice = (item.product as any).baristaPrice ?? item.product.basePrice;
            let modPrice = 0;
            if (item.modifiers && item.modifiers.options) {
                modPrice = item.modifiers.options.reduce((sum, opt) => sum + (opt.priceDelta || 0), 0);
            }
            return total + ((basePrice + modPrice) * item.quantity);
        }, 0);
    }, [cartItems]);

    
    const hasPastry = useMemo(() =>
        cartItems.some(item => {
            const cat = typeof item.product.category === "string"
                ? item.product.category
                : (item.product.category?.name || "");
            return cat === "Pastry";
        }),
    [cartItems]);

    const grabFinalSubtotal = Math.max(0, grabSubtotal - loyaltyDiscount - promoDiscount);
    const grabTotal = grabFinalSubtotal + (grabFinalSubtotal * taxRate);
    
    const gojekFinalSubtotal = Math.max(0, gojekSubtotal - loyaltyDiscount - promoDiscount);
    const gojekTotal = gojekFinalSubtotal + (gojekFinalSubtotal * taxRate);

    const baristaFinalSubtotal = Math.max(0, baristaSubtotal - loyaltyDiscount - promoDiscount);
    const baristaTotal = baristaFinalSubtotal + (baristaFinalSubtotal * taxRate);
    
    // Legacy support for modal properties if needed until mapped
    const ojolTotal = Math.max(grabTotal, gojekTotal);


    // Handlers
    const handleProductClick = (product: Product) => {
        setSelectedProductForModifier(product);
        setIsModifierModalOpen(true);
    };

    const addToCart = (product: Product, modifiers?: Modifiers) => {
        const cartItemId = `${product.id}-${modifiers ? JSON.stringify(modifiers) : "none"}`;

        let discount = 0;
        if (modifiers?.selectedPromoId) {
            const promo = promos.find((p: any) => p.id === modifiers.selectedPromoId);
            if (promo) {
                const basePrice = product.basePrice + (modifiers.options?.reduce((s, o) => s + (o.priceDelta || 0), 0) || 0);
                discount = promo.type === 'PERCENTAGE' ? basePrice * (promo.value / 100) : promo.value;
            }
        }

        setCartItems(prev => {
            const existing = prev.find(item => item.cartItemId === cartItemId);
            if (existing) {
                return prev.map(item =>
                    item.cartItemId === cartItemId
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }
            return [...prev, { cartItemId, product, quantity: 1, modifiers, discount: discount || undefined }];
        });
    };

    const updateQuantity = (cartItemId: string, delta: number) => {
        setCartItems(prev => {
            return prev.map(item => {
                if (item.cartItemId === cartItemId) {
                    const newQty = item.quantity + delta;
                    return newQty > 0 ? { ...item, quantity: newQty } : item;
                }
                return item;
            }).filter(item => item.quantity > 0);
        });
    };

    const clearCart = async () => {
        const confirmed = await showConfirm("Are you sure you want to clear the cart?", { destructive: true });
        if (confirmed) {
            setCartItems([]);
            setActiveMember(null);
            setSelectedReward(null);
            setTakeAway(false);
        }
    };

    const handleCheckout = async (paymentMethod: string, customGross?: number, notes?: string) => {
        if (!location) {
            showAlert("Please select a location from the top header before checking out.", { type: "warning" });
            return;
        }

        setIsCheckingOut(true);
        const payload = {
            items: cartItems.map(item => ({
                productId: item.product.id,
                quantity: item.quantity,
                modifiers: item.modifiers ? JSON.stringify(item.modifiers) : null
            })),
            paymentMethod,
            memberId: activeMember?.id,
            totalGross: customGross !== undefined ? customGross : total,
            locationId: location.id,
            discountAmount: Number(cartItems.reduce((s, i) => s + ((i.discount || 0) * i.quantity), 0)) + Number(loyaltyDiscount) + Number(promoDiscount) + Number(rewardDiscount),
            notes: [takeAway ? "TAKE AWAY" : "", notes || ""].filter(Boolean).join(" | ") || undefined,
            rewardData: selectedReward ? { type: selectedReward.type, stamp: selectedReward.stamp } : null,
        };

        try {
            const res = await fetchApi("/api/pos/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                setCartItems([]);
                setActiveMember(null);
                setSelectedReward(null);
                setTakeAway(false);
                setIsPaymentModalOpen(false);

                // Auto-print receipt, checker, sticker
                const printSettings = JSON.parse(localStorage.getItem("bbc_print_settings") || "{}");
                const txnResult = await res.json().catch(() => ({}));
                const txnId = txnResult?.transaction?.id || "unknown";
                const now = new Date();
                const timeStr = now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
                const dateStr = now.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

                if (printSettings.autoPrintReceipt !== false) {
                    const receiptData: ReceiptData = {
                        storeName: printSettings.storeName || "BIG BREW COFFEE",
                        storeAddress: printSettings.storeAddress || "The Loop BSD City",
                        storeInstagram: printSettings.storeInstagram || "@bigbrewcoffee.id",
                        date: `${dateStr} ${timeStr}`,
                        transactionId: txnId,
                        items: cartItems.map(ci => ({
                            name: ci.product.name,
                            qty: ci.quantity,
                            price: ci.product.basePrice,
                            modifiers: ci.modifiers?.options?.map((o: any) => o.name).join(", ") || undefined,
                        })),
                        subtotal: total + Number(cartItems.reduce((s, i) => s + ((i.discount || 0) * i.quantity), 0)) + Number(loyaltyDiscount) + Number(promoDiscount) + Number(rewardDiscount),
                        discountAmount: Number(cartItems.reduce((s, i) => s + ((i.discount || 0) * i.quantity), 0)) + Number(loyaltyDiscount) + Number(promoDiscount) + Number(rewardDiscount),
                        total: customGross !== undefined ? customGross : total,
                        paymentMethod: paymentMethod,
                    };
                    printReceipt(receiptData).catch(() => {});
                }

                // Kitchen checker
                if (printSettings.printChecker) {
                    const checkerData: CheckerData = {
                        transactionId: txnId,
                        time: timeStr,
                        items: cartItems.map(ci => ({
                            name: ci.product.name,
                            qty: ci.quantity,
                            modifiers: ci.modifiers?.options?.map((o: any) => o.name).join(", ") || undefined,
                        })),
                    };
                    printChecker(checkerData).catch(() => {});
                }

                // Cup stickers (one per drink)
                if (printSettings.printSticker) {
                    const stickers: StickerData[] = cartItems.map(ci => ({
                        itemName: ci.product.name,
                        modifiers: ci.modifiers?.options?.map((o: any) => o.name) || [],
                        orderId: txnId.slice(-6),
                        time: timeStr,
                    }));
                    printStickers(stickers).catch(() => {});
                }

                showAlert("Transaksi berhasil!", { type: "success" });

                // Flush queue when online
                processSyncQueue().catch(console.error);
            } else {
                const data = await res.json();
                showAlert(`Checkout failed: ${data.error || 'Unknown error'}`, { type: "error" });
            }
        } catch (error) {
            console.warn("Offline or Checkout Failed. Queuing transaction...");
            enqueueRequest("/api/pos/checkout", "POST", payload);
            showAlert("You are offline. Transaction saved and will sync when reconnected.", { type: "warning" });
            setCartItems([]);
            setActiveMember(null);
            setSelectedReward(null);
            setIsPaymentModalOpen(false);
        } finally {
            setIsCheckingOut(false);
        }
    };

    return (
        <div className="h-full flex">
            {/* Product Grid Area */}
            <div className="flex-1 p-6 overflow-y-auto">
                {/* Categories */}
                <div className="mb-6 flex gap-2 overflow-x-auto pb-2">
                    {categories.map(cat => (
                        <button
                            key={cat}
                            onClick={() => setActiveCategory(cat)}
                            className={`px-4 py-2 rounded-lg font-medium whitespace-nowrap transition-colors ${activeCategory === cat
                                ? "bg-bbc-primary text-white shadow-sm"
                                : "bg-white border border-gray-200 text-gray-700 hover:bg-gray-50"
                                }`}
                        >
                            {cat}
                        </button>
                    ))}
                </div>

                {/* Grid */}
                {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-bbc-primary"></div>
                    </div>
                ) : (
                    <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                        {filteredProducts.map(product => (
                            <div
                                key={product.id}
                                onClick={() => handleProductClick(product)}
                                className="bg-white bg-texture-light p-4 rounded-xl border border-gray-200 shadow-sm cursor-pointer hover:border-bbc-primary hover:shadow-md transition-all active:scale-95 duration-150 flex flex-col group relative"
                            >
                                <div className="aspect-square bg-gray-100 rounded-lg mb-3 relative overflow-hidden flex items-center justify-center">
                                    {product.imageUrl ? (
                                        <Image src={product.imageUrl} alt={product.name} fill className="object-cover group-hover:scale-105 transition-transform duration-300" sizes="(max-width: 768px) 100vw, 20vw" />
                                    ) : (
                                        <span className="text-gray-400 font-medium text-sm">No Image</span>
                                    )}
                                </div>
                                <h3 className="font-open-sauce font-bold text-gray-900 leading-tight line-clamp-2">{product.name}</h3>
                                <p className="text-bbc-primary font-bold mt-auto pt-2">Rp {product.basePrice.toLocaleString("id-ID")}</p>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Cart / Checkout Area */}
            <div className="w-[400px] bg-white bg-texture-light border-l border-gray-300 flex flex-col shadow-[-10px_0_30px_-5px_rgba(0,0,0,0.15)] z-20 shrink-0">
                <div className="p-4 border-b border-gray-100 flex justify-between items-center bg-gray-50 flex-col gap-3">
                    <div className="flex justify-between w-full items-center">
                        <h2 className="font-bold text-lg text-gray-800 flex items-center gap-2">
                            <ShoppingCart className="w-5 h-5 text-bbc-primary" />
                            Current Order
                        </h2>
                        {cartItems.length > 0 && (
                            <button onClick={clearCart} className="text-red-500 hover:text-red-700 text-sm font-semibold flex items-center gap-1 transition-colors">
                                <Trash2 className="w-4 h-4" /> Clear
                            </button>
                        )}
                    </div>
                    {/* Promo Section — GLOBAL only */}
                    {promos.filter(p => p.isActive && p.scope === "GLOBAL").length > 0 && (
                        <div className="w-full">
                            <select 
                                value={appliedPromo?.id || ""} 
                                onChange={(e) => setAppliedPromo(promos.find(p => p.id === e.target.value) || null)}
                                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm bg-white font-medium focus:outline-none focus:border-bbc-primary focus:ring-1 focus:ring-bbc-primary"
                            >
                                <option value="">-- No Global Promo --</option>
                                {promos.filter(p => p.isActive && p.scope === "GLOBAL").map(p => (
                                    <option key={p.id} value={p.id}>
                                        {p.name} ({p.type === 'PERCENTAGE' ? `${p.value}%` : `Rp ${p.value.toLocaleString("id-ID")}`})
                                    </option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Take Away Toggle — only when Pastry items are in cart */}
                    {hasPastry && (
                        <button
                            onClick={() => setTakeAway(prev => !prev)}
                            className={`w-full py-2 rounded-lg border-2 flex items-center justify-center gap-2 text-sm font-bold transition-all active:scale-[0.98] ${
                                takeAway
                                    ? "border-amber-400 bg-amber-50 text-amber-700"
                                    : "border-gray-200 bg-white text-gray-600 hover:border-amber-300 hover:bg-amber-50/50"
                            }`}
                        >
                            <ShoppingBag className="w-4 h-4" />
                            {takeAway ? "✓ Take Away" : "Take Away?"}
                        </button>
                    )}

                    {/* Loyalty Section */}
                    <div className="w-full">
                        {activeMember ? (
                            <div className="bg-bbc-primary/10 border border-bbc-primary/20 rounded-lg p-3 flex justify-between items-center">
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-full bg-bbc-primary/20 flex items-center justify-center text-bbc-primary">
                                        <UserCheck className="w-4 h-4 font-bold" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-gray-900 leading-tight">{activeMember.name}</p>
                                        <p className="text-xs text-bbc-primary font-medium">{activeMember.cupCount} Cups</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-1">
                                    {activeMember.availableRewards && activeMember.availableRewards.length > 0 && (
                                        <button onClick={() => setIsRewardModalOpen(true)} className="text-xs text-yellow-600 hover:text-yellow-700 font-medium px-2 py-1 rounded transition-colors">
                                            <Gift className="w-3.5 h-3.5 inline mr-0.5" />Rewards
                                        </button>
                                    )}
                                    <button onClick={() => { setActiveMember(null); setSelectedReward(null); }} className="text-xs text-gray-500 hover:text-red-500 font-medium px-2 py-1 rounded transition-colors">
                                        Remove
                                    </button>
                                </div>
                            </div>
                        ) : (
                            <button
                                onClick={() => setIsLoyaltyModalOpen(true)}
                                className="w-full py-2.5 bg-gray-100 hover:bg-gray-200 border border-gray-200 rounded-lg flex justify-center items-center gap-2 text-sm font-bold text-gray-700 transition-colors"
                            >
                                <UserPlus className="w-4 h-4 text-bbc-primary" />
                                + Add Member (Loyalty)
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 bg-gray-50/50">
                    {cartItems.length === 0 ? (
                        <div className="h-full flex items-center justify-center flex-col text-gray-400">
                            <Image src="/assets/images/mascot_logo_dark.png" alt="Empty Cart" width={64} height={64} className="mb-4 opacity-30 grayscale" />
                            <p className="font-medium">Cart is empty</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {cartItems.map(item => (
                                <div key={item.cartItemId} className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex flex-col gap-2 relative">
                                    <div className="flex items-start gap-3">
                                    <div className="w-12 h-12 bg-gray-100 rounded-md relative overflow-hidden shrink-0">
                                        {item.product.imageUrl ? (
                                            <Image src={item.product.imageUrl} alt={item.product.name} fill className="object-cover" sizes="48px" />
                                        ) : null}
                                    </div>
                                    <div className="flex-1 min-w-0 pr-2 flex flex-col justify-center">
                                        <h4 className="font-semibold text-gray-900 text-sm truncate leading-tight">{item.product.name}</h4>
                                        {item.modifiers && (
                                            <div className="text-[10px] text-gray-500 font-medium leading-tight mt-0.5 space-y-0.5">
                                                {item.modifiers.options?.map((opt: any) => (<p key={opt.modifierId}>{opt.modifierName}: {opt.optionName}</p>))}
                                                {item.modifiers.notes && <p className="truncate italic">Note: {item.modifiers.notes}</p>}
                                            </div>
                                        )}
                                        <p className="text-bbc-primary font-bold text-sm mt-0.5">
                                            Rp {Math.max(0, (item.product.basePrice + (item.modifiers?.options?.reduce((s, o) => s + (o.priceDelta||0), 0) || 0)) - (item.discount || 0)).toLocaleString("id-ID")}
                                            {(item.discount || 0) > 0 && <span className="text-green-600 text-[10px] ml-1 line-through font-normal">Rp {(item.product.basePrice + (item.modifiers?.options?.reduce((s, o) => s + (o.priceDelta||0), 0) || 0)).toLocaleString("id-ID")}</span>}
                                        </p>
                                    </div>
                                    <div className="flex items-center gap-2 bg-gray-50 rounded-lg p-1 border border-gray-200 shrink-0 self-center">
                                        <button onClick={(e) => { e.stopPropagation(); updateQuantity(item.cartItemId, -1); }} className="w-7 h-7 flex items-center justify-center text-gray-600 hover:bg-white hover:text-red-500 rounded transition-colors shadow-sm">
                                            <Minus className="w-4 h-4" />
                                        </button>
                                        <span className="w-6 text-center font-bold text-sm">{item.quantity}</span>
                                        <button onClick={(e) => { e.stopPropagation(); updateQuantity(item.cartItemId, 1); }} className="w-7 h-7 flex items-center justify-center text-gray-600 hover:bg-white hover:text-bbc-primary rounded transition-colors shadow-sm">
                                            <Plus className="w-4 h-4" />
                                        </button>
                                    </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                {/* Checkout Footer */}
                <div className="p-4 bg-white border-t border-gray-200 shadow-[0_-4px_15px_-3px_rgba(0,0,0,0.05)]">
                    <div className="space-y-2 mb-4">
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-500">Subtotal</span>
                            <span className="font-semibold text-gray-800">Rp {subtotal.toLocaleString("id-ID")}</span>
                        </div>
                        {loyaltyDiscount > 0 && (
                            <div className="flex justify-between items-center text-sm text-green-600">
                                <span className="font-medium">Loyalty Discount</span>
                                <span className="font-bold">- Rp {loyaltyDiscount.toLocaleString("id-ID")}</span>
                            </div>
                        )}
                        {promoDiscount > 0 && (
                            <div className="flex justify-between items-center text-sm text-green-600">
                                <span className="font-medium">Promo Discount</span>
                                <span className="font-bold">- Rp {Math.round(promoDiscount).toLocaleString("id-ID")}</span>
                            </div>
                        )}
                        {rewardDiscount > 0 && (
                            <div className="flex justify-between items-center text-sm text-yellow-600">
                                <span className="font-medium flex items-center gap-1"><Gift className="w-3.5 h-3.5" /> Reward: {selectedReward?.label}</span>
                                <span className="font-bold">- Rp {Math.round(rewardDiscount).toLocaleString("id-ID")}</span>
                            </div>
                        )}
                        {tax > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-gray-500">PPN ({Math.round(taxRate * 100)}%)</span>
                                <span className="font-semibold text-gray-800">Rp {Math.round(tax).toLocaleString("id-ID")}</span>
                            </div>
                        )}
                        {serviceCharge > 0 && (
                            <div className="flex justify-between items-center text-sm">
                                <span className="text-gray-500">Service ({Math.round(serviceRate * 100)}%)</span>
                                <span className="font-semibold text-gray-800">Rp {Math.round(serviceCharge).toLocaleString("id-ID")}</span>
                            </div>
                        )}
                        <div className="flex justify-between items-center pt-3 border-t border-gray-100">
                            <span className="font-bold text-lg text-gray-900">Total</span>
                            <span className="font-bold text-2xl text-bbc-primary">Rp {total.toLocaleString("id-ID")}</span>
                        </div>
                    </div>

                    <button
                        onClick={() => setIsPaymentModalOpen(true)}
                        disabled={cartItems.length === 0}
                        className="w-full py-4 bg-bbc-primary text-white rounded-xl font-bold text-xl shadow-md hover:bg-bbc-primary/90 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed disabled:active:scale-100"
                    >
                        Charge Rp {total.toLocaleString("id-ID")}
                    </button>
                </div>
            </div>

            <PaymentModal
                isOpen={isPaymentModalOpen}
                onClose={() => setIsPaymentModalOpen(false)}
                total={total}
                grabTotal={grabTotal}
                gojekTotal={gojekTotal}
                baristaTotal={baristaTotal}
                showBarista={allBarista}
                onConfirm={handleCheckout}
                isLoading={isCheckingOut}
            />

            <ModifierModal
                isOpen={isModifierModalOpen}
                onClose={() => setIsModifierModalOpen(false)}
                product={selectedProductForModifier}
                availableModifiers={modifiers}
                promos={applicablePromos}
                onConfirm={addToCart}
            />

            <LoyaltyModal
                isOpen={isLoyaltyModalOpen}
                onClose={() => setIsLoyaltyModalOpen(false)}
                onApplyMember={(member) => {
                    setActiveMember(member);
                    setSelectedReward(null);
                    if (member.availableRewards && member.availableRewards.length > 0) {
                        setIsRewardModalOpen(true);
                    }
                }}
            />

            {/* Reward Selection Modal */}
            {isRewardModalOpen && activeMember?.availableRewards && activeMember.availableRewards.length > 0 && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
                    <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
                        <div className="p-4 border-b border-gray-100 bg-gray-50/50 flex justify-between items-center">
                            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                                <Gift className="w-5 h-5 text-yellow-500" />
                                Member Rewards
                            </h2>
                            <button
                                onClick={() => setIsRewardModalOpen(false)}
                                className="text-sm text-gray-500 hover:text-gray-700 font-medium"
                            >
                                Skip
                            </button>
                        </div>
                        <div className="p-4 space-y-2">
                            <p className="text-sm text-gray-600 mb-3">
                                {activeMember.name} has unclaimed rewards. Select one to apply:
                            </p>
                            {activeMember.availableRewards.map((reward, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => {
                                        setSelectedReward(reward);
                                        setIsRewardModalOpen(false);
                                    }}
                                    className="w-full p-3 rounded-lg border border-gray-200 hover:border-bbc-primary hover:bg-bbc-primary/5 text-left transition-all flex items-center justify-between group"
                                >
                                    <div>
                                        <p className="font-bold text-gray-900 group-hover:text-bbc-primary">{reward.label}</p>
                                        <p className="text-xs text-gray-500">Stamp #{reward.stamp}</p>
                                    </div>
                                    <span className="text-bbc-primary font-bold text-sm">Apply</span>
                                </button>
                            ))}
                            <button
                                onClick={() => setIsRewardModalOpen(false)}
                                className="w-full py-2 text-sm text-gray-500 hover:text-gray-700 font-medium transition-colors"
                            >
                                No reward this time
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
