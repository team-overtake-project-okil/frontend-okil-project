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
    <div
      id="hero"
      className="hero-section relative isolate grid w-full place-items-center overflow-visible px-8 pt-20 pb-25 min-h-180 min-[1600px]:min-h-195 min-[1600px]:pt-22.5 min-[1600px]:pb-27.5 max-[1100px]:min-[701px]:min-h-170 max-[1100px]:min-[701px]:px-8 max-[1100px]:min-[701px]:pt-17.5 max-[1100px]:min-[701px]:pb-22.5 max-[700px]:min-h-160 max-[700px]:px-5.5 max-[700px]:pt-17.5 max-[700px]:pb-21.25"
    >
      <HeroHexField />
      <div className="hero-copy relative z-2 w-full max-w-190 text-center before:pointer-events-none before:absolute before:-inset-x-25 before:-inset-y-13.75 before:-z-10 before:bg-[radial-gradient(ellipse,var(--page)_5%,transparent_72%)] before:opacity-72 max-[700px]:before:-inset-x-5.5 max-[700px]:before:-inset-y-10">
        <div className="hero-title mx-auto font-sans text-[clamp(56px,5.2vw,82px)] leading-[1.04] font-[850] tracking-[-3.6px] text-ink max-[1100px]:min-[701px]:text-[64px] max-[700px]:text-[clamp(44px,10.6vw,62px)] max-[700px]:tracking-[-2.2px]">
          {t("hero.line1")}
          <br />
          {t("hero.line2")}
        </div>

        <div className="text-block hero-description mx-auto max-w-140 pt-7 pb-8 text-[17px] leading-[1.75] text-muted-ink max-[700px]:max-w-90 max-[700px]:pt-5.75 max-[700px]:pb-6.5 max-[700px]:text-[15px]">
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
