import { HeroHexField } from "./HeroHexField";
import { AddressSearch } from "./address/AddressSearch";
import { scrollToSection } from "../lib/scroll";
import type { AddressSuggestion } from "../services/geocoding";
import { Trans, useTranslation } from "react-i18next";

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
          <Trans i18nKey="hero.title" components={{ br: <br /> }} />
        </div>

        <div className="text-block hero-description">{t("hero.description")}</div>

        <AddressSearch
          variant="hero"
          selectedAddress={selectedAddress}
          onLocationChange={onAddressChange}
          onEmptySubmit={() => scrollToSection("map")}
        />
      </div>
    </div>
  );
}
