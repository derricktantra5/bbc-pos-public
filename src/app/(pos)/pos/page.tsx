"use client";

import { useState, useEffect, useMemo } from "react";
import Image from "next/image";
import { Plus, Minus, Trash2, ShoppingCart, UserPlus, UserCheck } from "lucide-react";
import LoyaltyModal, { Member } from "@/components/pos/LoyaltyModal";
import PaymentModal from "@/components/pos/PaymentModal";
import ModifierModal, { Modifiers } from "@/components/pos/ModifierModal";
import { usePosLocation } from "@/components/pos/PosLocationContext";
import { useAlert } from "@/components/ui/AlertContext";

// Types
type Product = {
    id: string;
    name: string;
    category?: { name: string, id: string } | string | null;
    basePrice: number;
    gojekPrice?: number | null; grabPrice?: number | null;
    imageUrl: string | null;
    hasModifiers?: boolean;
};

type CartItem = {
    cartItemId: string;
    product: Product;
    quantity: number;
    modifiers?: Modifiers;
};

export default function PosTerminal() {
    const [products, setProducts] = useState<Product[]>([]);
    const [activeCategory, setActiveCategory] = useState<string>("All Items");
    const [cartItems, setCartItems] = useState<CartItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isLoyaltyModalOpen, setIsLoyaltyModalOpen] = useState(false);
    const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
    const [isModifierModalOpen, setIsModifierModalOpen] = useState(false);
    const [selectedProductForModifier, setSelectedProductForModifier] = useState<Product | null>(null);
    const [isCheckingOut, setIsCheckingOut] = useState(false);
    const [activeMember, setActiveMember] = useState<Member | null>(null);
    const { location, isLoaded } = usePosLocation();
    const { showAlert, showConfirm } = useAlert();

    // Fetch Products
    useEffect(() => {
        const fetchProducts = async () => {
            try {
                const res = await fetch("/api/products");
                if (res.ok) {
                    const data = await res.json();
                    setProducts(data);
                }
            } catch (error) {
                console.error("Failed to fetch products:", error);
            } finally {
                setIsLoading(false);
            }
        };
        fetchProducts();
    }, []);

    // Derived State
    const categories = ["All Items", ...Array.from(new Set(products.map(p => typeof p.category === "string" ? p.category : (p.category?.name || "Uncategorized"))))];
    const filteredProducts = activeCategory === "All Items"
        ? products
        : products.filter(p => (typeof p.category === "string" ? p.category : (p.category?.name || "Uncategorized")) === activeCategory);

    const subtotal = useMemo(() => {
        return cartItems.reduce((total, item) => total + (item.product.basePrice * item.quantity), 0);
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

    const finalSubtotal = Math.max(0, subtotal - loyaltyDiscount);
    const tax = finalSubtotal * 0.11; // 11% PPN
    const total = finalSubtotal + tax;

    const ojolSubtotal = useMemo(() => {
        return cartItems.reduce((total, item) => {
            const price = item.product.grabPrice || item.product.gojekPrice || item.product.basePrice;
            return total + (price * item.quantity);
        }, 0);
    }, [cartItems]);

    const ojolFinalSubtotal = Math.max(0, ojolSubtotal - loyaltyDiscount);
    const ojolTax = ojolFinalSubtotal * 0.11;
    const ojolTotal = ojolFinalSubtotal + ojolTax;

    // Handlers
    const handleProductClick = (product: Product) => {
        if (product.hasModifiers) {
            setSelectedProductForModifier(product);
            setIsModifierModalOpen(true);
        } else {
            addToCart(product);
        }
    };

    const addToCart = (product: Product, modifiers?: Modifiers) => {
        const cartItemId = `${product.id}-${modifiers ? JSON.stringify(modifiers) : "none"}`;

        setCartItems(prev => {
            const existing = prev.find(item => item.cartItemId === cartItemId);
            if (existing) {
                return prev.map(item =>
                    item.cartItemId === cartItemId
                        ? { ...item, quantity: item.quantity + 1 }
                        : item
                );
            }
            return [...prev, { cartItemId, product, quantity: 1, modifiers }];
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
        }
    };

    const handleCheckout = async (paymentMethod: string, customGross?: number) => {
        if (!location) {
            showAlert("Please select a location from the top header before checking out.", { type: "warning" });
            return;
        }

        setIsCheckingOut(true);
        try {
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
            };

            const res = await fetch("/api/pos/checkout", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                showAlert("Transaction successful!", { type: "success" });
                setCartItems([]);
                setActiveMember(null);
                setIsPaymentModalOpen(false);
            } else {
                const data = await res.json();
                showAlert(`Checkout failed: ${data.error || 'Unknown error'}`, { type: "error" });
            }
        } catch (error) {
            console.error("Checkout error:", error);
            showAlert("Network error during checkout.", { type: "error" });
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
                                <button onClick={() => setActiveMember(null)} className="text-xs text-gray-500 hover:text-red-500 font-medium px-2 py-1 rounded transition-colors">
                                    Remove
                                </button>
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
                                <div key={item.cartItemId} className="bg-white p-3 rounded-lg border border-gray-200 shadow-sm flex items-start gap-3 relative">
                                    <div className="w-12 h-12 bg-gray-100 rounded-md relative overflow-hidden shrink-0">
                                        {item.product.imageUrl ? (
                                            <Image src={item.product.imageUrl} alt={item.product.name} fill className="object-cover" sizes="48px" />
                                        ) : null}
                                    </div>
                                    <div className="flex-1 min-w-0 pr-2 flex flex-col justify-center">
                                        <h4 className="font-semibold text-gray-900 text-sm truncate leading-tight">{item.product.name}</h4>
                                        {item.modifiers && (
                                            <div className="text-[10px] text-gray-500 font-medium leading-tight mt-0.5 space-y-0.5">
                                                <p>Ice: {item.modifiers.ice} | Sugar: {item.modifiers.sugar}</p>
                                                {item.modifiers.notes && <p className="truncate italic">Note: {item.modifiers.notes}</p>}
                                            </div>
                                        )}
                                        <p className="text-bbc-primary font-bold text-sm mt-0.5">Rp {item.product.basePrice.toLocaleString("id-ID")}</p>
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
                        <div className="flex justify-between items-center text-sm">
                            <span className="text-gray-500">Tax & Fees (11%)</span>
                            <span className="font-semibold text-gray-800">Rp {tax.toLocaleString("id-ID")}</span>
                        </div>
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
                ojolTotal={ojolTotal}
                onConfirm={handleCheckout}
                isLoading={isCheckingOut}
            />

            <ModifierModal
                isOpen={isModifierModalOpen}
                onClose={() => setIsModifierModalOpen(false)}
                product={selectedProductForModifier}
                onConfirm={addToCart}
            />

            <LoyaltyModal
                isOpen={isLoyaltyModalOpen}
                onClose={() => setIsLoyaltyModalOpen(false)}
                onApplyMember={(member) => setActiveMember(member)}
            />
        </div>
    );
}
