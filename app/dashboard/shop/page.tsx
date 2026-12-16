"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "@/lib/auth-client";
import { SHOP_ITEMS, SHOP_ITEM_IDS, PENDING_BITS_ELIGIBLE_IDS } from "@/lib/shop";
import ShopOrderModal from "@/app/components/ShopOrderModal";
import { useShopStatus } from "@/lib/hooks/useShopStatus";

interface DbShopItem {
  id: string;
  name: string;
  description: string;
  longDescription: string | null;
  imageUrl: string | null;
  price: number;
  discountPrice: number | null;
  maxPerUser: number;
}

interface PurchaseDetail {
  id: string;
  itemId: string;
  itemName: string;
  imageUrl: string | null;
  amount: number;
  purchasedAt: string;
}

interface PurchasableItem {
  id: string;
  name: string;
  bitsCost: number;
  category?: string;
  maxPerUser: number;
}

interface ConfirmModalState {
  item: PurchasableItem;
  quantity: number;
}

function PurchaseConfirmModal({
  item,
  initialQuantity,
  bitsBalance,
  onConfirm,
  onClose,
  purchasing,
}: {
  item: PurchasableItem;
  initialQuantity: number;
  bitsBalance: number;
  onConfirm: (itemId: string, quantity: number) => void;
  onClose: () => void;
  purchasing: boolean;
}) {
  const [quantity, setQuantity] = useState(initialQuantity);

  useEffect(() => {
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [onClose]);

  const showQuantity = item.category === "flight_stipend";
  const totalCost = item.bitsCost * quantity;
  const maxQuantity = Math.floor(bitsBalance / item.bitsCost);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-[#3D3229]/80" onClick={onClose} />
      <div className="relative bg-cream-100 border-2 border-brown-800 p-8 max-w-md w-full mx-4 shadow-lg">
        <button
          onClick={onClose}
          className="absolute -top-4 -right-4 w-10 h-10 flex items-center justify-center bg-cream-100 border border-cream-600 text-brown-800 hover:text-orange-500 text-lg leading-none cursor-pointer transition-colors"
        >
          &times;
        </button>

        <h2 className="text-xl uppercase tracking-wide mb-2 text-brown-800">Confirm Purchase</h2>
        <p className="text-brown-800 mb-6">
          {showQuantity ? (
            `Buy ${item.name} to put toward your flight?`
          ) : (
            <>
              Spend{" "}
              <span className="text-orange-500 font-medium">
                {item.bitsCost.toLocaleString()}&nbsp;
                {(PENDING_BITS_ELIGIBLE_IDS as readonly string[]).includes(item.id)
                  ? "pending bits"
                  : "bits"}
              </span>{" "}
              on {item.name}?
            </>
          )}
        </p>

        {showQuantity && (
          <div className="mb-6 space-y-4">
            <div>
              <label className="block text-sm uppercase tracking-wide mb-2 text-brown-800">
                Quantity
              </label>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="bg-cream-300 hover:bg-cream-400 disabled:opacity-50 w-10 h-10 flex items-center justify-center text-brown-800 text-xl cursor-pointer transition-colors"
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  max={maxQuantity}
                  value={quantity}
                  onChange={(e) => {
                    const val = parseInt(e.target.value);
                    if (!isNaN(val) && val >= 1 && val <= maxQuantity) {
                      setQuantity(val);
                    }
                  }}
                  className="w-20 text-center px-3 py-2 bg-cream-50 border border-cream-600 text-brown-800 focus:outline-none focus:border-orange-500"
                />
                <button
                  onClick={() => setQuantity((q) => Math.min(maxQuantity, q + 1))}
                  disabled={quantity >= maxQuantity}
                  className="bg-cream-300 hover:bg-cream-400 disabled:opacity-50 w-10 h-10 flex items-center justify-center text-brown-800 text-xl cursor-pointer transition-colors"
                >
                  +
                </button>
              </div>
            </div>

            <div className="bg-cream-200 border border-cream-400 p-4">
              <div className="flex justify-between text-brown-800 text-sm mb-1">
                <span>
                  {item.bitsCost.toLocaleString()}&nbsp;
                  {(PENDING_BITS_ELIGIBLE_IDS as readonly string[]).includes(item.id)
                    ? "pending bits"
                    : "bits"}{" "}
                  &times; {quantity}
                </span>
                <span className="font-bold">
                  {totalCost.toLocaleString()}&nbsp;
                  {(PENDING_BITS_ELIGIBLE_IDS as readonly string[]).includes(item.id)
                    ? "pending bits"
                    : "bits"}
                </span>
              </div>
              <div className="flex justify-between text-brown-800 text-sm">
                <span>Flight stipend added</span>
                <span className="font-bold text-orange-500">
                  ${(quantity * 10).toLocaleString()}
                </span>
              </div>
            </div>
          </div>
        )}

        {!showQuantity && (
          <div className="mb-6 bg-cream-200 border border-cream-400 p-4">
            <div className="flex justify-between text-brown-800 text-sm">
              <span>Cost</span>
              <span className="font-bold">
                {totalCost.toLocaleString()}&nbsp;
                {(PENDING_BITS_ELIGIBLE_IDS as readonly string[]).includes(item.id)
                  ? "pending bits"
                  : "bits"}
              </span>
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onClose}
            disabled={purchasing}
            className="flex-1 bg-cream-300 hover:bg-cream-400 px-6 py-3 text-center cursor-pointer transition-colors disabled:opacity-50"
          >
            <span className="text-brown-800 uppercase tracking-wide text-sm font-bold">Cancel</span>
          </button>
          <button
            onClick={() => onConfirm(item.id, quantity)}
            disabled={purchasing || totalCost > bitsBalance}
            className="flex-1 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-6 py-3 text-center cursor-pointer transition-colors"
          >
            <span className="text-cream-100 uppercase tracking-wide text-sm font-bold">
              {purchasing ? "Buying..." : "Confirm"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

export default function ShopPage() {
  const { data: session } = useSession();
  const shopStatus = useShopStatus(!!session);
  const [bitsBalance, setBitsBalance] = useState<number>(0);
  const [pendingBits, setPendingBits] = useState<number>(0);
  const [bitsEarned, setBitsEarned] = useState<number>(0);
  const [bitsSpentShop, setBitsSpentShop] = useState<number>(0);
  const [purchasedItems, setPurchasedItems] = useState<Set<string>>(new Set());
  const [isStasisAttendee, setIsStasisAttendee] = useState<boolean>(false);
  const [itemTotals, setItemTotals] = useState<Record<string, number>>({});
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState | null>(null);
  const [otherItems, setOtherItems] = useState<DbShopItem[]>([]);
  const [detailItem, setDetailItem] = useState<DbShopItem | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [purchases, setPurchases] = useState<PurchaseDetail[]>([]);
  const pendingBalanceRef = useRef<number | null>(null);
  const animFrameRef = useRef<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [currencyRes, purchasesRes, itemsRes] = await Promise.all([
        fetch("/api/currency"),
        fetch("/api/shop/purchases"),
        fetch("/api/shop/items"),
      ]);
      if (currencyRes.ok) {
        const {
          bitsEarned,
          bitsSpent,
          bitsBalance,
          pendingBits: pending,
        } = await currencyRes.json();
        setBitsEarned(bitsEarned);
        setBitsSpentShop(bitsSpent ?? 0);
        setBitsBalance(bitsBalance);
        setPendingBits(pending ?? 0);
      }
      if (purchasesRes.ok) {
        const {
          purchasedItemIds,
          itemTotals,
          purchases: purchaseList,
          isStasisAttendee: attendee,
        } = await purchasesRes.json();
        setPurchasedItems(new Set(purchasedItemIds));
        setItemTotals(itemTotals);
        setPurchases(purchaseList ?? []);
        setIsStasisAttendee(!!attendee);
      }
      if (itemsRes.ok) {
        const { items } = await itemsRes.json();
        setOtherItems(items);
      }
    } catch (err) {
      console.error("Failed to fetch shop data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (session) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [session, fetchData]);

  const animateBitsCountdown = useCallback((from: number, to: number) => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    const duration = 1000;
    const startTime = performance.now();
    const animate = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(from + (to - from) * eased);
      setBitsBalance(current);
      if (progress < 1) {
        animFrameRef.current = requestAnimationFrame(animate);
      } else {
        animFrameRef.current = null;
      }
    };
    animFrameRef.current = requestAnimationFrame(animate);
  }, []);

  const flushPendingBalance = useCallback(() => {
    if (pendingBalanceRef.current !== null) {
      const newBalance = pendingBalanceRef.current;
      pendingBalanceRef.current = null;
      animateBitsCountdown(bitsBalance, newBalance);
    }
  }, [bitsBalance, animateBitsCountdown]);

  const openConfirmModal = (itemId: string) => {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    setError(null);
    setConfirmModal({ item, quantity: 1 });
  };

  const handlePurchase = async (itemId: string, quantity: number) => {
    setPurchasing(itemId);
    try {
      const res = await fetch("/api/shop/purchase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, quantity }),
      });
      if (res.ok) {
        const { newBalance, bitsSpent: cost } = await res.json();
        setPurchasedItems((prev) => new Set(prev).add(itemId));
        setItemTotals((prev) => ({
          ...prev,
          [itemId]: (prev[itemId] ?? 0) + cost,
        }));
        // Add to local purchases list
        const shopItem = SHOP_ITEMS.find((i) => i.id === itemId);
        if (shopItem) {
          for (let i = 0; i < quantity; i++) {
            setPurchases((prev) => [
              {
                id: `${Date.now()}-${i}`,
                itemId,
                itemName: shopItem.name,
                imageUrl: null,
                amount: shopItem.bitsCost,
                purchasedAt: new Date().toISOString(),
              },
              ...prev,
            ]);
          }
        }
        setConfirmModal(null);
        animateBitsCountdown(bitsBalance, newBalance);
      } else {
        const { error } = await res.json();
        setError(error || "Purchase failed");
        setConfirmModal(null);
      }
    } catch {
      setError("Purchase failed");
      setConfirmModal(null);
    } finally {
      setPurchasing(null);
    }
  };

  if (!session) {
    return null;
  }

  const confirmedBits = bitsBalance - pendingBits;
  // Headline figure only: never show a negative balance. `confirmedBits` can go
  // negative for users who bought pending-eligible items (invite/accommodation)
  // against bits still in review — the offsetting credit is pending, so the
  // confirmed-only view double-counts the spend. That's an accounting internal,
  // not real debt (their actual balance is >= 0), so clamp it for display.
  // NOTE: do not use this for spend gating — getEffectiveBalance still uses the
  // true confirmedBits below.
  const spendableBits = Math.max(0, confirmedBits);
  const shopClosed = shopStatus.closed;
  const closesAtLabel =
    shopStatus.closesAtLabel ?? (shopStatus.closesAt ? formatDate(shopStatus.closesAt) : "");
  // A post-review window only matters pre-close if it outlives the close date.
  const graceOutlastsClose =
    !!shopStatus.graceUntil &&
    !!shopStatus.closesAt &&
    new Date(shopStatus.graceUntil) > new Date(shopStatus.closesAt);
  const openSauceItem = SHOP_ITEMS.find((item) => item.id === SHOP_ITEM_IDS.OPEN_SAUCE_TICKET);
  const flightItem = SHOP_ITEMS.find((item) => item.category === "flight_stipend");
  const hasOpenSauceTicket = purchasedItems.has(SHOP_ITEM_IDS.OPEN_SAUCE_TICKET);

  // Stasis ticket + accommodations can be purchased with pending bits
  const canUsePendingBits = (itemId: string) =>
    (PENDING_BITS_ELIGIBLE_IDS as readonly string[]).includes(itemId);
  const getEffectiveBalance = (itemId: string) =>
    canUsePendingBits(itemId) ? bitsBalance : confirmedBits;

  return (
    <div className="space-y-8">
      {/* Bits Balance Header */}
      <div className="bg-cream-100 border-2 border-cream-400 p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-orange-500 text-lg uppercase tracking-wide">Available to Spend</h2>
            <p className="text-brown-800 text-4xl font-bold">
              {spendableBits.toLocaleString()}&nbsp;Bits
            </p>
            {pendingBits > 0 && (
              <p className="text-cream-600 text-sm">
                {pendingBits.toLocaleString()} bits pending build review
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-brown-800 text-xs uppercase tracking-wide">Earned</p>
            <p className="text-brown-800 text-lg">
              {bitsEarned > 0 ? (
                <>
                  {bitsEarned.toLocaleString()}&nbsp;bits
                  {pendingBits > 0 && (
                    <span className="text-orange-500 text-sm">
                      &nbsp;(+{pendingBits.toLocaleString()} pending)
                    </span>
                  )}
                </>
              ) : pendingBits > 0 ? (
                <span className="text-orange-500">
                  {pendingBits.toLocaleString()}&nbsp;pending bits
                </span>
              ) : (
                <>0&nbsp;bits</>
              )}
            </p>
            <p className="text-brown-800 text-xs uppercase tracking-wide mt-1">Spent</p>
            <p className="text-brown-800 text-lg">{bitsSpentShop.toLocaleString()}&nbsp;bits</p>
          </div>
        </div>
      </div>

      {/* Shop lifecycle notice */}
      {!shopStatus.loading && shopStatus.reason === "OPEN" && shopStatus.closesAt && (
        <div className="bg-orange-500 p-4">
          <p className="text-cream-100 text-sm">
            {shopStatus.pendingReview ? (
              <>
                The shop closes <span className="font-bold">{closesAtLabel}</span>, but you have a
                project awaiting review, so it stays open for you until {shopStatus.graceDays} days
                after that review comes back.
              </>
            ) : graceOutlastsClose ? (
              <>
                The shop closes <span className="font-bold">{closesAtLabel}</span>, but your recent
                review keeps it open for you until{" "}
                <span className="font-bold">
                  {shopStatus.graceUntilLabel ?? formatDate(shopStatus.graceUntil!)}
                </span>
                .
              </>
            ) : (
              <>
                The shop closes <span className="font-bold">{closesAtLabel}</span>. Spend your bits
                before then!
              </>
            )}
          </p>
        </div>
      )}
      {!shopStatus.loading && shopStatus.reason === "PENDING_REVIEW" && (
        <div className="bg-orange-500 p-4">
          <p className="text-cream-100 text-sm">
            The Stasis shop has closed, but you have an extension while your project is awaiting
            review.
          </p>
        </div>
      )}
      {!shopStatus.loading && shopStatus.reason === "GRACE_PERIOD" && shopStatus.graceUntil && (
        <div className="bg-orange-500 p-4">
          <p className="text-cream-100 text-sm">
            The Stasis shop has closed, but you have an extension until{" "}
            <span className="font-bold">
              {shopStatus.graceUntilLabel ?? formatDate(shopStatus.graceUntil)}
            </span>
            .
          </p>
        </div>
      )}

      {error && (
        <div className="bg-cream-100 border-2 border-orange-500 p-4">
          <p className="text-orange-500 text-sm">{error}</p>
        </div>
      )}

      {/* Everything below the balance header dims out once the shop closes -
          the listing stays visible but inert, under the closed notice. */}
      <div className="relative">
        {!shopStatus.loading && shopClosed && shopStatus.closesAt && (
          <div className="absolute inset-x-0 top-16 z-20 flex justify-center px-4">
            <div className="bg-orange-500 px-8 py-5 text-center">
              <p className="text-cream-100 text-lg sm:text-xl uppercase tracking-wide font-bold">
                The Stasis shop closed on{" "}
                {shopStatus.closesAtLabel ?? formatDate(shopStatus.closesAt)}!
              </p>
            </div>
          </div>
        )}

        <div
          className={`space-y-8${shopClosed ? " opacity-30 pointer-events-none select-none" : ""}`}
        >
          {loading ? (
            <div className="p-8 text-center">
              <p className="text-brown-800">Loading shop...</p>
            </div>
          ) : (
            <>
              {/* Open Sauce */}
              {openSauceItem && (
                <div>
                  <h2 className="text-orange-500 text-xl uppercase tracking-wide mb-4">
                    Open Sauce
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(() => {
                      const effectiveBal = getEffectiveBalance(openSauceItem.id);
                      return (
                        <div
                          className={`bg-cream-100 border-2 p-6 flex flex-col gap-4 h-full ${
                            hasOpenSauceTicket || effectiveBal >= openSauceItem.bitsCost
                              ? "border-orange-500"
                              : "border-cream-400"
                          }`}
                        >
                          <div className="flex-1">
                            <h3 className="text-brown-800 text-xl font-medium mb-1">
                              {openSauceItem.name}
                            </h3>
                            <p className="text-brown-800 text-sm mb-3">
                              {openSauceItem.description}
                              {openSauceItem.disclaimer && (
                                <span className="opacity-50"> {openSauceItem.disclaimer}</span>
                              )}
                            </p>
                            <p className="text-orange-400 font-bold text-lg">
                              {openSauceItem.bitsCost.toLocaleString()}&nbsp;Bits
                            </p>
                          </div>
                          <div>
                            {hasOpenSauceTicket ? (
                              <div className="bg-orange-500/20 border border-orange-500/50 px-6 py-3 text-center">
                                <span className="text-orange-400 uppercase tracking-wide text-sm font-bold">
                                  Purchased!
                                </span>
                              </div>
                            ) : effectiveBal >= openSauceItem.bitsCost ? (
                              <button
                                onClick={() => openConfirmModal(openSauceItem.id)}
                                disabled={purchasing === openSauceItem.id}
                                className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-6 py-3 text-center w-full cursor-pointer transition-colors"
                              >
                                <span className="text-cream-100 uppercase tracking-wide text-sm font-bold">
                                  {purchasing === openSauceItem.id ? "Buying..." : "Buy"}
                                </span>
                              </button>
                            ) : (
                              <div className="bg-cream-300 px-6 py-3 text-center">
                                <span className="text-cream-600 uppercase tracking-wide text-sm">
                                  <span className="text-orange-500 font-medium">
                                    {(openSauceItem.bitsCost - effectiveBal).toLocaleString()}
                                    &nbsp;bits
                                  </span>{" "}
                                  needed
                                </span>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })()}

                    {flightItem &&
                      (() => {
                        const flightEffectiveBal = getEffectiveBalance(flightItem.id);
                        return (
                          <div
                            className={`bg-cream-100 border-2 border-cream-400 p-6 flex flex-col gap-4 h-full ${
                              !hasOpenSauceTicket ? "opacity-60" : ""
                            }`}
                          >
                            <div className="flex-1">
                              <h3 className="text-brown-800 text-xl font-medium mb-1">
                                Flight Stipend
                              </h3>
                              <p className="text-brown-800 text-sm mb-3">
                                Put bits toward your flight to Open Sauce. Each purchase adds $10 to
                                your flight stipend.
                              </p>
                              <p className="text-orange-400 font-bold text-lg">
                                {flightItem.bitsCost.toLocaleString()}&nbsp;Bits per $10
                              </p>
                              {(itemTotals[flightItem.id] ?? 0) > 0 && (
                                <p className="text-brown-800 text-sm mt-2">
                                  You&apos;ve put{" "}
                                  <span className="font-bold text-orange-400">
                                    ${(itemTotals[flightItem.id] ?? 0).toLocaleString()}
                                  </span>{" "}
                                  toward your flight so far
                                </p>
                              )}
                            </div>
                            <div>
                              {!hasOpenSauceTicket ? (
                                <div className="bg-cream-300 px-6 py-3 text-center w-full">
                                  <span className="text-cream-600 uppercase tracking-wide text-sm">
                                    Buy Open Sauce Ticket first
                                  </span>
                                </div>
                              ) : flightEffectiveBal >= flightItem.bitsCost ? (
                                <button
                                  onClick={() => openConfirmModal(flightItem.id)}
                                  disabled={purchasing === flightItem.id}
                                  className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-6 py-3 text-center w-full cursor-pointer transition-colors"
                                >
                                  <span className="text-cream-100 uppercase tracking-wide text-sm font-bold">
                                    {purchasing === flightItem.id ? "Buying..." : "Buy +$10"}
                                  </span>
                                </button>
                              ) : (
                                <div className="bg-cream-300 px-6 py-3 text-center w-full">
                                  <span className="text-cream-600 uppercase tracking-wide text-sm">
                                    <span className="text-orange-500 font-medium">
                                      {(flightItem.bitsCost - flightEffectiveBal).toLocaleString()}
                                      &nbsp;bits
                                    </span>{" "}
                                    needed
                                  </span>
                                </div>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                  </div>
                </div>
              )}

              {/* Stasis Flight Stipend - for Stasis attendees */}
              {isStasisAttendee &&
                flightItem &&
                (() => {
                  const flightEffectiveBal = getEffectiveBalance(flightItem.id);
                  const flightUsesPending = canUsePendingBits(flightItem.id);
                  return (
                    <div>
                      <h2 className="text-orange-500 text-xl uppercase tracking-wide mb-4">
                        Stasis
                      </h2>
                      <div
                        className={`bg-cream-100 border-2 p-6 flex flex-col sm:flex-row gap-4 ${
                          flightEffectiveBal >= flightItem.bitsCost
                            ? "border-orange-500"
                            : "border-cream-400"
                        }`}
                      >
                        <div className="flex-1">
                          <h3 className="text-brown-800 text-xl font-medium mb-1">
                            Flight Stipend
                          </h3>
                          <p className="text-brown-800 text-sm mb-3">
                            Put bits toward your Stasis flight reimbursement. Each purchase adds $10
                            to your flight stipend.
                          </p>
                          <p className="text-orange-400 font-bold text-lg">
                            {flightItem.bitsCost.toLocaleString()}&nbsp;
                            {flightUsesPending ? "Pending Bits" : "Bits"} per $10
                          </p>
                          {(itemTotals[flightItem.id] ?? 0) > 0 && (
                            <p className="text-brown-800 text-sm mt-2">
                              You&apos;ve put{" "}
                              <span className="font-bold text-orange-400">
                                ${(itemTotals[flightItem.id] ?? 0).toLocaleString()}
                              </span>{" "}
                              toward your flight so far
                            </p>
                          )}
                        </div>
                        <div className="sm:w-64 sm:flex sm:items-end sm:shrink-0">
                          {flightEffectiveBal >= flightItem.bitsCost ? (
                            <button
                              onClick={() => openConfirmModal(flightItem.id)}
                              disabled={purchasing === flightItem.id}
                              className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 px-6 py-3 text-center w-full cursor-pointer transition-colors"
                            >
                              <span className="text-cream-100 uppercase tracking-wide text-sm font-bold">
                                {purchasing === flightItem.id ? "Buying..." : "Buy +$10"}
                              </span>
                            </button>
                          ) : (
                            <div className="bg-cream-300 px-6 py-3 text-center w-full">
                              <span className="text-cream-600 uppercase tracking-wide text-sm">
                                <span className="text-orange-500 font-medium">
                                  {(flightItem.bitsCost - flightEffectiveBal).toLocaleString()}
                                  &nbsp;{flightUsesPending ? "pending bits" : "bits"}
                                </span>{" "}
                                needed
                              </span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

              {/* Other Items */}
              <div>
                <h2 className="text-orange-500 text-xl uppercase tracking-wide mb-4">
                  Other Items
                </h2>
                {otherItems.length === 0 ? (
                  <div className="flex justify-center">
                    <div className="bg-cream-100 border-2 border-cream-400 px-10 py-4">
                      <p className="text-cream-500 uppercase tracking-wide text-sm">
                        Coming soon...
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {otherItems.map((item) => {
                      const hasDiscount =
                        item.discountPrice !== null && item.discountPrice < item.price;
                      const discountPercent = hasDiscount
                        ? Math.round((1 - item.discountPrice! / item.price) * 100)
                        : 0;
                      return (
                        <div
                          key={item.id}
                          className="bg-cream-100 border-2 border-cream-400 cursor-pointer hover:border-orange-500 transition-colors"
                          onClick={() => setDetailItem(item)}
                        >
                          <div className="aspect-video overflow-hidden border-b border-cream-400 bg-cream-200 shop-item-image relative">
                            {item.imageUrl ? (
                              <img
                                src={item.imageUrl}
                                alt=""
                                className="w-full h-full object-contain relative z-[1]"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center relative z-[1]">
                                <span className="text-cream-500 text-sm uppercase tracking-wider">
                                  No image
                                </span>
                              </div>
                            )}
                            {hasDiscount && (
                              <span className="absolute top-2 right-2 z-[2] bg-orange-500 text-cream-100 text-xs font-bold uppercase tracking-wider px-2 py-1">
                                {discountPercent}% off
                              </span>
                            )}
                          </div>
                          <div className="p-4">
                            <h3 className="text-brown-800 font-medium text-lg mb-1">{item.name}</h3>
                            <p className="text-brown-800 text-sm mb-2 line-clamp-2">
                              {item.description}
                            </p>
                            {hasDiscount ? (
                              <p className="font-bold">
                                <span className="text-cream-500 line-through">
                                  {item.price.toLocaleString()}&nbsp;Bits
                                </span>
                                <span className="text-orange-400 ml-2">
                                  {item.discountPrice!.toLocaleString()}&nbsp;Bits
                                </span>
                              </p>
                            ) : (
                              <p className="text-orange-400 font-bold">
                                {item.price.toLocaleString()}&nbsp;Bits
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Purchases */}
              {purchases.length > 0 && (
                <div>
                  <h2 className="text-orange-500 text-xl uppercase tracking-wide mb-4">
                    Purchases
                  </h2>
                  <div className="bg-cream-100 border-2 border-cream-400 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b-2 border-cream-400">
                          <th className="text-left text-brown-800 text-xs uppercase px-4 py-3">
                            Item
                          </th>
                          <th className="text-right text-brown-800 text-xs uppercase px-4 py-3">
                            Bits Spent
                          </th>
                          <th className="text-right text-brown-800 text-xs uppercase px-4 py-3">
                            Date
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {purchases.map((purchase) => (
                          <tr
                            key={purchase.id}
                            className="border-b border-cream-300 last:border-b-0"
                          >
                            <td className="px-4 py-3">
                              <div className="flex items-center gap-3">
                                {purchase.imageUrl && (
                                  <img
                                    src={purchase.imageUrl}
                                    alt=""
                                    className="w-8 h-8 object-contain border border-cream-400 flex-shrink-0"
                                  />
                                )}
                                <span className="text-brown-800">{purchase.itemName}</span>
                              </div>
                            </td>
                            <td className="text-right px-4 py-3 text-orange-400 font-mono">
                              {purchase.amount.toLocaleString()}
                            </td>
                            <td className="text-right px-4 py-3 text-brown-800">
                              {new Date(purchase.purchasedAt).toLocaleDateString("en-US", {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              })}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {confirmModal && (
        <PurchaseConfirmModal
          item={confirmModal.item}
          initialQuantity={confirmModal.quantity}
          bitsBalance={getEffectiveBalance(confirmModal.item.id)}
          onConfirm={handlePurchase}
          onClose={() => setConfirmModal(null)}
          purchasing={purchasing !== null}
        />
      )}

      {detailItem && (
        <ShopOrderModal
          item={detailItem}
          bitsBalance={confirmedBits}
          shopClosed={shopClosed}
          shopClosedMessage={shopStatus.message}
          alreadyOwnedCount={Math.floor(
            (itemTotals[detailItem.id] ?? 0) / (detailItem.discountPrice ?? detailItem.price),
          )}
          onClose={() => {
            setDetailItem(null);
            flushPendingBalance();
          }}
          onPlaced={(orderNumber, newBalance) => {
            pendingBalanceRef.current = newBalance;
            setPurchasedItems((prev) => new Set(prev).add(detailItem.id));
            setItemTotals((prev) => ({
              ...prev,
              [detailItem.id]: (prev[detailItem.id] ?? 0) + (bitsBalance - newBalance),
            }));
            setPurchases((prev) => [
              {
                id: `order-${orderNumber}`,
                itemId: detailItem.id,
                itemName: detailItem.name,
                imageUrl: detailItem.imageUrl,
                amount: bitsBalance - newBalance,
                purchasedAt: new Date().toISOString(),
              },
              ...prev,
            ]);
            fetchData();
          }}
        />
      )}
    </div>
  );
}
