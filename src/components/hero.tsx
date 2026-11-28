import { useTranslation } from "react-i18next";
import { HeroHexField } from "./HeroHexField";
import { AddressSearch } from "./address/AddressSearch";
import { scrollToSection } from "../lib/scroll";
import type { AddressSuggestion } from "../services/geocoding";

interface HeroProps {
  selectedAddress: AddressSuggestion | null;
  onAddressChange: (address: AddressSuggestion | null) => void;
}
export function Hero({ selectedAddress, onAddressChange }: HeroProps) {
  const { t } = useTranslation();
  return (
    <div id="hero" className="hero-section">
      <HeroHexField />
      <div className="hero-copy">
        <div className="hero-title">
          {t("hero.line1")}
          <br />
          {t("hero.line2")}
        </div>

        <div className="text-block hero-description">
          {t("hero.description")}
        </div>

        <AddressSearch
          variant="hero"
          selectedAddress={selectedAddress}
          onLocationChange={(address) => {
            onAddressChange(address);
            if (address) scrollToSection("map");
          }}
          onEmptySubmit={() => scrollToSection("map")}
        />
      </div>
    </div>
  );
}
