import { MotionConfig } from "motion/react";
import { Navigate, Route, Routes } from "react-router";
import { graphs, searches, sorts, trees } from "@/algorithms/catalog";
import { MobileMenu, Sidebar } from "@/components/sidebar";
import { GraphVisualizer } from "@/components/graph-visualizer";
import { SearchVisualizer } from "@/components/search-visualizer";
import { SortVisualizer } from "@/components/sort-visualizer";
import { TreeVisualizer } from "@/components/tree-visualizer";

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Sidebar />
        <MobileMenu />
        {/* From lg up the window never scrolls. If it is too short for the minimum sizes, only this area scrolls. */}
        <main className="min-w-0 px-4 pb-10 sm:px-8 lg:h-dvh lg:overflow-y-auto lg:py-6">
          <Routes>
            {sorts.map((sort) => (
              // The key gives each algorithm its own player, so nothing carries over.
              <Route key={sort.slug} path={sort.slug} element={<SortVisualizer key={sort.slug} sort={sort} />} />
            ))}
            {searches.map((search) => (
              <Route key={search.slug} path={search.slug} element={<SearchVisualizer key={search.slug} search={search} />} />
            ))}
            {trees.map((tree) => (
              <Route key={tree.slug} path={tree.slug} element={<TreeVisualizer key={tree.slug} tree={tree} />} />
            ))}
            {graphs.map((graph) => (
              <Route key={graph.slug} path={graph.slug} element={<GraphVisualizer key={graph.slug} graph={graph} />} />
            ))}
            <Route path="*" element={<Navigate to={`/${sorts[0].slug}`} replace />} />
          </Routes>
        </main>
      </div>
    </MotionConfig>
  );
}
