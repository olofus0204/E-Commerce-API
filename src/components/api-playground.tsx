"use client";

import { FormEvent, useState } from "react";

type User = { id: string; email: string; fullName: string; role: "customer" | "admin" };
type Product = {
  id: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  inventory: number;
  status: "active" | "archived";
};

type CartState = Record<string, unknown> | null;

function getInitialAuth(): { token: string; user: User | null } {
  if (typeof window === "undefined") {
    return { token: "", user: null };
  }

  const saved = localStorage.getItem("ecom_auth");
  if (!saved) {
    return { token: "", user: null };
  }

  try {
    const parsed = JSON.parse(saved) as { token?: string; user?: User };
    return {
      token: parsed.token ?? "",
      user: parsed.user ?? null,
    };
  } catch {
    return { token: "", user: null };
  }
}

export function ApiPlayground() {
  const [token, setToken] = useState(() => getInitialAuth().token);
  const [user, setUser] = useState<User | null>(() => getInitialAuth().user);
  const [email, setEmail] = useState("admin@example.com");
  const [password, setPassword] = useState("password123");
  const [fullName, setFullName] = useState("Admin User");
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartState>(null);
  const [search, setSearch] = useState("");
  const [message, setMessage] = useState("");
  const [adminName, setAdminName] = useState("Sample Product");
  const [adminPrice, setAdminPrice] = useState("1999");
  const [adminInventory, setAdminInventory] = useState("10");

  function withAuthHeaders(base: HeadersInit = {}) {
    const headers: Record<string, string> = {};

    if (Array.isArray(base)) {
      for (const [k, v] of base) headers[k] = String(v);
    } else if (base instanceof Headers) {
      base.forEach((v, k) => {
        headers[k] = v;
      });
    } else {
      Object.assign(headers, base);
    }

    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    return headers;
  }

  async function loadProducts() {
    const res = await fetch(`/api/products?search=${encodeURIComponent(search)}`);
    const data = await res.json();
    setProducts(data.items ?? []);
  }

  async function signup(e: FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password, fullName }),
    });
    const data = await res.json();
    if (!res.ok) return setMessage(data.error ?? "Signup failed");
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem("ecom_auth", JSON.stringify({ token: data.token, user: data.user }));
    setMessage("Signed up successfully");
  }

  async function login(e: FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) return setMessage(data.error ?? "Login failed");
    setToken(data.token);
    setUser(data.user);
    localStorage.setItem("ecom_auth", JSON.stringify({ token: data.token, user: data.user }));
    setMessage("Logged in successfully");
  }

  async function addToCart(productId: string) {
    const res = await fetch("/api/cart/items", {
      method: "POST",
      headers: withAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ productId, quantity: 1 }),
    });
    const data = await res.json();
    if (!res.ok) return setMessage(data.error ?? "Failed to add to cart");
    setCart(data.cart);
    setMessage("Added to cart");
  }

  async function loadCart() {
    const res = await fetch("/api/cart", { headers: withAuthHeaders() });
    const data = await res.json();
    if (!res.ok) return setMessage(data.error ?? "Failed to load cart");
    setCart(data.cart);
  }

  async function checkout() {
    const res = await fetch("/api/checkout", { method: "POST", headers: withAuthHeaders() });
    const data = await res.json();
    if (!res.ok) return setMessage(data.error ?? "Checkout failed");
    if (data.checkoutUrl) {
      window.open(data.checkoutUrl, "_blank", "noopener,noreferrer");
    }
    setMessage(`Checkout created. Order: ${data.orderId}`);
  }

  async function createProduct(e: FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/admin/products", {
      method: "POST",
      headers: withAuthHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({
        name: adminName,
        description: "Created from admin panel",
        priceCents: Number(adminPrice),
        inventory: Number(adminInventory),
      }),
    });
    const data = await res.json();
    if (!res.ok) return setMessage(data.error ?? "Failed to create product");
    setMessage(`Product created: ${data.product.name}`);
    await loadProducts();
  }

  function logout() {
    setToken("");
    setUser(null);
    localStorage.removeItem("ecom_auth");
    setMessage("Logged out");
  }

  return (
    <div className="grid gap-6">
      <div className="rounded-xl border bg-white p-4">
        <p className="font-semibold">Auth</p>
        <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={signup}>
          <input className="rounded border p-2" value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full name" />
          <input className="rounded border p-2" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" />
          <input className="rounded border p-2" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" />
          <div className="flex gap-2">
            <button className="rounded bg-blue-600 px-3 py-2 text-white" type="submit">Sign up</button>
            <button className="rounded bg-slate-700 px-3 py-2 text-white" type="button" onClick={login}>Log in</button>
            <button className="rounded bg-slate-200 px-3 py-2" type="button" onClick={logout}>Logout</button>
          </div>
        </form>
        <p className="mt-2 text-sm text-slate-600">Current user: {user ? `${user.email} (${user.role})` : "none"}</p>
      </div>

      <div className="rounded-xl border bg-white p-4">
        <div className="flex gap-2">
          <input className="rounded border p-2" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search products" />
          <button className="rounded bg-emerald-600 px-3 py-2 text-white" onClick={loadProducts}>Load products</button>
          <button className="rounded bg-indigo-600 px-3 py-2 text-white" onClick={loadCart}>View cart</button>
          <button className="rounded bg-purple-600 px-3 py-2 text-white" onClick={checkout}>Checkout</button>
        </div>
        <ul className="mt-4 grid gap-2">
          {products.map((product) => (
            <li key={product.id} className="flex items-center justify-between rounded border p-3">
              <div>
                <p className="font-medium">{product.name}</p>
                <p className="text-sm text-slate-600">
                  ${(product.priceCents / 100).toFixed(2)} · Stock {product.inventory}
                </p>
              </div>
              <button className="rounded bg-slate-900 px-3 py-2 text-white" onClick={() => addToCart(product.id)}>
                Add to cart
              </button>
            </li>
          ))}
        </ul>
      </div>

      {user?.role === "admin" && (
        <div className="rounded-xl border bg-white p-4">
          <p className="font-semibold">Admin panel · create product</p>
          <form className="mt-3 grid gap-2 md:grid-cols-4" onSubmit={createProduct}>
            <input className="rounded border p-2" value={adminName} onChange={(e) => setAdminName(e.target.value)} placeholder="Name" />
            <input className="rounded border p-2" value={adminPrice} onChange={(e) => setAdminPrice(e.target.value)} placeholder="Price cents" />
            <input className="rounded border p-2" value={adminInventory} onChange={(e) => setAdminInventory(e.target.value)} placeholder="Inventory" />
            <button className="rounded bg-rose-600 px-3 py-2 text-white" type="submit">Create</button>
          </form>
        </div>
      )}

      {!!cart && (
        <pre className="overflow-x-auto rounded-xl border bg-slate-950 p-4 text-xs text-green-300">
          {JSON.stringify(cart, null, 2)}
        </pre>
      )}
      {message && <p className="text-sm text-slate-700">{message}</p>}
    </div>
  );
}
