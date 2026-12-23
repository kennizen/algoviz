import { MotionConfig } from "motion/react";
import { Suspense } from "react";
import { Navigate, Route, Routes } from "react-router";
import { pages } from "@/algorithms/catalog";
import { pageFor } from "@/components/pages";
import { MobileMenu, Sidebar } from "@/components/sidebar";

export function App() {
  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-dvh lg:grid lg:grid-cols-[15rem_minmax(0,1fr)]">
        <Sidebar />
        <MobileMenu />
        {/* From lg up the window never scrolls. If it is too short for the minimum sizes, only this area scrolls. */}
        <main className="min-w-0 px-4 pb-10 sm:px-8 lg:h-dvh lg:overflow-y-auto lg:py-6">
          {/* Navigations run in a transition, so the old page stays up while a new page downloads. */}
          <Suspense fallback={null}>
            <Routes>
              {pages.map(({ slug }) => {
                const Page = pageFor[slug];
                return <Route key={slug} path={slug} element={<Page />} />;
              })}
              <Route path="*" element={<Navigate to={`/${pages[0].slug}`} replace />} />
            </Routes>
          </Suspense>
        </main>
      </div>
    </MotionConfig>
  );
}
