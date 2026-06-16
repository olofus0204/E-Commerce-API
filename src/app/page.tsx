import { ApiPlayground } from "@/components/api-playground";

export default function HomePage() {
  return (
    <main className="mx-auto min-h-screen w-full max-w-6xl px-6 py-10">
      <section className="rounded-2xl bg-white p-6 shadow-sm">
        <p className="text-sm uppercase tracking-wider text-slate-500">Roadmap.sh Project</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">E-Commerce API + Admin Panel</h1>
        <p className="mt-3 text-slate-700">
          Fullstack Next.js API with JWT auth, product catalog search, cart management, checkout,
          and Stripe integration. Use the playground below to test flows quickly.
        </p>
      </section>

      <section className="mt-6 rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold">Core API Endpoints</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>POST /api/auth/signup</li>
          <li>POST /api/auth/login</li>
          <li>GET /api/products?search=...</li>
          <li>GET /api/products/[id]</li>
          <li>GET /api/cart · POST /api/cart/items · DELETE /api/cart/items/[productId]</li>
          <li>POST /api/checkout · GET /api/orders</li>
          <li>Admin: GET/POST /api/admin/products · PATCH/DELETE /api/admin/products/[id]</li>
          <li>POST /api/stripe/webhook</li>
        </ul>
      </section>

      <section className="mt-6">
        <ApiPlayground />
      </section>
    </main>
  );
}
