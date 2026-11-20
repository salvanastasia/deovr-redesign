import { useState } from "react";
import { Route, Routes } from "react-router-dom";
import { Preloader } from "./components/Preloader";
import { Shell } from "./components/Shell";
import { Article } from "./pages/Article";
import { Browse } from "./pages/Browse";
import { Home } from "./pages/Home";
import { Live } from "./pages/Live";
import { Missing } from "./pages/Missing";
import { OpticsPage } from "./pages/OpticsPage";
import {
  CategoriesPage,
  CategoryPage,
  ChannelPage,
  Channels,
  Join,
  Photos,
  Plain,
  Premium,
  Saved,
} from "./pages/Sections";
import { VRPage } from "./pages/VR";
import { Watch } from "./pages/Watch";

export default function App() {
  const [ready, setReady] = useState(false);
  return (
    <>
      {ready ? null : <Preloader onDone={() => setReady(true)} />}
      <Routes>
        <Route path="vr" element={<VRPage />} />
        <Route element={<Shell />}>
          <Route index element={<Home view="for-you" />} />
          <Route path="videos/new" element={<Home view="new" />} />
          <Route path="videos/trending" element={<Home view="trending" />} />
          <Route path="videos/premium" element={<Premium />} />
          <Route path="categories/top-picks-vr" element={<Home view="top" />} />
          <Route path="categories/fraff-vr" element={<Home view="fraff" />} />
          <Route path="photos" element={<Photos />} />
          <Route path="channel" element={<Channels />} />
          <Route path="channel/:slug" element={<ChannelPage />} />
          <Route path="canale/:slug" element={<ChannelPage />} />
          <Route path="categories" element={<CategoriesPage />} />
          <Route path="categories/:slug" element={<CategoryPage />} />
          <Route path="playlists" element={<Plain title="All Playlists" kicker="Library" />} />
          <Route path="subscriptions" element={<Plain title="My Subscriptions" kicker="Library" />} />
          <Route path="user/favorites" element={<Saved title="Liked" source="liked" />} />
          <Route path="watch-history" element={<Saved title="Watch History" source="history" />} />
          <Route path="user-playlists" element={<Saved title="My Playlists" source="playlists" />} />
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
          <Route path="watch/:id" element={<Watch mode="work" />} />
          <Route path="indice/:kind" element={<Browse />} />
          <Route path="guarda/:id" element={<Watch mode="work" />} />
          <Route path="diretta" element={<Live />} />
          <Route path="diretta/:id" element={<Watch mode="live" />} />
          <Route path="notizie/:id" element={<Article />} />
          <Route path="ottica" element={<OpticsPage />} />
          <Route path="*" element={<Missing />} />
        </Route>
      </Routes>
    </>
  );
}
