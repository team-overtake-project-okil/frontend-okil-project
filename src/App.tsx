import "./App.css";
import "./components/map/MapPanels.scss";
import { useEffect, useState } from "react";
import { linkedHexagonId } from "./lib/hexagonLink";
import { scrollToSection } from "./lib/scroll";
import type { AddressSuggestion } from "./services/geocoding";

import { Hero } from "./components/hero";
import { Info } from "./components/info";
import { Map } from "./components/map";
import { Footer } from "./components/footer";
import { Header } from "./components/header";
import "./styles/dark.css";

function App() {
  const [initialHexagonId] = useState(() =>
    linkedHexagonId(location.pathname + location.search + location.hash),
  );
  useEffect(() => {
    if (initialHexagonId) scrollToSection("map");
  }, [initialHexagonId]);

  const [selectedAddress, setSelectedAddress] =
    useState<AddressSuggestion | null>(null);
  const [heroMapArrival, setHeroMapArrival] = useState<Promise<void> | null>(null);
  const [clearSelectionKey, setClearSelectionKey] = useState(0);
  const handleAddressChange = (address: AddressSuggestion | null) => {
    setSelectedAddress(address);
    setHeroMapArrival(null);
    // Clearing must also work when a hexagon was selected without an address.
    if (!address) setClearSelectionKey((key) => key + 1);
  };
  const handleHeroAddressChange = (address: AddressSuggestion | null) => {
    handleAddressChange(address);
    if (address) {
      setHeroMapArrival(new Promise<void>((resolve) => scrollToSection("map", resolve)));
    }
  };
  return (
    <>
      <div className="app-shell flex min-h-svh w-full flex-col">
        <Header />
        <div className="mx-auto flex w-full max-w-none flex-col">
          <Hero
            selectedAddress={selectedAddress}
            onAddressChange={handleHeroAddressChange}
          />
          <Info />
          <Map
            initialHexagonId={initialHexagonId}
            clearSelectionKey={clearSelectionKey}
            searchedLocation={selectedAddress}
            heroMapArrival={heroMapArrival}
            onAddressChange={handleAddressChange}
          />
        </div>

        <hr className="w-full" />

        <div className="mx-auto flex w-full max-w-none flex-col">
          <Footer />
        </div>
      </div>
    </>
  );
}

export default App;
