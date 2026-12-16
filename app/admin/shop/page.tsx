"use client";

import { useState, useEffect, useCallback, useRef } from "react";

interface ShopItem {
  id: string;
  name: string;
  description: string;
  longDescription: string | null;
  imageUrl: string | null;
  price: number;
  discountPrice: number | null;
  maxPerUser: number;
  active: boolean;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
}

export default function AdminShopPage() {
  const [items, setItems] = useState<ShopItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Form state
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formLongDescription, setFormLongDescription] = useState("");
  const [formPrice, setFormPrice] = useState("");
  const [formDiscountPrice, setFormDiscountPrice] = useState("");
  const [formSortOrder, setFormSortOrder] = useState("0");
  const [formOnePerUser, setFormOnePerUser] = useState(false);
  const [formImageFile, setFormImageFile] = useState<File | null>(null);
  const [formImageUrl, setFormImageUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Edit mode
  const [editingId, setEditingId] = useState<string | null>(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch("/api/admin/shop");
      if (res.ok) {
        const data = await res.json();
        setItems(data.items);
      } else {
        setFetchError("Failed to load shop items.");
      }
    } catch {
      setFetchError("Network error — could not load shop items.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const resetForm = () => {
    setFormName("");
    setFormDescription("");
    setFormLongDescription("");
    setFormPrice("");
    setFormDiscountPrice("");
    setFormSortOrder("0");
    setFormOnePerUser(false);
    setFormImageFile(null);
    setFormImageUrl("");
    if (fileInputRef.current) fileInputRef.current.value = "";
    setEditingId(null);
    setFormError(null);
  };

  const startEditing = (item: ShopItem) => {
    setEditingId(item.id);
    setFormName(item.name);
    setFormDescription(item.description);
    setFormLongDescription(item.longDescription ?? "");
    setFormPrice(String(item.price));
    setFormDiscountPrice(item.discountPrice !== null ? String(item.discountPrice) : "");
    setFormSortOrder(String(item.sortOrder));
    setFormOnePerUser(item.maxPerUser === 1);
    setFormImageUrl(item.imageUrl ?? "");
    setFormImageFile(null);
    setFormError(null);
  };

  const uploadImage = async (file: File): Promise<string> => {
    const formData = new FormData();
    formData.append("file", file);
    const res = await fetch("/api/upload", { method: "POST", body: formData });
    if (!res.ok) throw new Error("Image upload failed");
    const { url } = await res.json();
    return url;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const price = parseInt(formPrice, 10);
    if (!formName.trim()) {
      setFormError("Name is required.");
      return;
    }
    if (!formDescription.trim()) {
      setFormError("Description is required.");
      return;
    }
    if (isNaN(price) || price <= 0) {
      setFormError("Price must be a positive integer.");
      return;
    }

    setSubmitting(true);
    try {
      let imageUrl = formImageUrl || null;
      if (formImageFile) {
        imageUrl = await uploadImage(formImageFile);
      }

      const discountPrice = formDiscountPrice.trim() ? parseInt(formDiscountPrice, 10) : null;
      if (discountPrice !== null && (isNaN(discountPrice) || discountPrice <= 0)) {
        setFormError("Discount price must be a positive integer or empty.");
        setSubmitting(false);
        return;
      }
      if (discountPrice !== null && discountPrice >= price) {
        setFormError("Discount price must be less than the original price.");
        setSubmitting(false);
        return;
      }

      const body = {
        name: formName.trim(),
        description: formDescription.trim(),
        longDescription: formLongDescription.trim() || null,
        price,
        discountPrice,
        sortOrder: parseInt(formSortOrder, 10) || 0,
        maxPerUser: formOnePerUser ? 1 : 0,
        imageUrl,
      };

      const url = editingId ? `/api/admin/shop/${editingId}` : "/api/admin/shop";
      const method = editingId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (res.ok) {
        resetForm();
        fetchItems();
      } else {
        const data = await res.json().catch(() => ({}));
        const msg = typeof data.error === "string" ? data.error.slice(0, 200) : null;
        setFormError(msg ?? "Failed to save item.");
      }
    } catch {
      setFormError("Failed to save item.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("Delete this shop item? This cannot be undone.")) return;

    try {
      const res = await fetch(`/api/admin/shop/${id}`, { method: "DELETE" });
      if (res.ok) {
        fetchItems();
        if (editingId === id) resetForm();
      } else {
        alert("Failed to delete item.");
      }
    } catch {
      alert("Failed to delete item.");
    }
  };

  const handleToggleActive = async (item: ShopItem) => {
    try {
      const res = await fetch(`/api/admin/shop/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !item.active }),
      });
      if (res.ok) {
        fetchItems();
      } else {
        alert("Failed to update item.");
      }
    } catch {
      alert("Failed to update item.");
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-orange-500 text-2xl uppercase tracking-wide">Shop Items</h1>
        <p className="text-cream-50 text-sm mt-1">
          Manage items available in the &ldquo;Other Items&rdquo; section of the shop.{" "}
          {items.length} item{items.length !== 1 ? "s" : ""} total.
        </p>
      </div>

      {/* Create / Edit form */}
      <div className="bg-brown-800 border-2 border-cream-500/20 p-6">
        <h2 className="text-cream-50 text-lg uppercase tracking-wide mb-4">
          {editingId ? "Edit Item" : "Add Item"}
        </h2>
        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-cream-50 text-xs uppercase block mb-1">Name</label>
              <input
                type="text"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Item name"
                className="w-full bg-brown-900 border border-cream-500/20 text-cream-50 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-cream-50 text-xs uppercase block mb-1">Price (bits)</label>
                <input
                  type="number"
                  value={formPrice}
                  onChange={(e) => setFormPrice(e.target.value)}
                  placeholder="e.g. 50"
                  min="1"
                  className="w-full bg-brown-900 border border-cream-500/20 text-cream-50 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-cream-50 text-xs uppercase block mb-1">
                  Sale Price <span className="normal-case text-cream-200">(empty = no sale)</span>
                </label>
                <input
                  type="number"
                  value={formDiscountPrice}
                  onChange={(e) => setFormDiscountPrice(e.target.value)}
                  placeholder="No discount"
                  min="1"
                  className="w-full bg-brown-900 border border-cream-500/20 text-cream-50 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="text-cream-50 text-xs uppercase block mb-1">
                  Sort Order <span className="normal-case text-cream-200">(price breaks ties)</span>
                </label>
                <input
                  type="number"
                  value={formSortOrder}
                  onChange={(e) => setFormSortOrder(e.target.value)}
                  placeholder="0"
                  className="w-full bg-brown-900 border border-cream-500/20 text-cream-50 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="text-cream-50 text-xs uppercase block mb-1">
              Short Description <span className="normal-case text-cream-200">(shown on card)</span>
            </label>
            <textarea
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Brief item description"
              rows={2}
              className="w-full bg-brown-900 border border-cream-500/20 text-cream-50 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none resize-y"
            />
          </div>
          <div>
            <label className="text-cream-50 text-xs uppercase block mb-1">
              Long Description{" "}
              <span className="normal-case text-cream-200">(shown in detail modal, optional)</span>
            </label>
            <textarea
              value={formLongDescription}
              onChange={(e) => setFormLongDescription(e.target.value)}
              placeholder="Detailed description shown when item is clicked"
              rows={4}
              className="w-full bg-brown-900 border border-cream-500/20 text-cream-50 px-3 py-2 text-sm focus:border-orange-500 focus:outline-none resize-y"
            />
          </div>
          <div className="flex items-start gap-6">
            <div className="flex-1">
              <label className="text-cream-50 text-xs uppercase block mb-1">Image</label>
              <div className="flex items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0] ?? null;
                    setFormImageFile(file);
                  }}
                  className="text-cream-50 text-sm file:bg-brown-800 file:border file:border-cream-500/20 file:text-cream-50 file:px-3 file:py-1 file:text-sm file:cursor-pointer file:mr-3"
                />
                {(formImageUrl || formImageFile) && (
                  <button
                    type="button"
                    onClick={() => {
                      setFormImageFile(null);
                      setFormImageUrl("");
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-red-600 text-xs uppercase hover:text-red-500 cursor-pointer"
                  >
                    Remove
                  </button>
                )}
              </div>
              {formImageUrl && !formImageFile && (
                <div className="mt-2">
                  <img
                    src={formImageUrl}
                    alt=""
                    className="h-20 border border-cream-500/20 object-contain"
                  />
                </div>
              )}
            </div>
            <label className="flex items-center gap-2 cursor-pointer pt-5 flex-shrink-0">
              <input
                type="checkbox"
                checked={formOnePerUser}
                onChange={(e) => setFormOnePerUser(e.target.checked)}
                className="accent-orange-500"
              />
              <span className="text-cream-50 text-sm">Limit to one purchase per user</span>
            </label>
          </div>
          {formError && <p className="text-red-600 text-sm">{formError}</p>}
          <div className="flex gap-3">
            <button
              type="submit"
              disabled={submitting}
              className="bg-orange-500 hover:bg-orange-400 text-white px-6 py-2 text-sm uppercase tracking-wider transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? "Saving..." : editingId ? "Save Changes" : "Add Item"}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="bg-brown-800 hover:bg-cream-400 text-cream-50 px-6 py-2 text-sm uppercase tracking-wider transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Items table */}
      <div className="bg-brown-800 border-2 border-cream-500/20 overflow-x-auto">
        {loading ? (
          <div className="p-8 text-center">
            <div className="flex items-center justify-center">
              <div className="loader" />
            </div>
          </div>
        ) : fetchError ? (
          <div className="p-8 text-center">
            <p className="text-red-600 text-sm">{fetchError}</p>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-cream-50">No shop items yet. Add one above.</p>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b-2 border-cream-500/20">
                <th className="text-left text-cream-50 text-xs uppercase px-4 py-3">Image</th>
                <th className="text-left text-cream-50 text-xs uppercase px-4 py-3">Name</th>
                <th className="text-right text-cream-50 text-xs uppercase px-4 py-3">Price</th>
                <th className="text-center text-cream-50 text-xs uppercase px-4 py-3">Order</th>
                <th className="text-center text-cream-50 text-xs uppercase px-4 py-3">Active</th>
                <th className="text-right text-cream-50 text-xs uppercase px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr
                  key={item.id}
                  className="border-b border-cream-500/10 last:border-b-0 hover:bg-cream-500/5"
                >
                  <td className="px-4 py-3">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt=""
                        className="w-12 h-12 object-contain border border-cream-500/20"
                      />
                    ) : (
                      <div className="w-12 h-12 bg-brown-900 border border-cream-500/20 flex items-center justify-center">
                        <span className="text-cream-200 text-[10px] uppercase">None</span>
                      </div>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-cream-50 font-medium">{item.name}</p>
                    <p className="text-cream-200 text-xs truncate max-w-xs">{item.description}</p>
                  </td>
                  <td className="text-right px-4 py-3 text-cream-50 font-mono">
                    {item.discountPrice !== null && item.discountPrice < item.price ? (
                      <>
                        <span className="text-orange-500">
                          {item.discountPrice.toLocaleString()}
                        </span>
                        <span className="ml-1 text-cream-200 line-through text-xs">
                          {item.price.toLocaleString()}
                        </span>
                      </>
                    ) : (
                      item.price.toLocaleString()
                    )}
                    {item.maxPerUser === 1 && (
                      <span className="ml-1 text-xs text-cream-200">(1x)</span>
                    )}
                  </td>
                  <td className="text-center px-4 py-3 text-cream-50 font-mono">
                    {item.sortOrder}
                  </td>
                  <td className="text-center px-4 py-3">
                    <button
                      onClick={() => handleToggleActive(item)}
                      className={`px-2 py-0.5 text-xs uppercase border cursor-pointer ${
                        item.active
                          ? "bg-green-100 border-green-600 text-green-700"
                          : "bg-red-100 border-red-600 text-red-700"
                      }`}
                    >
                      {item.active ? "Active" : "Hidden"}
                    </button>
                  </td>
                  <td className="text-right px-4 py-3">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => startEditing(item)}
                        className="text-orange-500 hover:text-orange-400 text-xs uppercase cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => handleDelete(item.id)}
                        className="text-red-600 hover:text-red-500 text-xs uppercase cursor-pointer"
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
