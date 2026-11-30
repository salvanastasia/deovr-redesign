import { useState } from "react";
import { Route, Routes } from "react-router-dom";
import { GenrePick } from "./components/GenrePick";
import { Preloader } from "./components/Preloader";
import { Shell } from "./components/Shell";
import { Welcome } from "./components/Welcome";
import { Home } from "./pages/Home";
import { Missing } from "./pages/Missing";
import {
  CategoriesPage,
  CategoryPage,
  ChannelPage,
  Join,
  Photos,
  Plain,
  Premium,
  Saved,
} from "./pages/Sections";
import { VRPage } from "./pages/VR";
import { PlayRedirect } from "./components/PlayerOverlay";

type Gate = "welcome" | "genres" | "boot" | "done";

export default function App() {
  // every load opens on the 3-step welcome (its own entrance) → fullscreen genres → the preloader
  // (logo into the navbar) → feed. Skip / Esc on the welcome goes straight to the feed, no preloader.
  const [gate, setGate] = useState<Gate>("welcome");
  return (
    <>
      {gate === "boot" ? (
        <Preloader key={gate} onDone={() => setGate("done")} />
      ) : null}
      {gate === "welcome" ? <Welcome onContinue={() => setGate("genres")} onSkip={() => setGate("done")} /> : null}
      {gate === "genres" ? <GenrePick onDone={() => setGate("boot")} /> : null}
      <Routes>
        {/* one route for /vr and /vr/cinematic, so switching view keeps the page (and hand tracking) alive */}
        <Route path="vr/*" element={<VRPage />} />
        <Route element={<Shell />}>
          <Route index element={<Home view="for-you" />} />
          <Route path="videos/new" element={<Home view="new" />} />
          <Route path="videos/trending" element={<Home view="trending" />} />
          <Route path="videos/premium" element={<Premium />} />
          <Route path="categories/top-picks-vr" element={<Home view="top" />} />
          <Route path="categories/fraff-vr" element={<Home view="fraff" />} />
          <Route path="photos" element={<Photos />} />
          <Route path="channel/:slug" element={<ChannelPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="categories/:slug" element={<CategoryPage />} />
          <Route path="playlists" element={<Plain title="All Playlists" kicker="Library" />} />
          <Route path="subscriptions" element={<Plain title="My Subscriptions" kicker="Library" />} />
          <Route path="user/favorites" element={<Saved title="Favourites" source="liked" />} />
          <Route path="watch-history" element={<Saved title="History" source="history" />} />
          <Route path="user-playlists" element={<Saved title="Watch later" source="playlists" />} />
          <Route path="app" element={<Plain title="Get DeoVR App" kicker="DeoVR" />} />
          <Route path="join" element={<Join />} />
          <Route path="login" element={<Plain title="Sign In" kicker="Account" />} />
          <Route path="about" element={<Plain title="About DeoVR" kicker="About us" />} />
          <Route path="blog" element={<Plain title="DeoVR Blog" kicker="About us" />} />
          <Route path="documentation" element={<Plain title="Developer Documentation" kicker="About us" />} />
          <Route path="brand-assets" element={<Plain title="Brand Assets" kicker="About us" />} />
          <Route path="speed-test" element={<Plain title="Run Speed Test" kicker="About us" />} />
          <Route path="privacy-policy" element={<Plain title="Privacy Policy" kicker="Legal" />} />
          <Route path="terms-of-service" element={<Plain title="Terms of Service" kicker="Legal" />} />
          <Route path="acceptable-use-policy" element={<Plain title="Acceptable Use Policy" kicker="Legal" />} />
          <Route path="contest-terms" element={<Plain title="Contest Terms" kicker="Legal" />} />
          <Route path="watch/:id" element={<PlayRedirect />} />
          <Route path="*" element={<Missing />} />
        </Route>
      </Routes>
    </>
  );
}
