import { Dashboard } from "./dashboard";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
      <h1 className="text-2xl font-semibold">Ask about your store</h1>
      <p className="mt-1 text-muted">
        Each answer comes back as a chart. Orders run from May to 27 October
        2025, and that last day counts as today.
      </p>
      <Dashboard />
    </main>
  );
}
